'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  TrendingUp, 
  TrendingDown, 
  Users, 
  Mail, 
  MousePointer, 
  MessageSquare,
  Target,
  DollarSign,
  Activity,
  Clock,
  CheckCircle,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  RefreshCw,
  Download
} from 'lucide-react';

interface DashboardMetrics {
  overview: {
    totalLeads: number;
    activeLeads: number;
    convertedLeads: number;
    totalRevenue: number;
    leadsGrowth: number;
    conversionRate: number;
  };
  emailMetrics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    replied: number;
    bounced: number;
    openRate: number;
    clickRate: number;
    replyRate: number;
    bounceRate: number;
  };
  sequenceMetrics: {
    activeSequences: number;
    totalEnrollments: number;
    activeEnrollments: number;
    completedEnrollments: number;
    avgCompletionTime: number;
  };
  leadScoreDistribution: {
    cold: number;
    warm: number;
    hot: number;
    qualified: number;
    opportunity: number;
    customer: number;
  };
  recentActivity: ActivityItem[];
  topPerformingEmails: EmailPerformance[];
  conversionFunnel: FunnelStage[];
}

interface ActivityItem {
  id: string;
  type: 'lead_created' | 'email_sent' | 'email_opened' | 'email_replied' | 'sequence_completed' | 'stage_changed';
  description: string;
  timestamp: string;
}

interface EmailPerformance {
  id: string;
  name: string;
  subject: string;
  sent: number;
  opened: number;
  clicked: number;
  replied: number;
  openRate: number;
  clickRate: number;
  replyRate: number;
}

interface FunnelStage {
  name: string;
  count: number;
  percentage: number;
  color: string;
}

const mockData: DashboardMetrics = {
  overview: {
    totalLeads: 1247,
    activeLeads: 892,
    convertedLeads: 142,
    totalRevenue: 284500,
    leadsGrowth: 12.5,
    conversionRate: 11.4,
  },
  emailMetrics: {
    sent: 15680,
    delivered: 15234,
    opened: 8234,
    clicked: 2156,
    replied: 892,
    bounced: 446,
    openRate: 54.1,
    clickRate: 14.2,
    replyRate: 5.9,
    bounceRate: 2.8,
  },
  sequenceMetrics: {
    activeSequences: 8,
    totalEnrollments: 2456,
    activeEnrollments: 1234,
    completedEnrollments: 892,
    avgCompletionTime: 4.2,
  },
  leadScoreDistribution: {
    cold: 234,
    warm: 456,
    hot: 312,
    qualified: 178,
    opportunity: 89,
    customer: 142,
  },
  recentActivity: [
    { id: '1', type: 'email_replied', description: 'Juan Pérez respondió a "Solicitud de Reunión"', timestamp: 'hace 2 min' },
    { id: '2', type: 'lead_created', description: 'Nuevo lead: María García de TechCorp', timestamp: 'hace 15 min' },
    { id: '3', type: 'email_opened', description: 'Carlos López abrió "Demo del Producto"', timestamp: 'hace 32 min' },
    { id: '4', type: 'sequence_completed', description: 'Lead completó "Serie de Bienvenida"', timestamp: 'hace 1 hora' },
    { id: '5', type: 'stage_changed', description: 'Acme Inc movido a Oportunidad', timestamp: 'hace 2 horas' },
  ],
  topPerformingEmails: [
    { id: '1', name: 'Email de Bienvenida', subject: '¡Bienvenido a Nuestra Plataforma!', sent: 1234, opened: 890, clicked: 234, replied: 123, openRate: 72.1, clickRate: 19.0, replyRate: 10.0 },
    { id: '2', name: 'Actualización de Producto', subject: 'Nuevas Funciones Apenas Lanzadas', sent: 2156, opened: 1456, clicked: 456, replied: 189, openRate: 67.5, clickRate: 21.1, replyRate: 8.8 },
    { id: '3', name: 'Caso de Éxito', subject: 'Cómo Empresa X Aumentó sus Ingresos en 150%', sent: 892, opened: 678, clicked: 234, replied: 89, openRate: 76.0, clickRate: 26.2, replyRate: 10.0 },
  ],
  conversionFunnel: [
    { name: 'Leads', count: 1247, percentage: 100, color: '#3b82f6' },
    { name: 'Prospectos', count: 892, percentage: 71.5, color: '#8b5cf6' },
    { name: 'Oportunidades', count: 356, percentage: 28.5, color: '#f59e0b' },
    { name: 'Clientes', count: 142, percentage: 11.4, color: '#22c55e' },
  ],
};

export default function AnalyticsDashboard() {
  const [metrics, setMetrics] = useState<DashboardMetrics>(mockData);
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [isLoading, setIsLoading] = useState(false);

  const refreshData = () => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
    }, 1000);
  };

  const MetricCard = ({ 
    title, 
    value, 
    change, 
    icon: Icon,
    trend 
  }: { 
    title: string; 
    value: string | number; 
    change?: number; 
    icon: any;
    trend?: 'up' | 'down' | 'neutral';
  }) => (
    <Card className="relative overflow-hidden">
      <CardContent className="pt-6">
        <div className="flex justify-between items-start">
          <div>
            <p className="text-sm text-zinc-400 mb-1">{title}</p>
            <div className="text-3xl font-bold">{value}</div>
            {change !== undefined && (
              <div className={`flex items-center mt-2 text-sm ${
                trend === 'up' ? 'text-green-400' : trend === 'down' ? 'text-red-400' : 'text-zinc-400'
              }`}>
                {trend === 'up' ? <ArrowUpRight className="h-4 w-4 mr-1" /> : 
                 trend === 'down' ? <ArrowDownRight className="h-4 w-4 mr-1" /> : null}
                {change > 0 ? '+' : ''}{change}% vs período anterior
              </div>
            )}
          </div>
          <div className="p-3 bg-zinc-800 rounded-xl">
            <Icon className="h-5 w-5 text-zinc-400" />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  const ActivityIcon = ({ type }: { type: ActivityItem['type'] }) => {
    const icons = {
      lead_created: Users,
      email_sent: Mail,
      email_opened: MousePointer,
      email_replied: MessageSquare,
      sequence_completed: CheckCircle,
      stage_changed: TrendingUp,
    };
    const Icon = icons[type] || Activity;
    return <Icon className="h-4 w-4" />;
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Panel de Análisis</h1>
          <p className="text-zinc-400">Rastrea tu generación de leads y rendimiento de conversión</p>
        </div>
        <div className="flex gap-2">
          <Tabs value={timeRange} onValueChange={(v) => setTimeRange(v as any)}>
            <TabsList>
              <TabsTrigger value="7d">7D</TabsTrigger>
              <TabsTrigger value="30d">30D</TabsTrigger>
              <TabsTrigger value="90d">90D</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="outline" size="sm" onClick={refreshData}>
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
          <Button variant="outline" size="sm">
            <Download className="h-4 w-4 mr-2" />
            Exportar
          </Button>
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList>
          <TabsTrigger value="overview">Resumen</TabsTrigger>
          <TabsTrigger value="emails">Rendimiento de Emails</TabsTrigger>
          <TabsTrigger value="sequences">Secuencias</TabsTrigger>
          <TabsTrigger value="leads">Scoring de Leads</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard 
              title="Total de Leads" 
              value={metrics.overview.totalLeads.toLocaleString()} 
              change={metrics.overview.leadsGrowth}
              trend="up"
              icon={Users}
            />
            <MetricCard 
              title="Leads Activos" 
              value={metrics.overview.activeLeads.toLocaleString()} 
              change={8.2}
              trend="up"
              icon={Activity}
            />
            <MetricCard 
              title="Tasa de Conversión" 
              value={`${metrics.overview.conversionRate}%`} 
              change={2.1}
              trend="up"
              icon={Target}
            />
            <MetricCard 
              title="Ingresos Totales" 
              value={`$${metrics.overview.totalRevenue.toLocaleString()}`} 
              change={15.3}
              trend="up"
              icon={DollarSign}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Embudo de Conversión
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {metrics.conversionFunnel.map((stage) => (
                    <div key={stage.name}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium">{stage.name}</span>
                        <span className="text-zinc-400">
                          {stage.count.toLocaleString()} ({stage.percentage}%)
                        </span>
                      </div>
                      <div className="h-3 bg-zinc-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full transition-all duration-500"
                          style={{ 
                            width: `${stage.percentage}%`,
                            backgroundColor: stage.color 
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="h-5 w-5" />
                  Actividad Reciente
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {metrics.recentActivity.map((activity) => (
                    <div key={activity.id} className="flex items-start gap-3">
                      <div className="p-2 bg-zinc-800 rounded-lg">
                        <ActivityIcon type={activity.type} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{activity.description}</p>
                        <p className="text-xs text-zinc-500">{activity.timestamp}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="emails" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Enviados</div>
                <div className="text-2xl font-bold">{metrics.emailMetrics.sent.toLocaleString()}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Tasa de Apertura</div>
                <div className="text-2xl font-bold text-green-400">{metrics.emailMetrics.openRate}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Tasa de Clics</div>
                <div className="text-2xl font-bold text-blue-400">{metrics.emailMetrics.clickRate}%</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Tasa de Respuesta</div>
                <div className="text-2xl font-bold text-yellow-400">{metrics.emailMetrics.replyRate}%</div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Emails con Mejor Rendimiento</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-zinc-800">
                      <th className="text-left py-3 px-4 text-sm font-medium text-zinc-400">Email</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-zinc-400">Enviados</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-zinc-400">Apertura</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-zinc-400">Clics</th>
                      <th className="text-right py-3 px-4 text-sm font-medium text-zinc-400">Respuestas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.topPerformingEmails.map((email) => (
                      <tr key={email.id} className="border-b border-zinc-800/50">
                        <td className="py-3 px-4">
                          <div className="font-medium">{email.name}</div>
                          <div className="text-sm text-zinc-500 truncate max-w-[200px]">{email.subject}</div>
                        </td>
                        <td className="text-right py-3 px-4">{email.sent.toLocaleString()}</td>
                        <td className="text-right py-3 px-4">
                          <span className={email.openRate > 60 ? 'text-green-400' : 'text-yellow-400'}>
                            {email.openRate}%
                          </span>
                        </td>
                        <td className="text-right py-3 px-4">
                          <span className={email.clickRate > 15 ? 'text-blue-400' : 'text-zinc-400'}>
                            {email.clickRate}%
                          </span>
                        </td>
                        <td className="text-right py-3 px-4">
                          <span className={email.replyRate > 8 ? 'text-yellow-400' : 'text-zinc-400'}>
                            {email.replyRate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sequences" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Secuencias Activas</div>
                <div className="text-2xl font-bold">{metrics.sequenceMetrics.activeSequences}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Inscripciones Activas</div>
                <div className="text-2xl font-bold">{metrics.sequenceMetrics.activeEnrollments.toLocaleString()}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-sm text-zinc-400">Tiempo Prom. de Finalización</div>
                <div className="text-2xl font-bold">{metrics.sequenceMetrics.avgCompletionTime} días</div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="leads" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Distribución de Score de Leads</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {Object.entries(metrics.leadScoreDistribution).map(([stage, count]) => (
                  <div key={stage} className="text-center p-4 bg-zinc-800/50 rounded-xl">
                    <div className="text-2xl font-bold mb-1">{count}</div>
                    <div className="text-sm text-zinc-400 capitalize">{stage === 'cold' ? 'Frío' : stage === 'warm' ? 'Cálido' : stage === 'hot' ? 'Caliente' : stage === 'qualified' ? 'Cualificado' : stage === 'opportunity' ? 'Oportunidad' : 'Cliente'}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}