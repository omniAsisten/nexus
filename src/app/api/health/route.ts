import { NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';

export async function GET() {
  try {
    const tenantId = getTenantId();
    
    // Test base de datos: Intento básico de conteo u obtención límite para comprobar conexión y RLS
    const { data, error } = await ingforge.database
      .from('leads')
      .select('id')
      .eq('tenant_id', tenantId)
      .limit(1);

    if (error) {
      return NextResponse.json({ 
        status: 'error', 
        message: 'Database connection failed or RLS blocked access.', 
        error: error.message,
        tenantId
      }, { status: 500 });
    }

    return NextResponse.json({
      status: 'ok',
      message: 'Successfully connected to INGFORGE database.',
      data_accessible: Array.isArray(data),
      tenantId
    });

  } catch (err: any) {
    return NextResponse.json({ 
      status: 'error', 
      message: 'Unexpected server error during check.',
      error: err.message
    }, { status: 500 });
  }
}
