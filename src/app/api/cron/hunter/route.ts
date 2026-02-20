import { NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';

export async function POST() {
  const tenantId = getTenantId();
  console.log(`[Hunter Agent] Iniciando ciclo de búsqueda para tenant: ${tenantId}`);

  // Simulación de nuevos leads encontrados por el "Cazador"
  const potentialLeads = [
    {
      name: 'Sofia Rodriguez',
      company: 'Innovate Latam',
      title: 'Gerente de Operaciones',
      source: 'LinkedIn',
      email: 'sofia.rodriguez@innovatelatam.com',
      score: 75,
      status: 'Nuevo',
      tenant_id: tenantId
    },
    {
      name: 'Lucas Mendez',
      company: 'StartUp Chile',
      title: 'CEO',
      source: 'Email',
      email: 'lucas.mendez@startupchile.org',
      score: 88,
      status: 'Nuevo',
      tenant_id: tenantId
    },
    {
      name: 'Ana García',
      company: 'Banco Futuro',
      title: 'Jefa de Innovación',
      source: 'LinkedIn',
      email: 'ana.garcia@bancofuturo.cl',
      score: 91,
      status: 'Nuevo',
      tenant_id: tenantId
    },
    {
       name: 'Carlos Ruiz',
       company: 'Logística Express',
       title: 'Director Comercial',
       source: 'Web',
       email: 'carlos.ruiz@logisticaexpress.cl',
       score: 82,
       status: 'Nuevo',
       tenant_id: tenantId
    }
  ];

  // Seleccionar uno al azar
  const randomLead = potentialLeads[Math.floor(Math.random() * potentialLeads.length)];
  
  // Agregar timestamp para asegurar unicidad en emails de prueba si es necesario, 
  // pero para deduplicación real queremos probar que NO inserte si ya existe.
  // En este caso, usaremos el email base para probar la deduplicación.

  try {
    // 1. Verificar si ya existe
    const { data: existing } = await ingforge
        .database.from('leads')
        .select('id')
        .eq('email', randomLead.email)
        .eq('tenant_id', tenantId)
        .single();

    if (existing) {
        console.log(`[Hunter Agent] Lead duplicado encontrado (${randomLead.email}). Saltando...`);
        return NextResponse.json({ success: true, message: 'Duplicate lead skipped', email: randomLead.email });
    }

    // 2. Insertar si no existe
    const { data, error } = await ingforge
      .database.from('leads')
      .insert([randomLead])
      .select();

    if (error) {
      console.error('[Hunter Agent] Error insertando lead:', error);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    // Registrar la acción
    await ingforge.database.from('actions').insert({
      action_type: 'LEAD_FOUND',
      payload: { lead_id: data[0].id, source: 'Hunter Cron', details: `Found via ${randomLead.source}` },
      tenant_id: tenantId 
    });

    console.log('[Hunter Agent] Nuevo lead capturado:', data[0].name);
    return NextResponse.json({ success: true, lead: data[0] });

  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
