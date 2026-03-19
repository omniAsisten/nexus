'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import {
  Download,
  FileSpreadsheet,
  FileJson,
  Filter,
  Loader2,
  CheckCircle,
  XCircle,
  Users,
  Calendar
} from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'NEW', label: 'Nuevo' },
  { value: 'QUALIFIED', label: 'Calificado' },
  { value: 'CONTACTED', label: 'Contactado' },
  { value: 'CONVERTED', label: 'Convertido' },
  { value: 'REJECTED', label: 'Rechazado' },
];

const SOURCE_OPTIONS = [
  { value: 'Minvu', label: 'MINVU' },
  { value: 'LinkedIn', label: 'LinkedIn' },
  { value: 'Web', label: 'Web' },
  { value: 'Referido', label: 'Referido' },
  { value: 'Email', label: 'Email' },
  { value: 'Manual', label: 'Manual' },
];

const DEFAULT_COLUMNS = [
  'id', 'name', 'company', 'title', 'email', 'phone',
  'source', 'score', 'status', 'commune', 'buildingCount',
  'created_at', 'lastEmailSent'
];

export default function ExportPage() {
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [minScore, setMinScore] = useState<number>(0);
  const [maxScore, setMaxScore] = useState<number>(100);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [includeAll, setIncludeAll] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{
    success: boolean;
    message: string;
    recordCount?: number;
  } | null>(null);

  const toggleStatus = (status: string) => {
    setSelectedStatuses(prev =>
      prev.includes(status)
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  const toggleSource = (source: string) => {
    setSelectedSources(prev =>
      prev.includes(source)
        ? prev.filter(s => s !== source)
        : [...prev, source]
    );
  };

  const handleExport = async () => {
    setIsExporting(true);
    setExportResult(null);

    try {
      const params = new URLSearchParams();
      params.append('format', format);

      if (selectedStatuses.length > 0) {
        params.append('status', selectedStatuses.join(','));
      }

      if (selectedSources.length > 0) {
        params.append('source', selectedSources.join(','));
      }

      if (minScore > 0) {
        params.append('minScore', String(minScore));
      }

      if (maxScore < 100) {
        params.append('maxScore', String(maxScore));
      }

      if (dateFrom) {
        params.append('dateFrom', dateFrom);
      }

      if (dateTo) {
        params.append('dateTo', dateTo);
      }

      if (includeAll) {
        params.append('all', 'true');
      }

      const response = await fetch(`/api/leads/export?${params.toString()}`);

      if (!response.ok) {
        throw new Error('Error al exportar');
      }

      const blob = await response.blob();
      const contentDisposition = response.headers.get('Content-Disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch ? filenameMatch[1] : `nexus_leads.${format}`;

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      const content = await blob.text();
      const lineCount = content.split('\n').length - 2;

      setExportResult({
        success: true,
        message: `Exportación completada exitosamente`,
        recordCount: lineCount > 0 ? lineCount : 0
      });

    } catch (error) {
      setExportResult({
        success: false,
        message: error instanceof Error ? error.message : 'Error desconocido'
      });
    } finally {
      setIsExporting(false);
    }
  };

  const clearFilters = () => {
    setSelectedStatuses([]);
    setSelectedSources([]);
    setMinScore(0);
    setMaxScore(100);
    setDateFrom('');
    setDateTo('');
    setIncludeAll(false);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Download className="h-8 w-8 text-green-400" />
              Exportar Leads
            </h1>
            <p className="text-zinc-400 mt-1">
              Descarga tus leads en CSV o JSON para análisis externo
            </p>
          </div>
        </div>

        <div className="grid gap-6">
          {/* Format Selection */}
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader>
              <CardTitle className="text-lg">Formato de Exportación</CardTitle>
              <CardDescription>Selecciona el formato para tu archivo</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <Button
                  variant={format === 'csv' ? 'default' : 'outline'}
                  onClick={() => setFormat('csv')}
                  className={`flex-1 ${format === 'csv' ? 'bg-green-600 hover:bg-green-500' : 'border-white/10'}`}
                >
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  CSV (Excel)
                </Button>
                <Button
                  variant={format === 'json' ? 'default' : 'outline'}
                  onClick={() => setFormat('json')}
                  className={`flex-1 ${format === 'json' ? 'bg-blue-600 hover:bg-blue-500' : 'border-white/10'}`}
                >
                  <FileJson className="h-4 w-4 mr-2" />
                  JSON
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Filters */}
          <Card className="bg-zinc-900/50 border-white/10">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Filter className="h-5 w-5" />
                    Filtros
                  </CardTitle>
                  <CardDescription>Filtra los leads a exportar</CardDescription>
                </div>
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Limpiar
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Score Range */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Score Mínimo</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={minScore}
                    onChange={(e) => setMinScore(parseInt(e.target.value) || 0)}
                    className="bg-black/30 border-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Score Máximo</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={maxScore}
                    onChange={(e) => setMaxScore(parseInt(e.target.value) || 100)}
                    className="bg-black/30 border-white/10"
                  />
                </div>
              </div>

              {/* Date Range */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Desde</Label>
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="bg-black/30 border-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Hasta</Label>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="bg-black/30 border-white/10"
                  />
                </div>
              </div>

              {/* Status Filter */}
              <div className="space-y-2">
                <Label>Estado</Label>
                <div className="flex flex-wrap gap-2">
                  {STATUS_OPTIONS.map((option) => (
                    <Badge
                      key={option.value}
                      variant={selectedStatuses.includes(option.value) ? 'default' : 'outline'}
                      className={`cursor-pointer ${
                        selectedStatuses.includes(option.value)
                          ? 'bg-purple-600 hover:bg-purple-500'
                          : 'border-white/20 hover:bg-white/10'
                      }`}
                      onClick={() => toggleStatus(option.value)}
                    >
                      {option.label}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Source Filter */}
              <div className="space-y-2">
                <Label>Fuente</Label>
                <div className="flex flex-wrap gap-2">
                  {SOURCE_OPTIONS.map((option) => (
                    <Badge
                      key={option.value}
                      variant={selectedSources.includes(option.value) ? 'default' : 'outline'}
                      className={`cursor-pointer ${
                        selectedSources.includes(option.value)
                          ? 'bg-blue-600 hover:bg-blue-500'
                          : 'border-white/20 hover:bg-white/10'
                      }`}
                      onClick={() => toggleSource(option.value)}
                    >
                      {option.label}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Include All */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="includeAll"
                  checked={includeAll}
                  onCheckedChange={(checked) => setIncludeAll(checked as boolean)}
                />
                <Label htmlFor="includeAll" className="cursor-pointer">
                  Incluir todos los leads (sin límite de 1000)
                </Label>
              </div>
            </CardContent>
          </Card>

          {/* Export Button */}
          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <Button
                onClick={handleExport}
                disabled={isExporting}
                className="w-full h-14 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 text-lg"
              >
                {isExporting ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Exportando...
                  </>
                ) : (
                  <>
                    <Download className="h-5 w-5 mr-2" />
                    Descargar {format.toUpperCase()}
                  </>
                )}
              </Button>

              {isExporting && (
                <Progress value={undefined} className="mt-4 animate-pulse" />
              )}

              {exportResult && (
                <div className={`mt-4 p-4 rounded-lg flex items-center gap-3 ${
                  exportResult.success
                    ? 'bg-green-500/10 border border-green-500/20'
                    : 'bg-red-500/10 border border-red-500/20'
                }`}>
                  {exportResult.success ? (
                    <CheckCircle className="h-5 w-5 text-green-400" />
                  ) : (
                    <XCircle className="h-5 w-5 text-red-400" />
                  )}
                  <div>
                    <p className={exportResult.success ? 'text-green-400' : 'text-red-400'}>
                      {exportResult.message}
                    </p>
                    {exportResult.recordCount !== undefined && (
                      <p className="text-sm text-zinc-400 mt-1">
                        {exportResult.recordCount} leads exportados
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Info Card */}
          <Card className="bg-zinc-900/50 border-white/10">
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="p-3 bg-blue-500/20 rounded-xl">
                  <FileSpreadsheet className="h-6 w-6 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-medium mb-1">Columnas Incluidas</h3>
                  <p className="text-sm text-zinc-400">
                    ID, Nombre, Empresa, Cargo, Email, Teléfono, Fuente, Score, Estado, Comuna, 
                    N° Edificios, Fecha Creación, Último Email
                  </p>
                  <p className="text-xs text-zinc-500 mt-2">
                    El archivo CSV es compatible con Excel, Google Sheets y cualquier otra aplicación de hojas de cálculo.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
