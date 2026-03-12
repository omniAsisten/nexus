import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { runHunterCycle } from '@/agents/hunter';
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

    // Body puede venir vacío desde el frontend — manejar sin error
    let body: { agentId?: string; action?: string } = {};
    try {
      body = await request.json();
    } catch {
      // Body vacío o no-JSON — usar valores por defecto
    }
    const { agentId, action = 'HUNT' } = body;

    let finalAgentId: string;

    if (!agentId) {
      const { data: agent } = await ingforge.database
        .from('agents')
        .select('id')
        .eq('tenant_id', tenantId)
        .eq('type', 'HUNTER')
        .single();

      // En dev, si no existe agente registrado, usar ID de fallback
      finalAgentId = agent?.id ?? `${tenantId}-hunter-default`;
    } else {
      finalAgentId = agentId;
    }

    let result: {
      processed: number;
      hotLeads: number;
      alerts: number;
      leads?: unknown[];
      action?: string;
    };

    if (action === 'HUNT') {
      const initialLeads = await ingforge.database
        .from('leads')
        .select('id, name, score, status, metadata')
        .eq('tenant_id', tenantId)
        .eq('status', 'NEW')
        .limit(50);

      const processedCount = initialLeads.data?.length ?? 0;

      await runHunterCycle(finalAgentId);

      const hotLeads = await ingforge.database
        .from('leads')
        .select('id, name, company, title, source, score, status, metadata')
        .eq('tenant_id', tenantId)
        .gte('score', 80)
        .order('score', { ascending: false })
        .limit(20);

      const alertsCount = await ingforge.database
        .from('actions')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .eq('action_type', 'ALERT')
        .gte('timestamp', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

      result = {
        processed: processedCount,
        hotLeads: hotLeads.data?.length ?? 0,
        alerts: alertsCount.count ?? 0,
        leads: hotLeads.data ?? []
      };

    } else if (action === 'FARM') {
      const farmerResult = await runFarmerCycle(finalAgentId);

      result = {
        processed: farmerResult.processed,
        hotLeads: farmerResult.actions.filter(a => a.sentiment === 'INTERESTED').length,
        alerts: 0,
        action: 'FARM_COMPLETE',
        leads: farmerResult.actions
      };

    } else {
      return NextResponse.json(
        { error: 'Acción no válida. Usa HUNT o FARM' },
        { status: 400 }
      );
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error('[API /agents/hunt] Error:', error);
    return NextResponse.json(
      { error: 'Error ejecutando ciclo del agente' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const tenantId = request.headers.get('x-tenant-id') ?? getTenantId();

  try {
    const [hunterAgents, farmerAgents, recentActions] = await Promise.all([
      ingforge.database
        .from('agents')
        .select('id, type, status, config_json')
        .eq('tenant_id', tenantId)
        .eq('type', 'HUNTER'),
      ingforge.database
        .from('agents')
        .select('id, type, status, config_json')
        .eq('tenant_id', tenantId)
        .eq('type', 'FARMER'),
      ingforge.database
        .from('actions')
        .select('*', { count: 'exact', head: true })
        .eq('tenant_id', tenantId)
        .gte('timestamp', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
    ]);

    const hotLeads = await ingforge.database
      .from('leads')
      .select('id, name, score', { count: 'exact', head: true })
      .eq('tenant_id', tenantId)
      .gte('score', 80);

    return NextResponse.json({
      tenant_id: tenantId,
      hunter: hunterAgents.data?.[0] ?? null,
      farmer: farmerAgents.data?.[0] ?? null,
      stats: {
        actions_24h: recentActions.count ?? 0,
        hot_leads: hotLeads.count ?? 0
      }
    });

  } catch (error) {
    console.error('[API /agents/hunt] GET Error:', error);
    return NextResponse.json(
      { error: 'Error consultando estado del agente' },
      { status: 500 }
    );
  }
}
