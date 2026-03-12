import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { runFarmerCycle } from '@/agents/farmer';

export async function POST(request: NextRequest) {
  try {
    const tenantId = request.headers.get('x-tenant-id') ?? getTenantId();

    if (!tenantId) {
      return NextResponse.json(
        { error: 'Tenant ID requerido en header x-tenant-id' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { agentId } = body;

    let finalAgentId = agentId;

    if (!finalAgentId) {
      const { data: agent } = await ingforge.database
        .from('agents')
        .select('id')
        .eq('tenant_id', tenantId)
        .eq('type', 'FARMER')
        .single();

      if (!agent) {
        return NextResponse.json(
          { error: 'No se encontró agente FARMER para este tenant' },
          { status: 404 }
        );
      }
      finalAgentId = agent.id;
    }

    const result = await runFarmerCycle(finalAgentId);

    return NextResponse.json({
      processed: result.processed,
      actions: result.actions,
      summary: {
        defensive_waiting: result.actions.filter(a => a.action === 'RESCHEDULE').length,
        empathetic_followup: result.actions.filter(a => a.action.includes('EMPATHETIC')).length,
        interested_closing: result.actions.filter(a => a.action === 'ADVANCE_TO_CLOSE').length,
        neutral_followup: result.actions.filter(a => a.action === 'FOLLOWUP_NEUTRAL').length
      }
    });

  } catch (error) {
    console.error('[API /agents/farm] Error:', error);
    return NextResponse.json(
      { error: 'Error ejecutando ciclo del Farmer' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const tenantId = request.headers.get('x-tenant-id') ?? getTenantId();

  try {
    const qualifiedLeads = await ingforge.database
      .from('leads')
      .select('id, name, score, status, metadata', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .eq('status', 'QUALIFIED');

    const lastActions = await ingforge.database
      .from('actions')
      .select('sentiment, action_type, timestamp')
      .eq('tenant_id', tenantId)
      .order('timestamp', { ascending: false })
      .limit(10);

    const sentimentBreakdown = {
      INTERESTED: 0,
      FRUSTRATED: 0,
      DEFENSIVE: 0,
      NEUTRAL: 0
    };

    lastActions.data?.forEach((action: { sentiment: keyof typeof sentimentBreakdown }) => {
      if (action.sentiment && sentimentBreakdown[action.sentiment] !== undefined) {
        sentimentBreakdown[action.sentiment]++;
      }
    });

    return NextResponse.json({
      tenant_id: tenantId,
      qualified_leads_count: qualifiedLeads.count ?? 0,
      recent_sentiment: sentimentBreakdown,
      last_actions: lastActions.data ?? []
    });

  } catch (error) {
    console.error('[API /agents/farm] GET Error:', error);
    return NextResponse.json(
      { error: 'Error consultando estado del Farmer' },
      { status: 500 }
    );
  }
}
