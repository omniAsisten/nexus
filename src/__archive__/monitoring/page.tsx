'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Mail, 
  Calendar,
  Flame,
  Target,
  Activity,
  RefreshCw,
  Zap,
  AlertTriangle,
  CheckCircle
} from 'lucide-react';

interface MetricsData {
  period: string;
  summary: {
    totalLeads: number;
    hotLeads: number;
    avgScore: number;
    totalActions: number;
    emailsSent: number;
    demosScheduled: number;
  };
  leadsByStatus: Record<string, number>;
  leadsBySource: Record<string, number>;
  actionsByType: Record<string, number>;
  actionsBySentiment: Record<string, number>;
  scoreDistribution: { range: string; count: number }[];
  conversionFunnel: {
    total: number;
    new: number;
    qualified: number;
    converted: number;
    conversionRate: number;
  };
  dailyActivity: { date: string; count: number }[];
  topLeads: {
    id: string;
    name: string;
    company: string;
    score: number;
    status: string;
    source: string;
  }[];
  recentActions: {
    action_type: string;
    sentiment: string;
    timestamp: string;
  }[];
}

export default function MonitoringDashboard() {
  const [data, setData] = useState<MetricsData | null>(null);
  const [period, setPeriod] = useState('7d');
  const [isLoading, setIsLoading] = useState(true);

  const fetchMetrics = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/analytics/metrics?period=${period}`);
      if (res.ok) {
        const metrics = await res.json();
        setData(metrics);
      }
    } catch (error) {
      console.error('Error fetching metrics:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 60000);
    return () => clearInterval(interval);
  }, [period]);

  const maxActivity = data?.dailyActivity 
    ? Math.max(...data.dailyActivity.map(d => d.count)) 
    : 1;

  const getSentimentColor = (sentiment: string) => {
    switch (sentiment) {
      case 'INTERESTED': return 'bg-green-500';
      case 'FRUSTRATED': return 'bg-red-500';
      case 'DEFENSIVE': return 'bg-yellow-500';
      default: return 'bg-zinc-500';
    }
  };

  const getActionColor = (type: string) => {
    switch (type) {
      case 'ALERT': return 'text-orange-400';
      case 'CONTACT': return 'text-blue-400';
      case 'SEARCH': return 'text-purple-400';
      default: return 'text-zinc-400';
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Activity className="h-8 w-8 text-cyan-400" />
              Monitoría en Tiempo Real
            </h1>
            <p className="text-zinc-400 mt-1">Dashboard de métricas del agente</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1 bg-zinc-800/50 rounded-lg p-1">
              {['24h', '7d', '30d'].map(p => (
                <Button
                  key={p}
                  variant={period === p ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setPeriod(p)}
                  className={period === p ? 'bg-white/10' : ''}
                >
                  {p}
                </Button>
              ))}
            </div>
            <Button 
              variant="outline" 
              size="icon"
              onClick={fetchMetrics}
              disabled={isLoading}
              className="border-white/10"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {isLoading && !data ? (
          <div className="flex items-center justify-center h-64">
            <RefreshCw className="h-8 w-8 animate-spin text-cyan-400" />
          </div>
        ) : data ? (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
              <Card className="bg-zinc-900/50 border-white/10">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <Users className="h-6 w-6 mx-auto text-blue-400 mb-2" />
                    <div className="text-2xl font-bold">{data.summary.totalLeads}</div>
                    <p className="text-xs text-zinc-500">Total Leads</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-white/10">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <Flame className="h-6 w-6 mx-auto text-orange-400 mb-2" />
                    <div className="text-2xl font-bold text-orange-400">{data.summary.hotLeads}</div>
                    <p className="text-xs text-zinc-500">Leads Calientes</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-white/10">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <Target className="h-6 w-6 mx-auto text-green-400 mb-2" />
                    <div className="text-2xl font-bold">{data.summary.avgScore}</div>
                    <p className="text-xs text-zinc-500">Score Promedio</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-white/10">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <Activity className="h-6 w-6 mx-auto text-purple-400 mb-2" />
                    <div className="text-2xl font-bold">{data.summary.totalActions}</div>
                    <p className="text-xs text-zinc-500">Acciones</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-white/10">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <Mail className="h-6 w-6 mx-auto text-pink-400 mb-2" />
                    <div className="text-2xl font-bold">{data.summary.emailsSent}</div>
                    <p className="text-xs text-zinc-500">Emails</p>
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-zinc-900/50 border-white/10">
                <CardContent className="pt-6">
                  <div className="text-center">
                    <Calendar className="h-6 w-6 mx-auto text-cyan-400 mb-2" />
                    <div className="text-2xl font-bold">{data.summary.demosScheduled}</div>
                    <p className="text-xs text-zinc-500">Demos</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              {/* Activity Chart */}
              <Card className="bg-zinc-900/50 border-white/10 lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg">Actividad Diaria</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-end gap-1 h-32">
                    {data.dailyActivity.map((day, i) => (
                      <div 
                        key={i} 
                        className="flex-1 bg-gradient-to-t from-cyan-500/20 to-cyan-500/50 rounded-t transition-all hover:from-cyan-500/30 hover:to-cyan-500/70"
                        style={{ 
                          height: `${Math.max(5, (day.count / maxActivity) * 100)}%`,
                          minWidth: '8px'
                        }}
                        title={`${day.date}: ${day.count} acciones`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between mt-2 text-xs text-zinc-500">
                    <span>{data.dailyActivity[0]?.date}</span>
                    <span>{data.dailyActivity[data.dailyActivity.length - 1]?.date}</span>
                  </div>
                </CardContent>
              </Card>

              {/* Conversion Funnel */}
              <Card className="bg-zinc-900/50 border-white/10">
                <CardHeader>
                  <CardTitle className="text-lg">Embudo de Conversión</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-zinc-400">Total</span>
                        <span className="font-bold">{data.conversionFunnel.total}</span>
                      </div>
                      <div className="h-2 bg-zinc-800 rounded-full">
                        <div className="h-full bg-blue-500 rounded-full" style={{ width: '100%' }} />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-zinc-400">Calificados</span>
                        <span className="font-bold">{data.conversionFunnel.qualified}</span>
                      </div>
                      <div className="h-2 bg-zinc-800 rounded-full">
                        <div 
                          className="h-full bg-purple-500 rounded-full" 
                          style={{ width: `${(data.conversionFunnel.qualified / data.conversionFunnel.total) * 100}%` }} 
                        />
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-zinc-400">Convertidos</span>
                        <span className="font-bold text-green-400">{data.conversionFunnel.converted}</span>
                      </div>
                      <div className="h-2 bg-zinc-800 rounded-full">
                        <div 
                          className="h-full bg-green-500 rounded-full" 
                          style={{ width: `${(data.conversionFunnel.converted / data.conversionFunnel.total) * 100}%` }} 
                        />
                      </div>
                    </div>
                    <div className="pt-2 border-t border-white/10">
                      <div className="flex justify-between">
                        <span className="text-zinc-400">Tasa Conversión</span>
                        <span className="font-bold text-green-400">{data.conversionFunnel.conversionRate}%</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
              {/* Score Distribution */}
              <Card className="bg-zinc-900/50 border-white/10">
                <CardHeader>
                  <CardTitle className="text-lg">Distribución de Scores</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {data.scoreDistribution.map(({ range, count }) => {
                      const percentage = data.summary.totalLeads > 0 
                        ? (count / data.summary.totalLeads) * 100 
                        : 0;
                      return (
                        <div key={range}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-zinc-400">Score {range}</span>
                            <span className="font-bold">{count} ({percentage.toFixed(0)}%)</span>
                          </div>
                          <div className="h-2 bg-zinc-800 rounded-full">
                            <div 
                              className={`h-full rounded-full transition-all ${
                                parseInt(range.split('-')[0]) >= 80 
                                  ? 'bg-orange-500' 
                                  : parseInt(range.split('-')[0]) >= 70 
                                    ? 'bg-yellow-500' 
                                    : 'bg-zinc-600'
                              }`}
                              style={{ width: `${percentage}%` }} 
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>

              {/* Sentiment Distribution */}
              <Card className="bg-zinc-900/50 border-white/10">
                <CardHeader>
                  <CardTitle className="text-lg">Distribución de Sentimiento</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-4">
                    {Object.entries(data.actionsBySentiment).map(([sentiment, count]) => (
                      <div key={sentiment} className="bg-black/30 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <div className={`w-3 h-3 rounded-full ${getSentimentColor(sentiment)}`} />
                          <span className="text-sm text-zinc-400">{sentiment}</span>
                        </div>
                        <div className="text-2xl font-bold">{count}</div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Top Leads */}
              <Card className="bg-zinc-900/50 border-white/10">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Flame className="h-5 w-5 text-orange-400" />
                    Top Leads Calientes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.topLeads.length === 0 ? (
                    <p className="text-zinc-500 text-center py-8">No hay leads con score alto aún</p>
                  ) : (
                    <div className="space-y-3">
                      {data.topLeads.slice(0, 5).map((lead) => (
                        <div key={lead.id} className="flex items-center justify-between p-3 bg-black/30 rounded-lg">
                          <div>
                            <div className="font-medium">{lead.name || lead.company}</div>
                            <div className="text-xs text-zinc-500">{lead.source}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge className="bg-orange-500/20 text-orange-400">{lead.score}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Actions */}
              <Card className="bg-zinc-900/50 border-white/10">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Zap className="h-5 w-5 text-purple-400" />
                    Acciones Recientes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recentActions.length === 0 ? (
                    <p className="text-zinc-500 text-center py-8">No hay acciones recientes</p>
                  ) : (
                    <div className="space-y-2">
                      {data.recentActions.slice(0, 6).map((action, i) => (
                        <div key={i} className="flex items-center justify-between py-2 border-b border-white/5">
                          <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${getSentimentColor(action.sentiment)}`} />
                            <span className={`text-sm ${getActionColor(action.action_type)}`}>
                              {action.action_type}
                            </span>
                          </div>
                          <span className="text-xs text-zinc-500">
                            {new Date(action.timestamp).toLocaleString('es-CL')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
