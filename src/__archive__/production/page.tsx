'use client';

import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Zap, 
  Bot, 
  Mail, 
  Calendar, 
  TrendingUp, 
  Flame,
  CheckCircle,
  XCircle,
  Play,
  RefreshCw,
  Target,
  Users,
  Clock,
  AlertTriangle
} from 'lucide-react';

interface PipelineMetrics {
  leads: {
    total: number;
    hot: number;
    qualified: number;
    avgScore: number;
  };
  activity: {
    actions24h: number;
    emailsSent7d: number;
    demosScheduled: number;
  };
}

interface PipelineResult {
  success: boolean;
  hunter?: { processed: number; hotLeads: number };
  farmer?: { processed: number; interested: number };
  emails?: { sent: number; failed: number };
  errors: string[];
}

export default function ProductionPipeline() {
  const [metrics, setMetrics] = useState<PipelineMetrics | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [currentAction, setCurrentAction] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<PipelineResult | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = useCallback((message: string) => {
    setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${message}`, ...prev.slice(0, 49)]);
  }, []);

  const fetchMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/pipeline/run');
      if (res.ok) {
        const data = await res.json();
        setMetrics(data);
      }
    } catch (error) {
      console.error('Error fetching metrics:', error);
    }
  }, []);

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000);
    return () => clearInterval(interval);
  }, [fetchMetrics]);

  const runPipeline = async (action: 'run_hunter' | 'run_farmer' | 'email_hot_leads' | 'full_cycle') => {
    setIsRunning(true);
    setCurrentAction(action);
    setLastResult(null);

    const actionNames: Record<string, string> = {
      run_hunter: 'Ejecutando Hunter...',
      run_farmer: 'Ejecutando Farmer...',
      email_hot_leads: 'Enviando emails...',
      full_cycle: 'Ciclo completo en progreso...'
    };

    addLog(actionNames[action]);

    try {
      const res = await fetch('/api/pipeline/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });

      const result = await res.json();
      setLastResult(result);

      if (result.success) {
        if (result.hunter) {
          addLog(`Hunter: ${result.hunter.processed} leads procesados, ${result.hunter.hotLeads} calientes`);
        }
        if (result.farmer) {
          addLog(`Farmer: ${result.farmer.processed} leads procesados, ${result.farmer.interested} interesados`);
        }
        if (result.emails) {
          addLog(`Emails: ${result.emails.sent} enviados, ${result.emails.failed} fallidos`);
        }
        addLog('✅ Pipeline completado exitosamente');
      } else {
        addLog(`❌ Error: ${result.error}`);
      }
    } catch (error) {
      addLog(`❌ Error ejecutando pipeline: ${error}`);
    } finally {
      setIsRunning(false);
      setCurrentAction(null);
      fetchMetrics();
    }
  };

  const conversionRate = metrics 
    ? Math.round((metrics.leads.qualified / metrics.leads.total) * 100) || 0 
    : 0;

  return (
    <div className="min-h-screen bg-[#050505] text-white p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Zap className="h-8 w-8 text-orange-400" />
              Pipeline de Producción
            </h1>
            <p className="text-zinc-400 mt-1">Automatización completa del ciclo de captación</p>
          </div>
          <Button 
            onClick={fetchMetrics} 
            variant="outline" 
            className="border-white/10 hover:bg-white/5"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Actualizar
          </Button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Total Leads</p>
                  <div className="text-3xl font-bold mt-1">{metrics?.leads.total || 0}</div>
                </div>
                <Users className="h-8 w-8 text-blue-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Leads Calientes</p>
                  <div className="text-3xl font-bold mt-1 text-orange-400">
                    {metrics?.leads.hot || 0}
                  </div>
                </div>
                <Flame className="h-8 w-8 text-orange-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Calificados</p>
                  <div className="text-3xl font-bold mt-1 text-green-400">
                    {metrics?.leads.qualified || 0}
                  </div>
                </div>
                <Target className="h-8 w-8 text-green-400" />
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Conversión</p>
                  <div className="text-3xl font-bold mt-1 text-purple-400">
                    {conversionRate}%
                  </div>
                </div>
                <TrendingUp className="h-8 w-8 text-purple-400" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Activity Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-blue-500/20 rounded-xl">
                  <Bot className="h-6 w-6 text-blue-400" />
                </div>
                <div>
                  <p className="text-zinc-400 text-sm">Acciones 24h</p>
                  <div className="text-2xl font-bold">{metrics?.activity.actions24h || 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-500/20 rounded-xl">
                  <Mail className="h-6 w-6 text-purple-400" />
                </div>
                <div>
                  <p className="text-zinc-400 text-sm">Emails 7 días</p>
                  <div className="text-2xl font-bold">{metrics?.activity.emailsSent7d || 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-orange-500/20 rounded-xl">
                  <Calendar className="h-6 w-6 text-orange-400" />
                </div>
                <div>
                  <p className="text-zinc-400 text-sm">Demos Agendadas</p>
                  <div className="text-2xl font-bold">{metrics?.activity.demosScheduled || 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Pipeline Actions */}
        <Card className="bg-zinc-900/50 border-white/10 mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-orange-400" />
              Ejecutar Pipeline
            </CardTitle>
            <CardDescription>
              Selecciona una acción para ejecutar el ciclo de captación
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button
                onClick={() => runPipeline('run_hunter')}
                disabled={isRunning}
                className="h-auto py-4 bg-gradient-to-br from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500"
              >
                <div className="flex flex-col items-center gap-2">
                  <Bot className="h-6 w-6" />
                  <span>Hunter</span>
                  <span className="text-xs opacity-70">Buscar y puntuar leads</span>
                </div>
              </Button>

              <Button
                onClick={() => runPipeline('run_farmer')}
                disabled={isRunning}
                className="h-auto py-4 bg-gradient-to-br from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500"
              >
                <div className="flex flex-col items-center gap-2">
                  <TrendingUp className="h-6 w-6" />
                  <span>Farmer</span>
                  <span className="text-xs opacity-70">Nutrir leads calificados</span>
                </div>
              </Button>

              <Button
                onClick={() => runPipeline('email_hot_leads')}
                disabled={isRunning}
                className="h-auto py-4 bg-gradient-to-br from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500"
              >
                <div className="flex flex-col items-center gap-2">
                  <Mail className="h-6 w-6" />
                  <span>Email Leads</span>
                  <span className="text-xs opacity-70">Enviar a calientes</span>
                </div>
              </Button>

              <Button
                onClick={() => runPipeline('full_cycle')}
                disabled={isRunning}
                className="h-auto py-4 bg-gradient-to-br from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500"
              >
                <div className="flex flex-col items-center gap-2">
                  {isRunning && currentAction === 'full_cycle' ? (
                    <RefreshCw className="h-6 w-6 animate-spin" />
                  ) : (
                    <Play className="h-6 w-6" />
                  )}
                  <span>Ciclo Completo</span>
                  <span className="text-xs opacity-70">Hunter → Email</span>
                </div>
              </Button>
            </div>

            {isRunning && (
              <div className="mt-4">
                <div className="flex items-center gap-2 text-sm text-zinc-400">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {currentAction === 'run_hunter' && 'Ejecutando Hunter...'}
                  {currentAction === 'run_farmer' && 'Ejecutando Farmer...'}
                  {currentAction === 'email_hot_leads' && 'Enviando emails...'}
                  {currentAction === 'full_cycle' && 'Ejecutando ciclo completo...'}
                </div>
                <Progress value={undefined} className="mt-2 animate-pulse" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results & Logs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Last Result */}
          {lastResult && (
            <Card className="bg-zinc-900/50 border-white/10">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  {lastResult.success ? (
                    <CheckCircle className="h-5 w-5 text-green-400" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-400" />
                  )}
                  Último Resultado
                </CardTitle>
              </CardHeader>
              <CardContent>
                {lastResult.hunter && (
                  <div className="space-y-2 mb-4">
                    <h4 className="text-sm font-medium text-zinc-400">Hunter</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-black/30 p-3 rounded-lg">
                        <p className="text-xs text-zinc-500">Procesados</p>
                        <p className="text-xl font-bold">{lastResult.hunter.processed}</p>
                      </div>
                      <div className="bg-black/30 p-3 rounded-lg">
                        <p className="text-xs text-zinc-500">Calientes</p>
                        <p className="text-xl font-bold text-orange-400">{lastResult.hunter.hotLeads}</p>
                      </div>
                    </div>
                  </div>
                )}

                {lastResult.emails && (
                  <div className="space-y-2 mb-4">
                    <h4 className="text-sm font-medium text-zinc-400">Emails</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-black/30 p-3 rounded-lg">
                        <p className="text-xs text-zinc-500">Enviados</p>
                        <p className="text-xl font-bold text-green-400">{lastResult.emails.sent}</p>
                      </div>
                      <div className="bg-black/30 p-3 rounded-lg">
                        <p className="text-xs text-zinc-500">Fallidos</p>
                        <p className="text-xl font-bold text-red-400">{lastResult.emails.failed}</p>
                      </div>
                    </div>
                  </div>
                )}

                {lastResult.errors.length > 0 && (
                  <div className="mt-4">
                    <h4 className="text-sm font-medium text-red-400 mb-2">Errores</h4>
                    <div className="space-y-1">
                      {lastResult.errors.map((err, i) => (
                        <p key={i} className="text-xs text-red-300 bg-red-500/10 p-2 rounded">
                          {err}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Logs */}
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-zinc-400" />
                Logs de Ejecución
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-black/50 rounded-lg p-4 h-64 overflow-y-auto font-mono text-xs">
                {logs.length === 0 ? (
                  <p className="text-zinc-500">Sin logs aún. Ejecuta una acción para ver el progreso.</p>
                ) : (
                  logs.map((log, i) => (
                    <p key={i} className={`py-0.5 ${log.includes('❌') ? 'text-red-400' : log.includes('✅') ? 'text-green-400' : 'text-zinc-400'}`}>
                      {log}
                    </p>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Tips */}
        <Card className="bg-zinc-900/50 border-white/10 mt-6">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-400 flex-shrink-0 mt-0.5" />
              <div>
                <h4 className="font-medium">Recomendaciones de Producción</h4>
                <ul className="text-sm text-zinc-400 mt-2 space-y-1">
                  <li>• Ejecuta Hunter cada 6 horas para mantener leads actualizados</li>
                  <li>• Revisa leads con score &gt;80 para envío manual de emails personalizados</li>
                  <li>• Programa el ciclo completo vía cron job para automatización total</li>
                  <li>• Monitorea la tasa de apertura de emails en Analytics</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
