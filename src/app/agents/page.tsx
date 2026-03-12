'use client';

import { useEffect, useState } from 'react';
import { Zap, Target, TrendingUp, Users, Clock, AlertTriangle, CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface AgentStats {
  hunter?: {
    id: string;
    status: string;
  } | null;
  farmer?: {
    id: string;
    status: string;
  } | null;
  stats: {
    actions_24h: number;
    hot_leads: number;
  };
}

interface FarmerState {
  tenant_id: string;
  qualified_leads_count: number;
  recent_sentiment: {
    INTERESTED: number;
    FRUSTRATED: number;
    DEFENSIVE: number;
    NEUTRAL: number;
  };
  last_actions: Array<{
    sentiment: string;
    action_type: string;
    timestamp: string;
  }>;
}

export default function AgentsPage() {
  const [agentStats, setAgentStats] = useState<AgentStats | null>(null);
  const [farmerState, setFarmerState] = useState<FarmerState | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRunningHunter, setIsRunningHunter] = useState(false);
  const [isRunningFarm, setIsRunningFarm] = useState(false);
  const [hunterResult, setHunterResult] = useState<{ processed: number; hotLeads: number } | null>(null);
  const [farmResult, setFarmResult] = useState<{ processed: number; summary: Record<string, number> } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [hunterRes, farmerRes] = await Promise.all([
        fetch('/api/agents/hunt', { headers: { 'x-tenant-id': 'demo-tenant-001' } }),
        fetch('/api/agents/farm', { headers: { 'x-tenant-id': 'demo-tenant-001' } })
      ]);

      const hunterData = await hunterRes.json();
      const farmerData = await farmerRes.json();

      setAgentStats(hunterData);
      setFarmerState(farmerData);
    } catch (error) {
      console.error('Error fetching agent data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const runHunter = async () => {
    setIsRunningHunter(true);
    setHunterResult(null);
    try {
      const res = await fetch('/api/agents/hunt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': 'demo-tenant-001' },
        body: JSON.stringify({ action: 'HUNT' })
      });
      const data = await res.json();
      setHunterResult({ processed: data.processed, hotLeads: data.hotLeads });
      await fetchData();
    } catch (error) {
      console.error('Error running hunter:', error);
    } finally {
      setIsRunningHunter(false);
    }
  };

  const runFarmer = async () => {
    setIsRunningFarm(true);
    setFarmResult(null);
    try {
      const res = await fetch('/api/agents/farm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant-id': 'demo-tenant-001' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      setFarmResult({ processed: data.processed, summary: data.summary });
      await fetchData();
    } catch (error) {
      console.error('Error running farmer:', error);
    } finally {
      setIsRunningFarm(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Panel de Agentes</h1>
          <p className="text-muted-foreground">Gestiona y ejecuta los ciclos de tus agentes IA</p>
        </div>
        <Button onClick={fetchData} variant="outline" size="sm">
          Actualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/5 border-orange-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-orange-400 flex items-center gap-2">
              <Zap className="h-4 w-4" /> Hunter Activo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{agentStats?.hunter?.status ?? 'INACTIVE'}</div>
            <p className="text-xs text-muted-foreground mt-1">Leads cazados en 24h</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5 border-blue-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-blue-400 flex items-center gap-2">
              <Target className="h-4 w-4" /> Farmer Activo
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{agentStats?.farmer?.status ?? 'INACTIVE'}</div>
            <p className="text-xs text-muted-foreground mt-1">Leads cualificados</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5 border-green-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-green-400 flex items-center gap-2">
              <TrendingUp className="h-4 w-4" /> Leads Calientes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{agentStats?.stats?.hot_leads ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Score ≥ 80</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5 border-purple-500/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-purple-400 flex items-center gap-2">
              <Clock className="h-4 w-4" /> Acciones 24h
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-foreground">{agentStats?.stats?.actions_24h ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Total ejecutadas</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="control" className="space-y-4">
        <TabsList>
          <TabsTrigger value="control">Control</TabsTrigger>
          <TabsTrigger value="sentiment">Sentimiento</TabsTrigger>
          <TabsTrigger value="logs">Logs Recientes</TabsTrigger>
        </TabsList>

        <TabsContent value="control" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="h-5 w-5 text-orange-400" />
                  Agente Hunter
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  El Hunter busca y puntúa leads automáticamente. Genera pitches para leads con score ≥ 80.
                </p>
                <Button 
                  onClick={runHunter} 
                  disabled={isRunningHunter}
                  className="w-full bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500"
                >
                  {isRunningHunter ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Zap className="mr-2 h-4 w-4" />}
                  {isRunningHunter ? 'Ejecutando...' : 'Ejecutar Ciclo Hunter'}
                </Button>
                {hunterResult && (
                  <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/20">
                    <p className="text-sm text-orange-300">✅ Ciclo completado</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {hunterResult.processed} leads procesados • {hunterResult.hotLeads} leads calientes
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Target className="h-5 w-5 text-blue-400" />
                  Agente Farmer
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  El Farmer nurtura leads QUALIFIED basándose en el historial de sentimiento. Evita repetir argumentos rechazados.
                </p>
                <Button 
                  onClick={runFarmer} 
                  disabled={isRunningFarm}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500"
                >
                  {isRunningFarm ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Target className="mr-2 h-4 w-4" />}
                  {isRunningFarm ? 'Ejecutando...' : 'Ejecutar Ciclo Farmer'}
                </Button>
                {farmResult && (
                  <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <p className="text-sm text-blue-300">✅ Ciclo completado</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {farmResult.processed} leads procesados
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="sentiment">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Distribución de Sentimiento</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                  <CheckCircle className="h-8 w-8 mx-auto text-green-400 mb-2" />
                  <div className="text-2xl font-bold text-green-400">{farmerState?.recent_sentiment?.INTERESTED ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Interesados</div>
                </div>
                <div className="text-center p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                  <AlertTriangle className="h-8 w-8 mx-auto text-yellow-400 mb-2" />
                  <div className="text-2xl font-bold text-yellow-400">{farmerState?.recent_sentiment?.DEFENSIVE ?? 0}</div>
                  <div className="text-xs text-muted-foreground">En Espera</div>
                </div>
                <div className="text-center p-4 rounded-lg bg-red-500/10 border border-red-500/20">
                  <XCircle className="h-8 w-8 mx-auto text-red-400 mb-2" />
                  <div className="text-2xl font-bold text-red-400">{farmerState?.recent_sentiment?.FRUSTRATED ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Frustrados</div>
                </div>
                <div className="text-center p-4 rounded-lg bg-gray-500/10 border border-gray-500/20">
                  <Users className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                  <div className="text-2xl font-bold text-gray-400">{farmerState?.recent_sentiment?.NEUTRAL ?? 0}</div>
                  <div className="text-xs text-muted-foreground">Neutrales</div>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-border">
                <p className="text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">{farmerState?.qualified_leads_count ?? 0}</span> leads en estado QUALIFIED esperando seguimiento
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Últimas Acciones</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {farmerState?.last_actions?.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No hay acciones registradas</p>
                ) : (
                  farmerState?.last_actions?.map((action, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={
                          action.sentiment === 'INTERESTED' ? 'border-green-500 text-green-400' :
                          action.sentiment === 'DEFENSIVE' ? 'border-yellow-500 text-yellow-400' :
                          action.sentiment === 'FRUSTRATED' ? 'border-red-500 text-red-400' :
                          'border-gray-500 text-gray-400'
                        }>
                          {action.sentiment}
                        </Badge>
                        <span className="text-sm text-foreground">{action.action_type}</span>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(action.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
