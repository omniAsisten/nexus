import { NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { sequenceEngine } from '@/lib/email-sequence/automation-engine';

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

    // 4. Auto-enroll en secuencia si es Calificado
    let enrollmentInfo = null;
    if (newStatus === 'Calificado') {
        console.log('[SDR Agent] Lead Calificado. Intentando auto-inscripción en secuencia...');
        
        // Buscar secuencia por defecto
        let defaultSequence = sequenceEngine.getAllSequences().find(s => s.name === 'Secuencia de Bienvenida');
        
        // Si no existe, crearla (Fail-safe para demo)
        if (!defaultSequence) {
            console.log('[SDR Agent] No existe secuencia de bienvenida. Creando una...');
            defaultSequence = sequenceEngine.createSequence({
                name: 'Secuencia de Bienvenida',
                description: 'Secuencia automática creada por el Agente SDR',
                stage: 'lead',
                status: 'active',
                emails: [
                    {
                        id: 'email_1',
                        templateId: 'temp_welcome',
                        order: 0,
                        delayDays: 0,
                        delayHours: 0,
                        subject: 'Bienvenido a Nexus - {{company_name}}',
                        body: 'Hola {{first_name}},\n\nVi que estás interesado en nuestras soluciones para {{company_name}}. Me gustaría agendar una breve llamada.\n\nSaludos,\nNexus AI'
                    },
                    {
                        id: 'email_2',
                        templateId: 'temp_followup',
                        order: 1,
                        delayDays: 2,
                        delayHours: 0,
                        subject: '¿Pudiste ver mi correo anterior?',
                        body: 'Hola {{first_name}},\n\nSolo quería asegurarme de que recibiste mi correo.\n\nSaludos.'
                    }
                ],
                trigger: { type: 'manual' },
                settings: {
                    sendTime: 'immediately',
                    timezone: 'America/Santiago',
                    maxEmailsPerDay: 50,
                    skipWeekends: true,
                    replyDetection: true,
                    unsubscribeHandling: 'unsubscribe'
                }
            });
        }

        // Inscribir
        if (defaultSequence) {
             const enrollment = sequenceEngine.enrollLead(defaultSequence.id, {
                leadId: leadToProcess.id,
                leadEmail: leadToProcess.email || `lead_${leadToProcess.id}@example.com`, // Fallback email
                leadName: leadToProcess.name,
                company: leadToProcess.company,
                jobTitle: leadToProcess.title,
                source: leadToProcess.source,
                stage: 'lead',
                customFields: {}
            });
            
            if (enrollment) {
                console.log(`[SDR Agent] Lead inscrito en secuencia: ${defaultSequence.name}`);
                enrollmentInfo = { sequence: defaultSequence.name, enrollmentId: enrollment.id };
            } else {
                console.warn('[SDR Agent] No se pudo inscribir el lead (¿quizás ya está inscrito?)');
            }
        }
    }

    // 5. Registrar Acción
    await ingforge.database.from('actions').insert({
      action_type: actionType,
      payload: { 
        lead_id: leadToProcess.id, 
        old_status: 'Nuevo',
        new_status: newStatus,
        reason: 'Automated SDR Analysis',
        auto_enrollment: enrollmentInfo
      },
      tenant_id: tenantId
    });

    console.log(`[SDR Agent] Lead ${leadToProcess.name} actualizado a ${newStatus}`);

    return NextResponse.json({ 
      success: true, 
      processed: {
        id: leadToProcess.id,
        name: leadToProcess.name,
        old_status: 'Nuevo',
        new_status: newStatus,
        enrollment: enrollmentInfo
      }
    });

  } catch (err: any) {
    console.error('[SDR Agent] Error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
