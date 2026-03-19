import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';

export async function GET(request: NextRequest) {
  try {
    const tenantId = request.headers.get('x-tenant-id') ?? getTenantId();
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || '7d';

    const now = new Date();
    let startDate: Date;

    switch (period) {
      case '24h':
        startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    const [
      leadsSummary,
      actionsSummary,
      emailSummary,
      meetingsSummary,
      topLeads,
      recentActions
    ] = await Promise.all([
      ingforge.database
        .from('leads')
        .select('id, score, status, source, created_at')
        .eq('tenant_id', tenantId),
      
      ingforge.database
        .from('actions')
        .select('action_type, sentiment, timestamp')
        .eq('tenant_id', tenantId)
        .gte('timestamp', startDate.toISOString())
        .order('timestamp', { ascending: false })
        .limit(100),
      
      ingforge.database
        .from('leads')
        .select('id, metadata, updated_at')
        .eq('tenant_id', tenantId)
        .eq('status', 'CONTACTED')
        .gte('updated_at', startDate.toISOString()),
      
      ingforge.database
        .from('leads')
        .select('id, metadata, status')
        .eq('tenant_id', tenantId)
        .not('metadata->>demoScheduled', 'is', null),
      
      ingforge.database
        .from('leads')
        .select('id, name, company, score, status, source')
        .eq('tenant_id', tenantId)
        .gte('score', 80)
        .order('score', { ascending: false })
        .limit(10),
      
      ingforge.database
        .from('actions')
        .select('action_type, sentiment, payload, timestamp')
        .eq('tenant_id', tenantId)
        .order('timestamp', { ascending: false })
        .limit(20)
    ]);

    const leads = leadsSummary.data || [];
    const actions = actionsSummary.data || [];
    const emails = emailSummary.data || [];

    const leadsByStatus = leads.reduce((acc, l) => {
      acc[l.status] = (acc[l.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const leadsBySource = leads.reduce((acc, l) => {
      acc[l.source] = (acc[l.source] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const actionsByType = actions.reduce((acc, a) => {
      acc[a.action_type] = (acc[a.action_type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const actionsBySentiment = actions.reduce((acc, a) => {
      acc[a.sentiment] = (acc[a.sentiment] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const scoreDistribution = [
      { range: '90-100', count: leads.filter(l => l.score >= 90).length },
      { range: '80-89', count: leads.filter(l => l.score >= 80 && l.score < 90).length },
      { range: '70-79', count: leads.filter(l => l.score >= 70 && l.score < 80).length },
      { range: '50-69', count: leads.filter(l => l.score >= 50 && l.score < 70).length },
      { range: '0-49', count: leads.filter(l => l.score < 50).length }
    ];

    const conversionFunnel = {
      total: leads.length,
      new: leadsByStatus['NEW'] || 0,
      qualified: (leadsByStatus['QUALIFIED'] || 0) + (leadsByStatus['CONTACTED'] || 0),
      converted: leadsByStatus['CONVERTED'] || 0,
      conversionRate: leads.length > 0 
        ? Math.round(((leadsByStatus['CONVERTED'] || 0) / leads.length) * 100) 
        : 0
    };

    const dailyActivity = generateDailyActivity(actions, startDate, now);

    return NextResponse.json({
      period,
      summary: {
        totalLeads: leads.length,
        hotLeads: leads.filter(l => l.score >= 80).length,
        avgScore: leads.length > 0 
          ? Math.round(leads.reduce((sum, l) => sum + (l.score || 0), 0) / leads.length) 
          : 0,
        totalActions: actions.length,
        emailsSent: emails.length,
        demosScheduled: meetingsSummary.count || 0
      },
      leadsByStatus,
      leadsBySource,
      actionsByType,
      actionsBySentiment,
      scoreDistribution,
      conversionFunnel,
      dailyActivity,
      topLeads: topLeads.data || [],
      recentActions: recentActions.data || []
    });

  } catch (error) {
    console.error('[Analytics] Error:', error);
    return NextResponse.json(
      { error: 'Error consultando métricas' },
      { status: 500 }
    );
  }
}

function generateDailyActivity(
  actions: { timestamp: string }[],
  startDate: Date,
  endDate: Date
): { date: string; count: number }[] {
  const days: Record<string, number> = {};
  const current = new Date(startDate);
  
  while (current <= endDate) {
    const dateStr = current.toISOString().split('T')[0];
    days[dateStr] = 0;
    current.setDate(current.getDate() + 1);
  }
  
  for (const action of actions) {
    const dateStr = new Date(action.timestamp).toISOString().split('T')[0];
    if (days[dateStr] !== undefined) {
      days[dateStr]++;
    }
  }
  
  return Object.entries(days).map(([date, count]) => ({ date, count }));
}
