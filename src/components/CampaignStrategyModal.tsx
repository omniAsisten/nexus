import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sparkles, Send, Gift, DollarSign, Calendar, User, Zap, Save, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from "sonner";

interface CampaignStrategyModalProps {
  isOpen: boolean;
  onClose: () => void;
  leadsCount: number;
  onSend: (subject: string, body: string) => Promise<void>;
  senderName?: string;
}

type GoalType = 'nurture' | 'sell' | 'invite' | 'introduction';
type ToneType = 'professional' | 'friendly' | 'urgent';

export function CampaignStrategyModal({ isOpen, onClose, leadsCount, onSend, senderName = 'Adriana' }: CampaignStrategyModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [goal, setGoal] = useState<GoalType>('nurture');
  const [tone, setTone] = useState<ToneType>('professional');
  const [hook, setHook] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSubject, setGeneratedSubject] = useState('');
  const [generatedBody, setGeneratedBody] = useState('');

  const generateContent = async () => {
    setIsGenerating(true);
    try {
      const response = await fetch('/api/ai/generate-campaign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal, tone, senderName, hook }),
      });
      const data = await response.json();
      if (data.subject && data.body) {
        setGeneratedSubject(data.subject);
        setGeneratedBody(data.body);
        setStep(2); // Go to Preview/Edit
      }
    } catch (error) {
      console.error('Generation failed', error);
    } finally {
      setIsGenerating(false);
    }
  };


  const [isSavingTemplate, setIsSavingTemplate] = useState(false);

  const handleSaveTemplate = async () => {
    if (!generatedSubject || !generatedBody) return;
    
    setIsSavingTemplate(true);
    try {
      // Map goal to stage
      const stageMap: Record<string, string> = {
        nurture: 'lead',
        sell: 'prospect',
        invite: 'opportunity',
        introduction: 'lead'
      };
      
      const response = await fetch('/api/sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createTemplate',
          name: `Estrategia IA - ${goal.toUpperCase()} - ${new Date().toLocaleDateString()}`,
          subject: generatedSubject,
          body: generatedBody,
          stage: stageMap[goal] || 'lead',
          variables: ['name', 'company']
        }),
      });
      
      const data = await response.json();
      if (data.success) {
        toast.success('¡Plantilla guardada exitosamente en Secuencias!');
      } else {
        toast.error('Error al guardar la plantilla.');
      }
    } catch (error) {
      console.error('Save template failed', error);
      toast.error('Error al conectar con el módulo de secuencias.');
    } finally {
      setIsSavingTemplate(false);
    }
  };

  const handleSend = async () => {
    await onSend(generatedSubject, generatedBody);
    onClose();
  };

  const goals = [
    { id: 'nurture', icon: Gift, label: 'Aportar Valor', desc: 'Regalos, Guías, Tips' },
    { id: 'sell', icon: DollarSign, label: 'Venta Directa', desc: 'Ofrecer servicios' },
    { id: 'invite', icon: Calendar, label: 'Invitación', desc: 'Webinar, Evento' },
    { id: 'introduction', icon: User, label: 'Presentación', desc: 'Saludo inicial' },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] h-[500px] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-indigo-500" />
            Asistente de Estrategia de Marketing
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-2">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div 
                key="step1"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                className="space-y-6"
              >
                <div className="space-y-3">
                  <Label>1. ¿Cuál es tu objetivo con estos {leadsCount} leads?</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {goals.map((g) => (
                      <div 
                        key={g.id}
                        onClick={() => setGoal(g.id as GoalType)}
                        className={`p-4 rounded-xl border-2 cursor-pointer transition-all hover:bg-slate-50 ${goal === g.id ? 'border-primary bg-primary/5' : 'border-slate-100'}`}
                      >
                        <g.icon className={`w-6 h-6 mb-2 ${goal === g.id ? 'text-primary' : 'text-slate-400'}`} />
                        <div className="font-semibold text-sm">{g.label}</div>
                        <div className="text-xs text-slate-500">{g.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <Label>2. Contexto o &quot;Gancho&quot; (Opcional)</Label>
                  <Input 
                    placeholder="Ej: Ebook de Ley de Copropiedad, Auditoría Gratis..." 
                    value={hook}
                    onChange={(e) => setHook(e.target.value)}
                  />
                </div>

                <div className="space-y-3">
                  <Label>3. Tono de la comunicación</Label>
                  <div className="flex gap-2">
                    {['professional', 'friendly', 'urgent'].map((t) => (
                      <Button
                        key={t}
                        variant={tone === t ? "default" : "outline"}
                        size="sm"
                        onClick={() => setTone(t as ToneType)}
                        className="capitalize"
                      >
                        {t === 'professional' ? 'Profesional' : t === 'friendly' ? 'Cercano' : 'Urgente'}
                      </Button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div 
                key="step2"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                className="space-y-4"
              >
                <div className="bg-amber-50 p-3 rounded-lg text-amber-800 text-sm flex items-start gap-2">
                   <Zap className="w-4 h-4 mt-0.5 shrink-0" />
                   ¡El Agente ha generado una propuesta! Revisa y edita antes de enviar.
                </div>
                
                <div className="space-y-2">
                  <Label>Asunto</Label>
                  <Input value={generatedSubject} onChange={(e) => setGeneratedSubject(e.target.value)} />
                </div>
                
                <div className="space-y-2">
                  <Label>Cuerpo del Correo</Label>
                  <Textarea 
                    value={generatedBody} 
                    onChange={(e) => setGeneratedBody(e.target.value)} 
                    className="h-[200px]"
                  />
                  <p className="text-xs text-slate-400">Tips: Usa {"{{name}}"} para insertar el nombre del contacto.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <DialogFooter className="p-6 pt-2 border-t bg-slate-50">
          {step === 1 ? (
             <Button 
                onClick={generateContent} 
                disabled={isGenerating}
                className="w-full sm:w-auto"
              >
                {isGenerating ? (
                    <>
                        <Sparkles className="mr-2 h-4 w-4 animate-spin" />
                        Generando Estrategia...
                    </>
                ) : (
                    <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generar Campaña con IA
                    </>
                )}
             </Button>
          ) : (
             <div className="flex gap-2 w-full justify-end">
                <Button variant="outline" onClick={() => setStep(1)}>Atrás</Button>
                
                <Button variant="secondary" onClick={handleSaveTemplate} disabled={isSavingTemplate}>
                    {isSavingTemplate ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                    Guardar Plantilla
                </Button>

                <Button onClick={handleSend} className="bg-indigo-600 hover:bg-indigo-700">
                    <Send className="mr-2 h-4 w-4" />
                    Enviar a {leadsCount} Contactos
                </Button>
             </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
