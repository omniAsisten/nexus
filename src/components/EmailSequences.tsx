'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { 
  Mail, 
  Plus, 
  Play, 
  Pause, 
  Trash2, 
  Edit, 
  Users, 
  Clock,
  RefreshCw
} from 'lucide-react';

type Stage = 'lead' | 'prospect' | 'opportunity' | 'customer';
type SequenceStatus = 'draft' | 'active' | 'paused' | 'completed' | 'cancelled';

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  stage: Stage;
}

interface SequenceEmail {
  id: string;
  templateId: string;
  template?: EmailTemplate;
  order: number;
  delayDays: number;
  delayHours: number;
  subject: string;
  body: string;
}

interface EmailSequence {
  id: string;
  name: string;
  description: string;
  stage: Stage;
  emails: SequenceEmail[];
  status: SequenceStatus;
  _count?: {
    enrollments: number;
  };
}

interface Enrollment {
  id: string;
  sequenceId: string;
  leadId: string;
  leadEmail: string;
  leadName: string;
  company: string;
  currentEmailIndex: number;
  status: 'active' | 'completed' | 'paused' | 'stopped';
  enrolledAt: string;
  nextEmailAt?: string;
}

interface Analytics {
  totalEnrolled: number;
  activeEnrollments: number;
  completedEnrollments: number;
  totalEmailsSent: number;
  totalDelivered: number;
  totalOpened: number;
  totalClicked: number;
  totalReplied: number;
  openRate: number;
  clickRate: number;
  replyRate: number;
}

const stageColors: Record<Stage, string> = {
  lead: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
  prospect: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
  opportunity: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
  customer: 'bg-green-500/10 text-green-400 border-green-500/20',
};

const stageLabels: Record<Stage, string> = {
  lead: 'Lead',
  prospect: 'Prospecto',
  opportunity: 'Oportunidad',
  customer: 'Cliente',
};

export default function EmailSequences() {
  const [sequences, setSequences] = useState<EmailSequence[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedSequence, setSelectedSequence] = useState<EmailSequence | null>(null);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [activeTab, setActiveTab] = useState<'sequences' | 'enrollments' | 'templates'>('sequences');
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showTemplateDialog, setShowTemplateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);

  const [newSequence, setNewSequence] = useState({
    name: '',
    description: '',
    stage: 'lead' as Stage,
  });

  const [newTemplate, setNewTemplate] = useState({
    name: '',
    subject: '',
    body: '',
    stage: 'lead' as Stage,
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setIsLoading(true);
    try {
      const [seqRes, tempRes] = await Promise.all([
        fetch('/api/sequences?action=getSequences'),
        fetch('/api/sequences?action=getTemplates'),
      ]);
      
      const seqData = await seqRes.json();
      const tempData = await tempRes.json();
      
      if (seqData.success) setSequences(seqData.sequences);
      if (tempData.success) setTemplates(tempData.templates);
    } catch (error) {
      console.error('Error al cargar datos:', error);
    }
    setIsLoading(false);
  }

  async function createSequence() {
    try {
      const res = await fetch('/api/sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createSequence',
          ...newSequence,
        }),
      });
      
      const data = await res.json();
      if (data.success) {
        setSequences([...sequences, data.sequence]);
        setShowCreateDialog(false);
        setNewSequence({ name: '', description: '', stage: 'lead' });
      }
    } catch (error) {
      console.error('Error al crear secuencia:', error);
    }
  }

  async function deleteSequence(id: string) {
    try {
      const res = await fetch('/api/sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'deleteSequence', id }),
      });
      
      const data = await res.json();
      if (data.success) {
        setSequences(sequences.filter(s => s.id !== id));
      }
    } catch (error) {
      console.error('Error al eliminar secuencia:', error);
    }
  }

  async function toggleSequenceStatus(sequence: EmailSequence) {
    const newStatus = sequence.status === 'active' ? 'paused' : 'active';
    
    try {
      const res = await fetch('/api/sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateSequence',
          id: sequence.id,
          status: newStatus,
        }),
      });
      
      const data = await res.json();
      if (data.success) {
        setSequences(sequences.map(s => s.id === sequence.id ? data.sequence : s));
      }
    } catch (error) {
      console.error('Error al actualizar secuencia:', error);
    }
  }

  async function loadSequenceDetails(sequence: EmailSequence) {
    setSelectedSequence(sequence);
    
    try {
      const [enrollRes, analyticsRes] = await Promise.all([
        fetch(`/api/sequences?action=getEnrollments&sequenceId=${sequence.id}`),
        fetch(`/api/sequences?action=getAnalytics&sequenceId=${sequence.id}`),
      ]);
      
      const enrollData = await enrollRes.json();
      const analyticsData = await analyticsRes.json();
      
      if (enrollData.success) setEnrollments(enrollData.enrollments);
      if (analyticsData.success) setAnalytics(analyticsData.analytics);
    } catch (error) {
      console.error('Error al cargar detalles:', error);
    }
  }

  async function createTemplate() {
    try {
      const res = await fetch('/api/sequences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createTemplate',
          ...newTemplate,
        }),
      });
      
      const data = await res.json();
      if (data.success) {
        setTemplates([...templates, data.template]);
        setShowTemplateDialog(false);
        setNewTemplate({ name: '', subject: '', body: '', stage: 'lead' });
      }
    } catch (error) {
      console.error('Error al crear plantilla:', error);
    }
  }

  const getSequencesByStage = (stage: Stage) => sequences.filter(s => s.stage === stage);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-zinc-500" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Secuencias de Email</h1>
        <p className="text-muted-foreground">
          Automatiza la conversión de leads con secuencias de email personalizadas
        </p>
      </div>

      <div className="flex gap-2 mb-6">
        <Button
          variant={activeTab === 'sequences' ? 'default' : 'outline'}
          onClick={() => setActiveTab('sequences')}
        >
          <Mail className="mr-2 h-4 w-4" />
          Secuencias
        </Button>
        <Button
          variant={activeTab === 'enrollments' ? 'default' : 'outline'}
          onClick={() => setActiveTab('enrollments')}
        >
          <Users className="mr-2 h-4 w-4" />
          Inscripciones
        </Button>
        <Button
          variant={activeTab === 'templates' ? 'default' : 'outline'}
          onClick={() => setActiveTab('templates')}
        >
          <Edit className="mr-2 h-4 w-4" />
          Plantillas
        </Button>
      </div>

      {activeTab === 'sequences' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Tus Secuencias</h2>
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Nueva Secuencia
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Crear Secuencia de Email</DialogTitle>
                  <DialogDescription>
                    Configura una nueva secuencia automatizada para convertir leads
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Nombre de la Secuencia</label>
                    <Input
                      placeholder="ej., Serie de Bienvenida"
                      value={newSequence.name}
                      onChange={(e) => setNewSequence({ ...newSequence, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Descripción</label>
                    <Textarea
                      placeholder="¿Para qué es esta secuencia?"
                      value={newSequence.description}
                      onChange={(e) => setNewSequence({ ...newSequence, description: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">Etapa</label>
                    <Select
                      value={newSequence.stage}
                      onValueChange={(value: Stage) => setNewSequence({ ...newSequence, stage: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="lead">Lead</SelectItem>
                        <SelectItem value="prospect">Prospecto</SelectItem>
                        <SelectItem value="opportunity">Oportunidad</SelectItem>
                        <SelectItem value="customer">Cliente</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button onClick={createSequence} className="w-full">
                    Crear Secuencia
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {(['lead', 'prospect', 'opportunity', 'customer'] as Stage[]).map((stage) => (
            <div key={stage}>
              <h3 className="text-lg font-medium mb-3 flex items-center gap-2">
                <Badge className={stageColors[stage]}>
                  {stageLabels[stage]}
                </Badge>
                <span className="text-zinc-400 text-sm">
                  {getSequencesByStage(stage).length} secuencias
                </span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {getSequencesByStage(stage).map((sequence) => (
                  <Card 
                    key={sequence.id} 
                    className="cursor-pointer hover:border-zinc-500 transition-colors"
                    onClick={() => loadSequenceDetails(sequence)}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg">{sequence.name}</CardTitle>
                          <CardDescription className="mt-1">
                            {sequence.description || 'Sin descripción'}
                          </CardDescription>
                        </div>
                        <Badge variant={sequence.status === 'active' ? 'default' : 'secondary'}>
                          {sequence.status === 'active' ? 'Activa' : sequence.status === 'paused' ? 'Pausada' : 'Borrador'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="flex justify-between items-center">
                        <div className="flex items-center gap-4 text-sm text-zinc-400">
                          <span className="flex items-center gap-1">
                            <Mail className="h-4 w-4" />
                            {sequence.emails?.length || 0} emails
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            {sequence._count?.enrollments || 0} inscritos
                          </span>
                        </div>
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSequenceStatus(sequence);
                            }}
                          >
                            {sequence.status === 'active' ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteSequence(sequence.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ))}

          {sequences.length === 0 && (
            <div className="text-center py-12 text-zinc-500">
              <Mail className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No hay secuencias aún. ¡Crea tu primera una!</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'enrollments' && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Inscripciones Activas</h2>
          
          {analytics && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold">{analytics.totalEnrolled}</div>
                  <div className="text-sm text-zinc-400">Total Inscritos</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold text-green-400">{analytics.openRate.toFixed(1)}%</div>
                  <div className="text-sm text-zinc-400">Tasa de Apertura</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold text-blue-400">{analytics.clickRate.toFixed(1)}%</div>
                  <div className="text-sm text-zinc-400">Tasa de Clics</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <div className="text-2xl font-bold text-yellow-400">{analytics.replyRate.toFixed(1)}%</div>
                  <div className="text-sm text-zinc-400">Tasa de Respuesta</div>
                </CardContent>
              </Card>
            </div>
          )}

          <div className="space-y-2">
            {enrollments.map((enrollment) => (
              <Card key={enrollment.id}>
                <CardContent className="pt-6">
                  <div className="flex justify-between items-center">
                    <div>
                      <div className="font-medium">{enrollment.leadName}</div>
                      <div className="text-sm text-zinc-400">{enrollment.company} • {enrollment.leadEmail}</div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm font-medium">
                          Email {enrollment.currentEmailIndex + 1}
                        </div>
                        {enrollment.nextEmailAt && (
                          <div className="text-xs text-zinc-400 flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            Siguiente: {new Date(enrollment.nextEmailAt).toLocaleDateString()}
                          </div>
                        )}
                      </div>
                      <Badge variant={enrollment.status === 'active' ? 'default' : 'secondary'}>
                        {enrollment.status === 'active' ? 'Activo' : enrollment.status === 'completed' ? 'Completado' : 'Pausado'}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {enrollments.length === 0 && (
            <div className="text-center py-12 text-zinc-500">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
              <p>No hay inscripciones activas</p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'templates' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-xl font-semibold">Plantillas de Email</h2>
            <Button onClick={() => setShowTemplateDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nueva Plantilla
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((template) => (
              <Card key={template.id}>
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div>
                      <CardTitle className="text-lg">{template.name}</CardTitle>
                      <Badge className={`mt-2 ${stageColors[template.stage as Stage]}`}>
                        {stageLabels[template.stage as Stage]}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditingTemplate(template);
                        setNewTemplate({
                          name: template.name,
                          subject: template.subject,
                          body: template.body,
                          stage: template.stage,
                        });
                        setShowTemplateDialog(true);
                      }}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="text-sm font-medium">Asunto:</div>
                    <div className="text-sm text-zinc-400">{template.subject}</div>
                    <div className="text-sm font-medium mt-4">Vista previa:</div>
                    <div className="text-sm text-zinc-500 line-clamp-3">{template.body}</div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Dialog open={showTemplateDialog} onOpenChange={setShowTemplateDialog}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editingTemplate ? 'Editar Plantilla' : 'Crear Plantilla'}</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Nombre de la Plantilla</label>
                  <Input
                    placeholder="ej., Email de Bienvenida"
                    value={newTemplate.name}
                    onChange={(e) => setNewTemplate({ ...newTemplate, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Etapa</label>
                  <Select
                    value={newTemplate.stage}
                    onValueChange={(value: Stage) => setNewTemplate({ ...newTemplate, stage: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="lead">Lead</SelectItem>
                      <SelectItem value="prospect">Prospecto</SelectItem>
                      <SelectItem value="opportunity">Oportunidad</SelectItem>
                      <SelectItem value="customer">Cliente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Línea de Asunto</label>
                  <Input
                    placeholder="ej., Pregunta rápida sobre {{company_name}}"
                    value={newTemplate.subject}
                    onChange={(e) => setNewTemplate({ ...newTemplate, subject: e.target.value })}
                  />
                  <p className="text-xs text-zinc-500 mt-1">
                    Usa {"{{variable}}"} para personalización
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Cuerpo del Email</label>
                  <Textarea
                    className="min-h-[200px]"
                    placeholder="Escribe el contenido de tu email aquí..."
                    value={newTemplate.body}
                    onChange={(e) => setNewTemplate({ ...newTemplate, body: e.target.value })}
                  />
                </div>
                <Button onClick={createTemplate} className="w-full">
                  {editingTemplate ? 'Actualizar Plantilla' : 'Crear Plantilla'}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      )}
    </div>
  );
}