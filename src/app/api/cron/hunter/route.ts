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
      score: 75,
      status: 'Nuevo',
      tenant_id: tenantId
    },
    {
      name: 'Lucas Mendez',
      company: 'StartUp Chile',
      title: 'CEO',
      source: 'Email',
      score: 88,
      status: 'Nuevo',
      tenant_id: tenantId
    },
    {
      name: 'Ana García',
      company: 'Banco Futuro',
      title: 'Jefa de Innovación',
      source: 'LinkedIn',
      score: 91,
      status: 'Nuevo',
      tenant_id: tenantId
    }
  ];

  // Seleccionar uno al azar para no llenar la BD de golpe en cada demo
  const randomLead = potentialLeads[Math.floor(Math.random() * potentialLeads.length)];
  
  // Modificar el nombre para que parezca único si se ejecuta varias veces
  randomLead.name = `${randomLead.name} (${Math.floor(Math.random() * 1000)})`;

  try {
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
      agent_id: null, // Podríamos buscar el ID del agente Hunter si existiera
      action_type: 'LEAD_FOUND',
      payload: { lead_id: data[0].id, source: 'Hunter Cron' },
      tenant_id: tenantId // Assumed column based on PRD, though schema didn't explicitly have it for actions, good practice
    });

    console.log('[Hunter Agent] Nuevo lead capturado:', data[0].name);
    return NextResponse.json({ success: true, lead: data[0] });

  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
