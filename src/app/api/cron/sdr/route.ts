import { NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';

export async function POST() {
  const tenantId = getTenantId();
  console.log(`[SDR Agent] Buscando leads nuevos para calificar...`);

  try {
    // 1. Buscar leads con estado 'Nuevo'
    const { data: leads, error: searchError } = await ingforge
      .database.from('leads')
      .select('*')
      .eq('status', 'Nuevo')
      .eq('tenant_id', tenantId)
      .limit(1); // Procesar uno a la vez para la demo

    if (searchError) throw searchError;

    if (!leads || leads.length === 0) {
      return NextResponse.json({ success: true, message: 'No hay leads nuevos por procesar.' });
    }

    const leadToProcess = leads[0];
    console.log(`[SDR Agent] Procesando lead: ${leadToProcess.name}`);

    // 2. Simular análisis de IA (SDR Logic)
    // Regla simple: Si el score es alto (>80), Calificar. Si no, Contactar para nutrir.
    const newStatus = leadToProcess.score > 80 ? 'Calificado' : 'Contactado';
    const actionType = leadToProcess.score > 80 ? 'LEAD_QUALIFIED' : 'LEAD_CONTACTED';

    // 3. Actualizar Lead
    const { error: updateError } = await ingforge
      .database.from('leads')
      .update({ status: newStatus })
      .eq('id', leadToProcess.id);

    if (updateError) throw updateError;

    // 4. Registrar Acción
    await ingforge.database.from('actions').insert({
      action_type: actionType,
      payload: { 
        lead_id: leadToProcess.id, 
        old_status: 'Nuevo',
        new_status: newStatus,
        reason: 'Automated SDR Analysis'
      }
      // tenant_id omitted if not in schema, assuming generic actions table or updated schema
    });

    console.log(`[SDR Agent] Lead ${leadToProcess.name} actualizado a ${newStatus}`);

    return NextResponse.json({ 
      success: true, 
      processed: {
        id: leadToProcess.id,
        name: leadToProcess.name,
        old_status: 'Nuevo',
        new_status: newStatus
      }
    });

  } catch (err: any) {
    console.error('[SDR Agent] Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
