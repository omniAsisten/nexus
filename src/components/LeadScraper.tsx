'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Link from 'next/link';
import { Search, Download, Loader2, Mail, User, Building, MapPin, Phone, Globe, Star, Link as LinkIcon, Play, AlertCircle, ArrowLeft, Database } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { CampaignStrategyModal } from './CampaignStrategyModal';
import { ManualLeadUpload } from './ManualLeadUpload';

interface MapsLead {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string | null;
  website: string | null;
  rating: number | null;
  reviews: number | null;
  location: string;
  description: string | null;
  ownerName: string | null;
  scrapedAt: string;
}

interface JobLead {
  id: string;
  title: string;
  company: string;
  location: string;
  postedDate: string;
  jobUrl: string;
  recruiterName?: string;
  recruiterTitle?: string;
  contactEmail?: string;
  scrapedAt: string;
}

interface GenericLead {
  name: string;
  email: string | null;
  phone: string | null;
  region: string | null;
  url: string;
  status: 'pending' | 'success' | 'failed';
}

export default function LeadScraper() {
  const [searchQuery, setSearchQuery] = useState('');
  const [location, setLocation] = useState('');
  const [maxResults, setMaxResults] = useState(20);
  const [isScraping, setIsScraping] = useState(false);
  const [leads, setLeads] = useState<(MapsLead | JobLead)[]>([]);
  
  // Universal Scraper State
  const [crawlerUrl, setCrawlerUrl] = useState('');
  const [analyzedLinks, setAnalyzedLinks] = useState<string[]>([]);
  const [genericLeads, setGenericLeads] = useState<GenericLead[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [progress, setProgress] = useState(0);

  const [error, setError] = useState('');
  const [source, setSource] = useState<'maps' | 'jobs' | 'universal'>('maps');


  // Campaign State
  const [isCampaignOpen, setIsCampaignOpen] = useState(false);
  // Email subject/body handled by modal now

  const handleScrape = async () => {
    if (source === 'universal') return; // Handled separately

    if (!searchQuery.trim()) {
      setError('Por favor ingresa un término de búsqueda');
      return;
    }

    setIsScraping(true);
    setError('');

    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ searchQuery, location, maxResults, source }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Error al buscar');
      setLeads(data.leads);
      if (data.source === 'demo') {
        setError('⚠️ Mostrando datos de demostración.');
        setTimeout(() => setError(''), 5000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error');
    } finally {
      setIsScraping(false);
    }
  };

  const handleAnalyze = async () => {
    if (!crawlerUrl.trim()) {
        setError('Ingresa una URL para analizar.');
        return;
    }
    setIsAnalyzing(true);
    setError('');
    setAnalyzedLinks([]);
    setGenericLeads([]);
    setProgress(0);

    try {
        const response = await fetch('/api/scraper/analyze', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url: crawlerUrl })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Error al analizar');
        
        // Basic filtering to avoid obviously bad links (like #, mailto, etc which backend might have missed)
        // or prioritize links that look like profiles. 
        // For now, take top 50 to avoid overwhelming
        const links = data.links.slice(0, 50); 
        setAnalyzedLinks(links);

        if (links.length === 0) {
            setError('No se encontraron enlaces en esta página.');
        }

    } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al analizar la página');
    } finally {
        setIsAnalyzing(false);
    }
  };

  const handleExtract = async () => {
      if (analyzedLinks.length === 0) return;
      
      setIsExtracting(true);
      setGenericLeads([]);
      setProgress(0);
      
      const total = analyzedLinks.length;
      let completed = 0;
      const results: GenericLead[] = [];

      // Process in sequence to avoid rate limiting
      for (const link of analyzedLinks) {
          try {
              const response = await fetch('/api/scraper/extract', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ url: link })
              });
              
              if (response.ok) {
                  const data = await response.json();
                  if (data.email || data.phone) { // Only add if relevant data found
                       results.push({ ...data, status: 'success' });
                  } else {
                       // Log failed/empty extraction for debugging potentially?
                       // results.push({ ...data, status: 'failed' }); 
                       // Check if we want to show failed ones. Let's start with successful ones.
                  }
              }
          } catch (e) {
              console.error(`Failed to extract ${link}`, e);
          }
          
          completed++;
          setProgress(Math.round((completed / total) * 100));
          // Update generic leads state periodically so user sees progress
          setGenericLeads([...results]);
      }

      setIsExtracting(false);
      if (results.length === 0) {
          setError('No se pudo extraer información relevante de los enlaces encontrados.');
      }
  };


  const [isSaving, setIsSaving] = useState(false);

  const handleSaveToCRM = async () => {
    const targetLeads = source === 'universal' ? genericLeads : leads;
    if (targetLeads.length === 0) return;

    setIsSaving(true);
    try {
      // Normalize leads for the API
      const normalizedLeads = targetLeads.map(l => {
        if ('email' in l) { // GenericLead
           return {
             name: l.name,
             email: l.email,
             region: l.region,
             source: 'scraper-universal',
             status: 'new',
             customFields: { url: l.url }
           };
        } else { // MapsLead or JobLead
           const email = 'contactEmail' in l ? l.contactEmail : null;
           return {
             name: 'title' in l ? (l as JobLead).recruiterName || (l as JobLead).title : l.name,
             email: email,
             company: 'company' in l ? (l as JobLead).company : null,
             phone: 'phone' in l ? (l as MapsLead).phone : null,
             region: l.location || location,
             source: source === 'maps' ? 'scraper-maps' : 'scraper-jobs',
             status: 'new'
           };
        }
      });

      const response = await fetch('/api/leads/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leads: normalizedLeads }),
      });

      const data = await response.json();
      if (data.success) {
        alert(`¡${data.count} leads guardados en el CRM exitosamente!`);
      } else {
        alert('Error al guardar leads: ' + (data.message || 'Error desconocido'));
      }
    } catch (error) {
      console.error('Save to CRM failed', error);
      alert('Error de conexión con el CRM.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExport = async (format: 'csv' | 'json') => {
    const dataToExport = source === 'universal' ? genericLeads : leads;
    if (dataToExport.length === 0) return;

    try {
        let content = '';
        let mimeType = '';
        let ext = '';

        if (format === 'json') {
            content = JSON.stringify(dataToExport, null, 2);
            mimeType = 'application/json';
            ext = 'json';
        } else {
             // CSV Generation
             if (source === 'universal') {
                  const headers = ['Name', 'Email', 'Phone', 'Region', 'URL'];
                  const rows = (dataToExport as GenericLead[]).map(l => 
                      `"${l.name}","${l.email || ''}","${l.phone || ''}","${l.region || ''}","${l.url}"`
                  );
                  content = [headers.join(','), ...rows].join('\n');
             } else {
                  // Existing maps/job export logic approximation
                  const headers = ['Name', 'Company/Category', 'Phone', 'Email', 'Location'];
                  const rows = (dataToExport as (MapsLead | JobLead)[]).map(l => {
                       const isMap = 'category' in l;
                       return `"${isMap ? l.name : l.title}","${isMap ? l.category : l.company}","${isMap ? l.phone || '' : ''}","${!isMap ? l.contactEmail || '' : ''}","${l.location}"`;
                  });
                   content = [headers.join(','), ...rows].join('\n');
             }
             mimeType = 'text/csv';
             ext = 'csv';
        }

      const blob = new Blob([content], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = url;
      a.download = `leads-${new Date().toISOString().split('T')[0]}.${ext}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al exportar');
    }
  };


  const handleSendCampaign = async (subject: string, body: string) => {
      if (!subject.trim() || !body.trim()) {
          setError('Por favor completa el asunto y el cuerpo del correo.');
          return;
      }
      
      // Determine recipients based on source
      const targetList = source === 'universal' ? genericLeads : leads;
      const recipients = targetList
        .map(l => {
            if ('email' in l && l.email) return { email: l.email, name: l.name }; // GenericLead
            if ('contactEmail' in l && l.contactEmail) return { email: l.contactEmail, name: 'recruiterName' in l ? l.recruiterName || l.title : l.title }; // JobLead
            return null;
        })
        .filter((r): r is { email: string; name: string } => r !== null);
      if (recipients.length === 0) {
          setError('No hay leads con email válido para enviar.');
          return;
      }

      try {
          const response = await fetch('/api/campaign/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                  recipients,
                  subject: subject,
                  body: body
              })
          });

          const data = await response.json();
          if (!response.ok) throw new Error(data.error || 'Error al enviar campaña');
          
          // Optional: Update status of leads in local state to show "Sent" badge?
          
      } catch (err) {
          setError(err instanceof Error ? err.message : 'Error al enviar la campaña');
      }
  };

  const isMapsLead = (lead: MapsLead | JobLead): lead is MapsLead => {
    return 'category' in lead && 'phone' in lead;
  };

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="mb-8">
        <Link href="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4 transition-colors">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Volver al Inicio
        </Link>
        <h1 className="text-3xl font-bold mb-2">Buscador y Extractor de Leads</h1>
        <p className="text-muted-foreground">
          Encuentra negocios o extrae datos de registros públicos
        </p>
      </div>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Configuración</CardTitle>
          <CardDescription>
            Selecciona el método de búsqueda
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={source} onValueChange={(v) => setSource(v as 'maps' | 'jobs' | 'universal')} className="mb-4">
            <TabsList className="w-full">
              <TabsTrigger value="maps" className="flex-1 flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                Google Maps
              </TabsTrigger>
              <TabsTrigger value="jobs" className="flex-1 flex items-center gap-2">
                <Building className="h-4 w-4" />
                Empleos
              </TabsTrigger>
              <TabsTrigger value="universal" className="flex-1 flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Explorador Universal
              </TabsTrigger>
            </TabsList>
          </Tabs>

          {source === 'universal' ? (
              <div className="space-y-4">
                  <div>
                      <label className="block text-sm font-medium mb-2">URL de Lista / Directorio</label>
                      <div className="flex gap-2">
                        <Input 
                            placeholder="https://ejemplo.cl/lista-de-profesionales" 
                            value={crawlerUrl} 
                            onChange={(e) => setCrawlerUrl(e.target.value)}
                            disabled={isAnalyzing || isExtracting}
                        />
                        <Button onClick={handleAnalyze} disabled={isAnalyzing || isExtracting || !crawlerUrl.trim()}>
                            {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                            <span className="ml-2">Analizar</span>
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">Ingresa la URL donde aparece el listado de personas o empresas.</p>
                  </div>

                  {analyzedLinks.length > 0 && (
                      <div className="p-4 bg-secondary/20 rounded-lg border">
                          <div className="flex justify-between items-center mb-4">
                              <div className="flex items-center gap-2">
                                  <LinkIcon className="h-4 w-4 text-primary" />
                                  <span className="font-medium">{analyzedLinks.length} Enlaces Encontrados</span>
                              </div>
                              <Button onClick={handleExtract} disabled={isExtracting} size="sm" className="bg-green-600 hover:bg-green-700 text-white">
                                  {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                                  <span className="ml-2">Extraer Datos ({analyzedLinks.length})</span>
                              </Button>
                          </div>
                          
                          {isExtracting && (
                              <div className="space-y-2">
                                  <div className="flex justify-between text-xs text-muted-foreground">
                                      <span>Progreso de extracción...</span>
                                      <span>{progress}%</span>
                                  </div>
                                  <Progress value={progress} className="h-2" />
                              </div>
                          )}
                      </div>
                  )}
              </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div>
                <label className="block text-sm font-medium mb-2">
                    {source === 'maps' ? 'Tipo de Negocio' : 'Palabras Clave'}
                </label>
                <Input
                    placeholder={source === 'maps' ? "ej., Administrador, Contador" : "ej., Ingeniero de Software"}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    disabled={isScraping}
                />
                </div>
                <div>
                <label className="block text-sm font-medium mb-2">
                    Ubicación
                </label>
                <Input
                    placeholder="ej., Viña del Mar, Chile"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    disabled={isScraping}
                />
                </div>
                <div>
                <label className="block text-sm font-medium mb-2">
                    Máximo de Resultados
                </label>
                <Input
                    type="number"
                    min="1"
                    max="50"
                    value={maxResults}
                    onChange={(e) => setMaxResults(parseInt(e.target.value) || 20)}
                    disabled={isScraping}
                />
                </div>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md text-red-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          )}

          {source !== 'universal' && (
              <div className="flex gap-2 mt-4">
                <Button
                onClick={handleScrape}
                disabled={isScraping || !searchQuery.trim()}
                className="min-w-[150px]"
                >
                {isScraping ? (
                    <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Buscando...
                    </>
                ) : (
                    <>
                    <Search className="mr-2 h-4 w-4" />
                    Iniciar Búsqueda
                    </>
                )}
                </Button>
            </div>
          )}
           
           {/* Export Buttons Shared */}


            {(leads.length > 0 || genericLeads.length > 0) && (
              <div className="flex gap-2 mt-4 flex-wrap">
                <ManualLeadUpload />
                <Button onClick={handleSaveToCRM} disabled={isSaving} className="bg-emerald-600 hover:bg-emerald-700 text-white">
                    {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Database className="mr-2 h-4 w-4" />}
                    Guardar en CRM
                </Button>
                <Button variant="outline" onClick={() => handleExport('csv')}>
                  <Download className="mr-2 h-4 w-4" />
                  Exportar CSV
                </Button>
                <Button variant="outline" onClick={() => handleExport('json')}>
                  <Download className="mr-2 h-4 w-4" />
                  Exportar JSON
                </Button>
              </div>
            )}

        </CardContent>
      </Card>

      {/* Results Tables */}
      
      {source === 'universal' && genericLeads.length > 0 && (
          <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle>Resultados Extraídos ({genericLeads.length})</CardTitle>
                  <Button onClick={() => setIsCampaignOpen(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white">
                      <Mail className="mr-2 h-4 w-4" />
                      Crear Campaña
                  </Button>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nombre</TableHead>
                                <TableHead>Email</TableHead>
                                <TableHead>Teléfono</TableHead>
                                <TableHead>Región</TableHead>
                                <TableHead>Link</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {genericLeads.map((lead, idx) => (
                                <TableRow key={idx}>
                                    <TableCell className="font-medium">{lead.name}</TableCell>
                                    <TableCell>{lead.email || '-'}</TableCell>
                                    <TableCell>{lead.phone || '-'}</TableCell>
                                    <TableCell><Badge variant="outline">{lead.region || 'Desconocida'}</Badge></TableCell>
                                    <TableCell>
                                        <a href={lead.url} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">
                                            Ver
                                        </a>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
              </CardContent>
          </Card>
      )}

      <CampaignStrategyModal
        isOpen={isCampaignOpen}
        onClose={() => setIsCampaignOpen(false)}
        leadsCount={source === 'universal' ? genericLeads.length : leads.length}
        onSend={handleSendCampaign}
      />

      {source !== 'universal' && leads.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex justify-between items-center">
              <div>
                <CardTitle>Resultados ({leads.length})</CardTitle>
                <CardDescription>
                  {source === 'maps' ? 'Negocios encontrados' : 'Empleos encontrados'}
                </CardDescription>
              </div>
              <Badge variant="secondary">
                {leads.length} resultados
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {source === 'maps' ? (
                      <>
                        <TableHead>Negocio</TableHead>
                        <TableHead>Categoría</TableHead>
                        <TableHead>Dirección</TableHead>
                        <TableHead>Contacto</TableHead>
                        <TableHead>Rating</TableHead>
                      </>
                    ) : (
                      <>
                        <TableHead>Puesto</TableHead>
                        <TableHead>Empresa</TableHead>
                        <TableHead>Ubicación</TableHead>
                        <TableHead>Publicado</TableHead>
                        <TableHead>Contacto</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {leads.map((lead) => (
                    isMapsLead(lead) ? (
                      <TableRow key={lead.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <Building className="h-4 w-4" />
                            {lead.name}
                          </div>
                          {lead.description && (
                            <div className="text-xs text-muted-foreground mt-1 line-clamp-1">
                              {lead.description}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{lead.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm">
                            <MapPin className="h-3 w-3" />
                            {lead.address}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            {lead.phone && (
                              <div className="flex items-center gap-1 text-sm text-green-600">
                                <Phone className="h-3 w-3" />
                                {lead.phone}
                              </div>
                            )}
                            {lead.website && (
                              <div className="flex items-center gap-1 text-sm text-blue-600">
                                <Globe className="h-3 w-3" />
                                <a href={lead.website} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                  Ver sitio
                                </a>
                              </div>
                            )}
                            {lead.ownerName && (
                              <div className="flex items-center gap-1 text-sm">
                                <User className="h-3 w-3" />
                                {lead.ownerName}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {lead.rating && (
                            <div className="flex items-center gap-1">
                              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                              <span>{lead.rating}</span>
                              {lead.reviews && (
                                <span className="text-muted-foreground text-xs">({lead.reviews})</span>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ) : (
                      <TableRow key={lead.id}>
                        <TableCell className="font-medium">{lead.title}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Building className="h-4 w-4" />
                            {lead.company}
                          </div>
                        </TableCell>
                        <TableCell>{lead.location}</TableCell>
                        <TableCell>{lead.postedDate}</TableCell>
                        <TableCell>
                          <div className="space-y-1 text-sm">
                            {lead.contactEmail && (
                              <div className="flex items-center gap-1 text-green-600">
                                <Mail className="h-3 w-3" />
                                {lead.contactEmail}
                              </div>
                            )}
                            {lead.recruiterName && (
                              <div className="flex items-center gap-1 text-blue-600">
                                <User className="h-3 w-3" />
                                {lead.recruiterName}
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}