import type { LeadData } from '@/mcp/stich-tools';

export interface ExportOptions {
  format: 'csv' | 'xlsx';
  includeColumns: string[];
  filters?: {
    status?: string[];
    minScore?: number;
    maxScore?: number;
    source?: string[];
    dateFrom?: string;
    dateTo?: string;
  };
}

export interface ExportColumn {
  key: keyof LeadData | string;
  header: string;
  formatter?: (value: unknown, row: Record<string, unknown>) => string;
}

export const LEAD_EXPORT_COLUMNS: ExportColumn[] = [
  { key: 'id', header: 'ID' },
  { key: 'name', header: 'Nombre' },
  { key: 'company', header: 'Empresa' },
  { key: 'title', header: 'Cargo' },
  { key: 'email', header: 'Email', formatter: (_, row) => (row.metadata as Record<string, unknown>)?.email as string || '' },
  { key: 'phone', header: 'Teléfono', formatter: (_, row) => (row.metadata as Record<string, unknown>)?.phone as string || '' },
  { key: 'source', header: 'Fuente' },
  { key: 'score', header: 'Score' },
  { key: 'status', header: 'Estado' },
  { key: 'commune', header: 'Comuna', formatter: (_, row) => (row.metadata as Record<string, unknown>)?.commune as string || '' },
  { key: 'buildingCount', header: 'N° Edificios', formatter: (_, row) => String((row.metadata as Record<string, unknown>)?.buildingCount || '') },
  { key: 'created_at', header: 'Fecha Creación', formatter: (v) => v ? new Date(v as string).toLocaleDateString('es-CL') : '' },
  { key: 'lastEmailSent', header: 'Último Email', formatter: (_, row) => (row.metadata as Record<string, unknown>)?.lastEmailSent ? new Date((row.metadata as Record<string, unknown>).lastEmailSent as string).toLocaleDateString('es-CL') : 'N/A' },
];

export function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function leadsToCSV(
  leads: Record<string, unknown>[],
  columns: ExportColumn[]
): string {
  const headers = columns.map(col => escapeCSV(col.header));
  const rows = leads.map(lead => 
    columns.map(col => {
      let value: unknown;
      if (col.key.includes('.')) {
        const keys = col.key.split('.');
        value = keys.reduce((obj: unknown, key: string) => {
          if (obj && typeof obj === 'object' && key in obj) {
            return (obj as Record<string, unknown>)[key];
          }
          return undefined;
        }, lead);
      } else {
        value = lead[col.key as keyof typeof lead];
      }
      const formatted = col.formatter ? col.formatter(value, lead) : String(value ?? '');
      return escapeCSV(formatted);
    }).join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

export function leadsToJSON(
  leads: Record<string, unknown>[],
  columns: ExportColumn[]
): string {
  const exportData = leads.map(lead => {
    const obj: Record<string, unknown> = {};
    columns.forEach(col => {
      let value: unknown;
      if (col.key.includes('.')) {
        const keys = col.key.split('.');
        value = keys.reduce((obj: unknown, key: string) => {
          if (obj && typeof obj === 'object' && key in obj) {
            return (obj as Record<string, unknown>)[key];
          }
          return undefined;
        }, lead);
      } else {
        value = lead[col.key as keyof typeof lead];
      }
      obj[col.header] = col.formatter ? col.formatter(value, lead) : value;
    });
    return obj;
  });

  return JSON.stringify(exportData, null, 2);
}

export function generateFilename(prefix: string, format: 'csv' | 'xlsx' | 'json'): string {
  const date = new Date().toISOString().split('T')[0];
  return `${prefix}_${date}.${format}`;
}

export function getMimeType(format: 'csv' | 'xlsx' | 'json'): string {
  switch (format) {
    case 'csv':
      return 'text/csv;charset=utf-8;';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'json':
      return 'application/json';
    default:
      return 'text/plain';
  }
}

export function filterLeads(
  leads: Record<string, unknown>[],
  filters?: ExportOptions['filters']
): Record<string, unknown>[] {
  if (!filters) return leads;

  return leads.filter(lead => {
    if (filters.status?.length && !filters.status.includes(lead.status as string)) {
      return false;
    }

    if (filters.minScore !== undefined && (lead.score as number) < filters.minScore) {
      return false;
    }

    if (filters.maxScore !== undefined && (lead.score as number) > filters.maxScore) {
      return false;
    }

    if (filters.source?.length && !filters.source.includes(lead.source as string)) {
      return false;
    }

    if (filters.dateFrom) {
      const leadDate = new Date(lead.created_at as string);
      if (leadDate < new Date(filters.dateFrom)) {
        return false;
      }
    }

    if (filters.dateTo) {
      const leadDate = new Date(lead.created_at as string);
      if (leadDate > new Date(filters.dateTo)) {
        return false;
      }
    }

    return true;
  });
}

export const STATUS_LABELS: Record<string, string> = {
  NEW: 'Nuevo',
  QUALIFIED: 'Calificado',
  CONTACTED: 'Contactado',
  CONVERTED: 'Convertido',
  REJECTED: 'Rechazado',
};

export const SOURCE_LABELS: Record<string, string> = {
  Minvu: 'MINVU',
  LinkedIn: 'LinkedIn',
  Web: 'Web',
  Referido: 'Referido',
  Email: 'Email',
  Manual: 'Manual',
};
