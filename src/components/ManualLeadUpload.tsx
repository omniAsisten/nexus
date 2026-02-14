import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Upload, FileUp, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';


interface CSVLead {
  name?: string;
  email?: string;
  phone?: string;
  company?: string;
  region?: string;
  linkedin_url?: string;
}

export function ManualLeadUpload({ onUploadComplete }: { onUploadComplete?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ success: number; failed: number } | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError('');
      setResult(null);
    }
  };

  const processCSV = async () => {
    if (!file) return;

    setIsUploading(true);
    setProgress(10);
    setError('');

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const text = event.target?.result as string;
        const lines = text.split('\n').filter(line => line.trim() !== '');
        
        if (lines.length < 2) {
          throw new Error('El archivo parece estar vacío o no tiene encabezados.');
        }

        const headers = lines[0].toLowerCase().split(',').map(h => h.trim().replace(/"/g, ''));
        const leads = [];

        // Simple CSV parsing (naïve split, good for basic files)
        // Ideally should support quoted fields with commas, but starting simple
        for (let i = 1; i < lines.length; i++) {
           const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
           if (values.length < headers.length) continue;

           const lead: CSVLead = {};
           
           // Heuristic mapping
           headers.forEach((h, index) => {
             if (h.includes('mail')) lead.email = values[index];
             else if (h.includes('name') || h.includes('nombre')) lead.name = values[index];
             else if (h.includes('company') || h.includes('empresa')) lead.company = values[index];
             else if (h.includes('phone') || h.includes('tlf') || h.includes('tel')) lead.phone = values[index];
             else if (h.includes('region') || h.includes('ciudad') || h.includes('location')) lead.region = values[index];
             else if (h.includes('linkedin')) lead.linkedin_url = values[index];
           });

           if (lead.email) {
             leads.push({
               ...lead,
               source: 'manual-upload',
               status: 'new'
             });
           }
        }
        
        if (leads.length === 0) {
           throw new Error('No se encontraron leads válidos con email en el archivo.');
        }

        setProgress(50);

        // Send to API
        const response = await fetch('/api/leads/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ leads }),
        });

        const data = await response.json();
        if (data.success) {
           setResult({ success: data.count, failed: lines.length - 1 - data.count });
           setProgress(100);
           if (onUploadComplete) onUploadComplete();
        } else {
           throw new Error(data.message || 'Error al guardar en base de datos');
        }

      } catch (err) {
        setError(err instanceof Error ? err.message : 'Error al procesar el archivo');
      } finally {
        setIsUploading(false);
      }
    };

    reader.readAsText(file);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
            <Upload className="w-4 h-4" /> Importar CSV
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Importar Leads Masivamente</DialogTitle>
        </DialogHeader>
        
        <div className="grid gap-4 py-4">
           <div className="bg-slate-50 p-4 rounded-lg border border-dashed border-slate-300 text-center">
              <input 
                ref={fileInputRef}
                type="file" 
                accept=".csv" 
                onChange={handleFileChange}
                className="hidden" 
                id="csv-upload"
              />
              <Label htmlFor="csv-upload" className="cursor-pointer flex flex-col items-center gap-2">
                 <FileUp className="w-8 h-8 text-slate-400" />
                 <span className="text-sm font-medium text-slate-600">
                    {file ? file.name : "Seleccionar archivo CSV"}
                 </span>
                 <span className="text-xs text-slate-400">
                    Formato: Nombre, Email, Teléfono, Empresa, Región...
                 </span>
              </Label>
           </div>

           {isUploading && (
               <div className="space-y-1">
                 <div className="flex justify-between text-xs">
                    <span>Procesando...</span>
                    <span>{progress}%</span>
                 </div>
                 <Progress value={progress} className="h-2" />
               </div>
           )}

           {error && (
               <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 p-2 rounded">
                 <AlertCircle className="w-4 h-4" /> {error}
               </div>
           )}

           {result && (
               <div className="flex items-center gap-2 text-sm text-green-600 bg-green-50 p-2 rounded">
                 <CheckCircle className="w-4 h-4" /> 
                 <span>Proceso finalizado: <b>{result.success}</b> importados.</span>
               </div>
           )}
        </div>

        <DialogFooter>
           <Button variant="outline" onClick={() => setIsOpen(false)}>Cancelar</Button>
           <Button onClick={processCSV} disabled={!file || isUploading}>
              {isUploading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Subir y Procesar
           </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
