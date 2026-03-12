'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Loader2, Flame, Pause, Zap, TrendingUp, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface LeadData {
  id: string;
  name: string;
  company: string;
  title: string;
  source: string;
  score: number;
  status: 'NEW' | 'QUALIFIED' | 'CONTACTED' | 'CONVERTED' | 'REJECTED';
  metadata: Record<string, unknown>;
  tenant_id: string;
}

interface Pitch {
  subject: string;
  body: string;
  cta: string;
}

interface Message {
  role: 'user' | 'agent';
  content: string;
  type?: 'text' | 'progress' | 'result' | 'hunter';
  data?: Record<string, unknown>;
}

interface AgentChatProps {
  onLeadsFound: (leads: LeadData[]) => void;
}

export default function AgentChat({ onLeadsFound }: AgentChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'agent', content: 'Nexus activo. Puedo buscar leads en Minvu o ejecutar el ciclo de caza. ¿Qué necesitas?' }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [leads, setLeads] = useState<LeadData[]>([]);
  const [isHunting, setIsHunting] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const runHunterCycle = async () => {
    setIsHunting(true);
    setMessages(prev => [...prev, {
      role: 'agent',
      content: 'Iniciando ciclo de caza de leads...',
      type: 'hunter',
      data: { step: 'starting', progress: 0 }
    }]);

    try {
      const response = await fetch('/api/agents/hunt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Hunter cycle failed');

      const result = await response.json();

      const hotLeads = result.leads?.filter((l: LeadData) => l.score >= 80) ?? [];

      if (hotLeads.length > 0) {
        setLeads(prev => {
          const updated = [...prev, ...hotLeads];
          return updated.sort((a, b) => b.score - a.score);
        });
        onLeadsFound(hotLeads);
      }

      setMessages(prev => [...prev, {
        role: 'agent',
        content: `Ciclo completado: ${result.processed ?? 0} leads procesados, ${hotLeads.length} leads calientes.`,
        type: 'hunter',
        data: { processed: result.processed, hot: hotLeads.length }
      }]);

    } catch (error) {
      setMessages(prev => [...prev, {
        role: 'agent',
        content: `Error en ciclo de caza: ${error instanceof Error ? error.message : 'Unknown error'}`
      }]);
    } finally {
      setIsHunting(false);
    }
  };

  const fetchQualifiedLeads = async () => {
    setIsThinking(true);
    try {
      const response = await fetch('/api/leads?status=QUALIFIED');
      const data = await response.json();
      const sortedLeads = (data.leads ?? []).sort((a: LeadData, b: LeadData) => b.score - a.score);
      setLeads(sortedLeads);
      setMessages(prev => [...prev, {
        role: 'agent',
        content: `Cargados ${sortedLeads.length} leads QUALIFIED ordenados por score.`
      }]);
    } catch {
      setMessages(prev => [...prev, { role: 'agent', content: 'Error cargando leads.' }]);
    } finally {
      setIsThinking(false);
    }
  };

  const getSentimentBadge = (lead: LeadData) => {
    const lastNote = lead.metadata?.lastContactNote as string ?? '';
    const sentiment = lead.metadata?.lastSentiment as string ?? '';

    if (sentiment === 'DEFENSIVE' || lastNote.toLowerCase().includes('no necesito')) {
      return <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30"><Pause className="w-3 h-3 mr-1" />EN ESPERA</Badge>;
    }
    if (lead.score >= 80) {
      return <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30"><Flame className="w-3 h-3 mr-1" />CALIENTE</Badge>;
    }
    if (sentiment === 'INTERESTED') {
      return <Badge className="bg-green-500/20 text-green-400 border-green-500/30"><Zap className="w-3 h-3 mr-1" />INTERESADO</Badge>;
    }
    return null;
  };

  const renderLeadCard = (lead: LeadData) => {
    const pitch = lead.metadata?.generatedPitch as Pitch | undefined;
    const reasoning = lead.metadata?.hunterReasoning as string[] | undefined;

    return (
      <Card key={lead.id} className="bg-gradient-to-br from-card/80 to-card/40 backdrop-blur-md border border-white/10 shadow-xl">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-medium text-foreground">{lead.name || lead.company}</CardTitle>
              <p className="text-xs text-muted-foreground">{lead.title} • {lead.source}</p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-foreground">{lead.score}</span>
                <TrendingUp className={`w-4 h-4 ${lead.score >= 80 ? 'text-orange-400' : 'text-muted-foreground'}`} />
              </div>
              {getSentimentBadge(lead)}
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {lead.score >= 80 && pitch && (
            <div className="mt-3 p-3 rounded-lg bg-orange-500/10 border border-orange-500/20">
              <p className="text-xs font-medium text-orange-300 mb-1">📧 Pitch Generado:</p>
              <p className="text-xs text-muted-foreground line-clamp-2">{pitch.subject}</p>
              {pitch.cta && <p className="text-xs text-orange-400 mt-1">CTA: {pitch.cta}</p>}
            </div>
          )}
          {reasoning && reasoning.length > 0 && (
            <div className="mt-2">
              <p className="text-[10px] text-muted-foreground/70">Reasoning:</p>
              {reasoning.slice(0, 2).map((r, i) => (
                <p key={i} className="text-[10px] text-muted-foreground/50">• {r}</p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="flex flex-col h-full bg-gradient-to-br from-background via-background to-card/30">
      <Tabs defaultValue="chat" className="flex flex-col h-full">
        <div className="border-b border-white/5 px-4 py-2 bg-card/50 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <TabsList className="bg-white/5">
              <TabsTrigger value="chat" className="data-[state=active]:bg-white/10">Chat</TabsTrigger>
              <TabsTrigger value="leads" className="data-[state=active]:bg-white/10">
                Leads {leads.length > 0 && <Badge variant="outline" className="ml-1 h-5 text-[10px]">{leads.length}</Badge>}
              </TabsTrigger>
            </TabsList>
            <Button
              size="sm"
              onClick={runHunterCycle}
              disabled={isHunting}
              className="bg-gradient-to-r from-orange-600 to-red-600 hover:from-orange-500 hover:to-red-500 text-white border-0"
            >
              {isHunting ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Zap className="w-3 h-3 mr-1" />}
              {isHunting ? 'Cazando...' : 'Ejecutar Hunter'}
            </Button>
          </div>
        </div>

        <TabsContent value="chat" className="flex-1 flex flex-col m-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-6" ref={scrollRef}>
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start max-w-[90%]'}`}>
                {msg.role === 'agent' && (
                  <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                )}
                
                <div className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                  <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm backdrop-blur-sm ${
                    msg.role === 'user' 
                      ? 'bg-primary text-primary-foreground rounded-br-sm' 
                      : 'bg-white/5 text-foreground border border-white/10 rounded-bl-sm'
                  }`}>
                    {msg.content}
                    
                    {msg.type === 'hunter' && msg.data && (
                      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                        {(msg.data as { hot?: number }).hot ? (
                          <span className="flex items-center gap-1 text-orange-400">
                            <Flame className="w-3 h-3" /> {(msg.data as { hot: number }).hot} leads calientes
                          </span>
                        ) : null}
                        {(msg.data as { processed?: number }).processed !== undefined && (
                          <span className="text-muted-foreground/60">• {(msg.data as { processed: number }).processed} procesados</span>
                        )}
                      </div>
                    )}
                    
                    {msg.type === 'progress' && msg.data && (
                      <div className="mt-3 min-w-[200px]">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>{(msg.data as { step?: string }).step === 'analyzing' ? 'Analizando...' : `Extrayendo ${(msg.data as { current?: number }).current}/${(msg.data as { total?: number }).total}`}</span>
                          <span>{(msg.data as { progress?: number }).progress}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-primary transition-all duration-500 ease-out" 
                            style={{ width: `${msg.data.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {msg.role === 'user' && (
                  <div className="h-8 w-8 rounded-lg bg-secondary flex items-center justify-center shrink-0 mt-1">
                    <User className="h-4 w-4 text-secondary-foreground" />
                  </div>
                )}
              </div>
            ))}
            {isThinking && !messages.some(m => m.type === 'progress') && (
              <div className="flex gap-3 justify-start animate-pulse max-w-[85%]">
                <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-4 w-4 text-primary" />
                </div>
                <div className="bg-white/5 text-muted-foreground text-xs py-3 px-4 rounded-2xl rounded-bl-sm border border-white/10 flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin"/> Procesando...
                </div>
              </div>
            )}
          </div>

          <div className="p-4 bg-card/50 border-t border-white/5 backdrop-blur-sm">
            <div className="relative flex items-center gap-2">
              <input 
                type="text" 
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Ej: Ejecutar ciclo de caza..."
                className="flex-1 bg-white/5 text-foreground text-sm placeholder:text-muted-foreground border border-white/10 focus:border-white/20 rounded-xl py-3 pl-4 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all backdrop-blur-sm"
              />
              <button 
                onClick={handleSend}
                disabled={!input || isThinking}
                className="absolute right-2 top-1.5 h-8 w-8 bg-primary text-primary-foreground rounded-lg flex items-center justify-center hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 text-center">
              <p className="text-[10px] text-muted-foreground/50">Nexus AI v2.2 • Multi-Tenant Agent Platform</p>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="leads" className="flex-1 m-0 overflow-y-auto p-4">
          {leads.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <AlertTriangle className="w-12 h-12 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground text-sm">No hay leads cargados</p>
              <p className="text-muted-foreground/50 text-xs mt-1">Ejecuta el Hunter para encontrar leads</p>
              <Button variant="outline" size="sm" onClick={fetchQualifiedLeads} className="mt-4">
                Cargar leads QUALIFIED
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-foreground">
                  Leads por Score
                  <span className="ml-2 text-xs text-muted-foreground">({leads.length})</span>
                </h3>
                <div className="flex gap-2">
                  <Badge variant="outline" className="border-orange-500/30 text-orange-400">
                    <Flame className="w-3 h-3 mr-1" />{leads.filter(l => l.score >= 80).length} Calientes
                  </Badge>
                </div>
              </div>
              <div className="grid gap-3">
                {leads.map(lead => renderLeadCard(lead))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );

  async function handleSend() {
    if (!input.trim()) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    
    const lowerMsg = userMsg.toLowerCase();
    
    if (lowerMsg.includes('hunter') || lowerMsg.includes('caza') || lowerMsg.includes('ejecutar')) {
      await runHunterCycle();
      return;
    }

    if (lowerMsg.includes('leads') || lowerMsg.includes('ver leads')) {
      await fetchQualifiedLeads();
      return;
    }

    if (lowerMsg.includes('minvu') || lowerMsg.includes('condominios')) {
      setIsThinking(true);
      setMessages(prev => [...prev, { 
        role: 'agent', 
        content: 'Iniciando análisis del portal Minvu...', 
        type: 'progress',
        data: { step: 'analyzing', progress: 10 } 
      }]);
      setIsThinking(false);
      return;
    }

    setIsThinking(true);
    setTimeout(() => {
      setMessages(prev => [...prev, { role: 'agent', content: 'Entendido. Puedo ejecutar el ciclo de Hunter, cargar leads o buscar en Minvu.' }]);
      setIsThinking(false);
    }, 1000);
  }
}
