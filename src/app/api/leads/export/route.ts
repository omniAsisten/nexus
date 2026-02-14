import { NextRequest, NextResponse } from 'next/server';
import { InMemoryLeadStorage } from '@/lib/storage/lead-storage';

const storage = new InMemoryLeadStorage();

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const format = searchParams.get('format') as 'csv' | 'json' || 'csv';

    if (!['csv', 'json'].includes(format)) {
      return NextResponse.json(
        { error: 'Format must be csv or json' },
        { status: 400 }
      );
    }

    const exportData = await storage.exportLeads(format);

    const filename = `job-leads-${new Date().toISOString().split('T')[0]}.${format}`;
    
    return new NextResponse(exportData, {
      headers: {
        'Content-Type': format === 'csv' 
          ? 'text/csv' 
          : 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });

  } catch (error) {
    console.error('Export error:', error);
    return NextResponse.json(
      { 
        error: 'Failed to export leads',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}