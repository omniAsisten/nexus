"use client";

import { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Sparkles } from 'lucide-react';
import { stich_search_leads, Lead } from '@/mcp/stich-tools';

interface Message {
  role: 'user' | 'agent';
  content: string;
}

interface AgentChatProps {
  onLeadsFound: (leads: Lead[]) => void;
}

export default function AgentChat({ onLeadsFound }: AgentChatProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'agent', content: 'Nexus activo. ¿Qué estrategia de búsqueda iniciamos hoy?' }
  ]);
  const [input, setInput] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMsg }]);
    setIsThinking(true);

    try {
      // Reconocimiento de intención simple para el prototipo (Adaptado al español)
      const lowerMsg = userMsg.toLowerCase();
      if (lowerMsg.includes('buscar') || lowerMsg.includes('encuentra') || lowerMsg.includes('búscame') || lowerMsg.includes('leads')) {
        const leads = await stich_search_leads(userMsg, 'Tech');
        onLeadsFound(leads);
        setMessages(prev => [...prev, { role: 'agent', content: `Búsqueda completada. He identificado ${leads.length} prospectos de alto valor.` }]);
      } else {
        // Simulación de respuesta genérica
        setTimeout(() => {
           setMessages(prev => [...prev, { role: 'agent', content: "Procesando solicitud en la red neuronal..." }]);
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
      {/* Header removed as it is now in page title */}
      
      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6" ref={scrollRef}>
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start max-w-[85%]'}`}>
            {msg.role === 'agent' && (
               <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-4 w-4 text-primary" />
               </div>
            )}
            <div className={`p-4 rounded-2xl text-sm leading-relaxed shadow-sm ${
              msg.role === 'user' 
                ? 'bg-primary text-primary-foreground rounded-br-sm' 
                : 'bg-muted/50 text-foreground border border-border/50 rounded-bl-sm'
            }`}>
              {msg.content}
            </div>
            {msg.role === 'user' && (
                <div className="h-8 w-8 rounded-lg bg-secondary flex items-center justify-center shrink-0 mt-1">
                    <User className="h-4 w-4 text-secondary-foreground" />
                </div>
            )}
          </div>
        ))}
        {isThinking && (
           <div className="flex gap-3 justify-start animate-pulse max-w-[85%]">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                  <Bot className="h-4 w-4 text-primary" />
              </div>
              <div className="bg-muted/50 text-muted-foreground text-xs py-3 px-4 rounded-2xl rounded-bl-sm border border-border/50 flex items-center gap-2">
                 <Sparkles className="h-3 w-3 animate-spin"/> Analizando datos...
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
            placeholder="Escribe tu comando..."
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
            <p className="text-[10px] text-muted-foreground">Nexus AI v2.1 • Secure Connection</p>
        </div>
      </div>
    </div>
  );
}
