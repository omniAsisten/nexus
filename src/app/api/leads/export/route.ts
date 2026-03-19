import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import {
  leadsToCSV,
  leadsToJSON,
  generateFilename,
  getMimeType,
  filterLeads,
  LEAD_EXPORT_COLUMNS,
  type ExportOptions
} from '@/lib/export';

export async function GET(request: NextRequest) {
  try {
    const tenantId = request.headers.get('x-tenant-id') ?? getTenantId();
    const { searchParams } = new URL(request.url);

    const format = (searchParams.get('format') || 'csv') as 'csv' | 'xlsx' | 'json';
    const minScore = searchParams.get('minScore');
    const maxScore = searchParams.get('maxScore');
    const status = searchParams.get('status');
    const source = searchParams.get('source');
    const dateFrom = searchParams.get('dateFrom');
    const dateTo = searchParams.get('dateTo');
    const all = searchParams.get('all') === 'true';

    const filters: ExportOptions['filters'] = {};

    if (minScore) filters.minScore = parseInt(minScore);
    if (maxScore) filters.maxScore = parseInt(maxScore);
    if (status) filters.status = status.split(',');
    if (source) filters.source = source.split(',');
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    let query = ingforge.database
      .from('leads')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    if (!all) {
      query = query.limit(1000);
    }

    if (filters.minScore !== undefined) {
      query = query.gte('score', filters.minScore);
    }

    if (filters.maxScore !== undefined) {
      query = query.lte('score', filters.maxScore);
    }

    if (status) {
      query = query.in('status', filters.status!);
    }

    if (source) {
      query = query.in('source', filters.source!);
    }

    const { data: leads, error } = await query;

    if (error) {
      return NextResponse.json({ error: 'Error consultando leads' }, { status: 500 });
    }

    const filteredLeads = filterLeads(leads || [], filters);

    let content: string;
    let filename: string;
    let mimeType: string;

    if (format === 'json') {
      content = leadsToJSON(filteredLeads, LEAD_EXPORT_COLUMNS);
      filename = generateFilename('nexus_leads', 'json');
      mimeType = getMimeType('json');
    } else {
      content = leadsToCSV(filteredLeads, LEAD_EXPORT_COLUMNS);
      filename = generateFilename('nexus_leads', 'csv');
      mimeType = getMimeType('csv');
    }

    return new NextResponse(content, {
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });

  } catch (error) {
    console.error('[Export] Error:', error);
    return NextResponse.json({ error: 'Error exportando leads' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const tenantId = request.headers.get('x-tenant-id') ?? getTenantId();
    const body = await request.json();

    const {
      format = 'csv',
      minScore,
      maxScore,
      status,
      source,
      dateFrom,
      dateTo,
      columns
    } = body;

    const filters: ExportOptions['filters'] = {};
    if (minScore) filters.minScore = minScore;
    if (maxScore) filters.maxScore = maxScore;
    if (status) filters.status = Array.isArray(status) ? status : [status];
    if (source) filters.source = Array.isArray(source) ? source : [source];
    if (dateFrom) filters.dateFrom = dateFrom;
    if (dateTo) filters.dateTo = dateTo;

    let query = ingforge.database
      .from('leads')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false })
      .limit(10000);

    if (filters.minScore !== undefined) query = query.gte('score', filters.minScore);
    if (filters.maxScore !== undefined) query = query.lte('score', filters.maxScore);
    if (filters.status?.length) query = query.in('status', filters.status);
    if (filters.source?.length) query = query.in('source', filters.source);

    const { data: leads, error } = await query;

    if (error) {
      return NextResponse.json({ error: 'Error consultando leads' }, { status: 500 });
    }

    const filteredLeads = filterLeads(leads || [], filters);
    const exportColumns = columns 
      ? LEAD_EXPORT_COLUMNS.filter(col => columns.includes(col.key))
      : LEAD_EXPORT_COLUMNS;

    let content: string;
    let fileFormat: 'csv' | 'json' = format === 'xlsx' ? 'csv' : (format as 'csv' | 'json');

    if (fileFormat === 'json') {
      content = leadsToJSON(filteredLeads, exportColumns);
    } else {
      content = leadsToCSV(filteredLeads, exportColumns);
    }

    const filename = generateFilename('nexus_leads_export', fileFormat);

    return NextResponse.json({
      success: true,
      filename,
      content,
      recordCount: filteredLeads.length,
      format: fileFormat,
      mimeType: getMimeType(fileFormat)
    });

  } catch (error) {
    console.error('[Export] Error:', error);
    return NextResponse.json({ error: 'Error exportando leads' }, { status: 500 });
  }
}
