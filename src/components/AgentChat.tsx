import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles, Loader2, ArrowRight } from 'lucide-react';
import { stich_search_leads, Lead } from '@/mcp/stich-tools';
import { Button } from '@/components/ui/button';

interface Message {
  role: 'user' | 'agent';
  content: string;
  type?: 'text' | 'progress' | 'result';
  data?: any;
}

interface AgentChatProps {
  onLeadsFound: (leads: Lead[]) => void;
}

export default function AgentChat({ onLeadsFound }: AgentChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'agent', content: 'Nexus activo. Puedo buscar leads en Minvu o analizar bases de datos. ¿Qué necesitas?' }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const processMinvuSearch = async (url: string) => {
    setIsThinking(true);
    // Add progress message
    const progressMsgId = Date.now();
    setMessages(prev => [...prev, { 
      role: 'agent', 
      content: 'Iniciando análisis del portal Minvu...', 
      type: 'progress',
      data: { step: 'analyzing', progress: 10 } 
    }]);

    try {
      // 1. Analyze
      const analyzeRes = await fetch('/api/scraper/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const analyzeData = await analyzeRes.json();
      
      if (!analyzeData.links || analyzeData.links.length === 0) {
        throw new Error('No se encontraron administradores en el enlace proporcionado.');
      }

      setMessages(prev => {
        const newMsgs = [...prev];
        const lastMsg = newMsgs[newMsgs.length - 1];
        if (lastMsg.type === 'progress') {
          lastMsg.content = `Encontrados ${analyzeData.links.length} perfiles. Extrayendo datos...`;
          lastMsg.data = { step: 'extracting', progress: 30, total: analyzeData.links.length, current: 0 };
        }
        return newMsgs;
      });

      // 2. Extract (Batch processing)
      const extractedLeads: Lead[] = [];
      const links = analyzeData.links.slice(0, 5); // Limit to 5 for demo speed
      
      for (let i = 0; i < links.length; i++) {
        const link = links[i];
        try {
          const extractRes = await fetch('/api/scraper/extract', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: link }),
          });
          const leadData = await extractRes.json();
          
          if (leadData.name) {
            extractedLeads.push({
              id: crypto.randomUUID(),
              name: leadData.name,
              company: 'Administración Independiente',
              title: 'Administrador Minvu',
              source: 'Minvu',
              score: 80,
              status: 'Nuevo',
              // @ts-ignore - Adding extra fields safely
              email: leadData.email,
              phone: leadData.phone,
              region: leadData.region,
              details: leadData
            } as any);
          }

          // Update progress
          setMessages(prev => {
            const newMsgs = [...prev];
            const lastMsg = newMsgs[newMsgs.length - 1];
            if (lastMsg.type === 'progress') {
              lastMsg.data = { ...lastMsg.data, current: i + 1, progress: 30 + Math.floor(((i + 1) / links.length) * 60) };
            }
            return newMsgs;
          });

        } catch (e) {
          console.error(`Error extracting ${link}`, e);
        }
      }

      // 3. Finish
      onLeadsFound(extractedLeads);
      setMessages(prev => {
        // Remove progress message and add result
        const filtered = prev.filter(m => m.type !== 'progress');
        return [...filtered, { 
          role: 'agent', 
          content: `Búsqueda completada. He extraído ${extractedLeads.length} leads de Minvu.`, 
          type: 'result',
          data: { count: extractedLeads.length }
        }];
      });

    } catch (error: any) {
      setMessages(prev => [...prev, { role: 'agent', content: `Error en la búsqueda: ${error.message}` }]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    
    // Check for Minvu Intent
    const lowerMsg = userMsg.toLowerCase();
    if (lowerMsg.includes('minvu') || lowerMsg.includes('condominios')) {
      // Check for URL or use default
      const defaultUrl = 'https://condominios.minvu.cl/#registro-publico'; // Simplified for demo, usually we'd need search params
      await processMinvuSearch(defaultUrl);
      return;
    }

    setIsThinking(true);

    try {
      if (lowerMsg.includes('buscar') || lowerMsg.includes('encuentra') || lowerMsg.includes('leads')) {
        const leads = await stich_search_leads(userMsg, 'Tech');
        onLeadsFound(leads);
        setMessages(prev => [...prev, { role: 'agent', content: `Búsqueda completada. He identificado ${leads.length} prospectos en base de datos interna.` }]);
      } else {
        setTimeout(() => {
           setMessages(prev => [...prev, { role: 'agent', content: "Entendido. ¿Necesitas ayuda con otra búsqueda o análisis?" }]);
        }, 1000);
      }
    } catch {
       setMessages(prev => [...prev, { role: 'agent', content: "Error en el protocolo de comunicación." }]);
    } finally {
      setIsThinking(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-card overflow-hidden">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6" ref={scrollRef}>
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start max-w-[90%]'}`}>
            {msg.role === 'agent' && (
               <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-4 w-4 text-primary" />
               </div>
            )}
            
            <div className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${
                msg.role === 'user' 
                    ? 'bg-primary text-primary-foreground rounded-br-sm' 
                    : 'bg-muted/50 text-foreground border border-border/50 rounded-bl-sm'
                }`}>
                {msg.content}
                
                {/* Progress UI */}
                {msg.type === 'progress' && msg.data && (
                    <div className="mt-3 min-w-[200px]">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>{msg.data.step === 'analyzing' ? 'Analizando...' : `Extrayendo ${msg.data.current}/${msg.data.total}`}</span>
                            <span>{msg.data.progress}%</span>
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

                {/* Result Actions */}
                {msg.type === 'result' && (
                    <div className="flex gap-2">
                        <Button size="sm" variant="outline" className="text-xs h-7">
                            <Sparkles className="w-3 h-3 mr-1" />
                            Generar Estrategia
                        </Button>
                    </div>
                )}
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
              <div className="bg-muted/50 text-muted-foreground text-xs py-3 px-4 rounded-2xl rounded-bl-sm border border-border/50 flex items-center gap-2">
                 <Loader2 className="h-3 w-3 animate-spin"/> Procesando...
              </div>
           </div>
        )}
      </div>

      {/* Input */}
      <div className="p-4 bg-background border-t border-border">
        <div className="relative flex items-center gap-2">
          <input 
            type="text" 
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ej: Buscar leads en Minvu..."
            className="flex-1 bg-muted/50 text-foreground text-sm placeholder:text-muted-foreground border border-transparent focus:border-border rounded-xl py-3 pl-4 pr-12 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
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
            <p className="text-[10px] text-muted-foreground">Nexus AI v2.2 • Capability: Minvu Scraper Active</p>
        </div>
      </div>
    </div>
  );
}
