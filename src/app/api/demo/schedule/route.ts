import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { meetingScheduler } from '@/lib/calendar/meeting-scheduler';
import { GoogleCalendarProvider } from '@/lib/calendar/calendar-provider';
import { ResendProvider } from '@/lib/email-provider/email-provider';
import type { LeadData } from '@/mcp/stich-tools';

export async function POST(request: NextRequest) {
  try {
    const tenantId = getTenantId();
    const { action, ...data } = await request.json();

    switch (action) {
      case 'schedule_demo': {
        const { leadId, startTime, duration = 30, title } = data;

        if (!leadId || !startTime) {
          return NextResponse.json({ error: 'leadId y startTime requeridos' }, { status: 400 });
        }

        const { data: lead, error: leadError } = await ingforge.database
          .from('leads')
          .select('*')
          .eq('id', leadId)
          .eq('tenant_id', tenantId)
          .single();

        if (leadError || !lead) {
          return NextResponse.json({ error: 'Lead no encontrado' }, { status: 404 });
        }

        const leadData = lead as LeadData;
        const attendeeEmail = leadData.metadata?.email as string;
        const attendeeName = leadData.name || 'Lead';

        if (!attendeeEmail) {
          return NextResponse.json({ error: 'Lead sin email' }, { status: 400 });
        }

        const { data: calendars } = await ingforge.database
          .from('calendars')
          .select('*')
          .eq('tenant_id', tenantId)
          .eq('is_primary', true)
          .single();

        const hostEmail = process.env.EMAIL_FROM_DOMAIN 
          ? `adriana@${process.env.EMAIL_FROM_DOMAIN}` 
          : 'adriana@ediflow.omniasisten.com';

        const bookingPage = meetingScheduler.createBookingPage({
          name: 'Demo Ediflow',
          slug: 'demo-ediflow',
          duration,
          timezone: 'America/Santiago',
          meetingLink: 'https://meet.google.com/new',
          bufferTime: 15,
          notifications: []
        });

        const meeting = await meetingScheduler.scheduleMeeting({
          bookingPageId: bookingPage.id,
          title: title || `Demo Ediflow con ${attendeeName}`,
          description: `Demo del sistema Ediflow para ${leadData.company || '潜在客户'}`,
          startTime: new Date(startTime),
          attendeeEmail,
          attendeeName,
          attendeeNotes: `Lead ID: ${leadId}, Score: ${leadData.score}`,
          hostEmail,
          hostName: 'Adriana de Ediflow'
        });

        const resendProvider = new ResendProvider({
          apiKey: process.env.RESEND_API_KEY || '',
          fromEmail: hostEmail,
          fromName: 'Adriana de Ediflow'
        });

        const meetingDate = new Date(startTime);
        const dateStr = meetingDate.toLocaleDateString('es-CL', {
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
        const timeStr = meetingDate.toLocaleTimeString('es-CL', {
          hour: '2-digit',
          minute: '2-digit'
        });

        await resendProvider.send({
          to: attendeeEmail,
          subject: `Confirmación: Demo Ediflow el ${dateStr} a las ${timeStr}`,
          body: `Hola ${attendeeName},

¡Gracias por agendar una demo con Ediflow!

Tu demo está confirmada:
📅 Fecha: ${dateStr}
⏰ Hora: ${timeStr} (Santiago de Chile)
💻 Enlace: ${meeting.meetingLink || 'Te enviaremos el enlace pronto'}

Durante la demo mostraremos:
- Cómo Ediflow resuelve los requisitos de la Ley 21.442
- Cómo digitalizar la administración de tu condominio
- Casos de éxito de administradoras en tu zona

¿Necesitas confirmar o reagendar? Responde a este email o contáctanos directamente.

¡Nos vemos pronto!

Adriana
Equipo Ediflow`,
          html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2>¡Demo confirmada! 🎉</h2>
            <p>Hola <strong>${attendeeName}</strong>,</p>
            <p>¡Gracias por agendar una demo con Ediflow!</p>
            <div style="background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <p style="margin: 5px 0;"><strong>📅 Fecha:</strong> ${dateStr}</p>
              <p style="margin: 5px 0;"><strong>⏰ Hora:</strong> ${timeStr} (Santiago de Chile)</p>
              <p style="margin: 5px 0;"><strong>💻 Enlace:</strong> <a href="${meeting.meetingLink || '#'}">Unirse a la llamada</a></p>
            </div>
            <h3>Durante la demo veremos:</h3>
            <ul>
              <li>Cómo Ediflow resuelve los requisitos de la Ley 21.442</li>
              <li>Cómo digitalizar la administración de tu condominio</li>
              <li>Casos de éxito de administradoras en tu zona</li>
            </ul>
            <p>¿Necesitas confirmar o reagendar? Responde a este email.</p>
            <p>¡Nos vemos pronto!</p>
            <p><strong>Adriana</strong><br/>Equipo Ediflow</p>
          </div>`
        });

        await ingforge.database.from('actions').insert({
          agent_id: `${tenantId}-farmer`,
          action_type: 'CONTACT',
          sentiment: 'INTERESTED',
          payload: {
            leadId,
            meetingScheduled: true,
            meetingId: meeting.id,
            meetingTime: startTime
          },
          timestamp: new Date().toISOString(),
          tenant_id: tenantId
        });

        await ingforge.database.from('leads').update({
          status: 'CONTACTED',
          metadata: {
            ...leadData.metadata,
            demoScheduled: true,
            demoDate: startTime,
            meetingId: meeting.id
          }
        }).eq('id', leadId).eq('tenant_id', tenantId);

        return NextResponse.json({
          success: true,
          meeting: {
            id: meeting.id,
            startTime: meeting.startTime,
            endTime: meeting.endTime,
            meetingLink: meeting.meetingLink,
            status: meeting.status
          },
          emailSent: true
        });
      }

      case 'cancel_demo': {
        const { meetingId, reason } = data;

        if (!meetingId) {
          return NextResponse.json({ error: 'meetingId requerido' }, { status: 400 });
        }

        const meeting = await meetingScheduler.cancelMeeting(meetingId, reason);

        if (!meeting) {
          return NextResponse.json({ error: 'Reunión no encontrada' }, { status: 404 });
        }

        const resendProvider = new ResendProvider({
          apiKey: process.env.RESEND_API_KEY || '',
          fromEmail: 'adriana@ediflow.omniasisten.com',
          fromName: 'Adriana de Ediflow'
        });

        await resendProvider.send({
          to: meeting.attendeeEmail,
          subject: 'Demo Ediflow - Necesitamos reagendar',
          body: `Hola ${meeting.attendeeName},

Lamento informarte que necesitamos reagendar nuestra demo.

Razón: ${reason || 'Cambio en mi agenda'}

¿Podemos encontrar otro horario? Estoy disponible en:
https://calendly.com/ediflow/demo

¡Disculpa las molestias!

Adriana
Equipo Ediflow`
        });

        return NextResponse.json({ success: true, meeting });
      }

      case 'get_available_slots': {
        const { date, duration = 30 } = data;

        if (!date) {
          return NextResponse.json({ error: 'date requerido' }, { status: 400 });
        }

        const bookingPage = meetingScheduler.getAllBookingPages()[0];

        if (!bookingPage) {
          return NextResponse.json({ slots: [] });
        }

        const slots = await meetingScheduler.getAvailableSlots(
          bookingPage.id,
          new Date(date)
        );

        return NextResponse.json({
          slots: slots.filter(s => s.available).map(s => ({
            start: s.start.toISOString(),
            end: s.end.toISOString()
          }))
        });
      }

      default:
        return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
    }

  } catch (error) {
    console.error('[Demo Scheduler] Error:', error);
    return NextResponse.json({ error: 'Error agendando demo' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const leadId = searchParams.get('leadId');

    if (!leadId) {
      return NextResponse.json({ error: 'leadId requerido' }, { status: 400 });
    }

    const tenantId = getTenantId();

    const { data: actions } = await ingforge.database
      .from('actions')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('payload->>leadId', leadId)
      .eq('action_type', 'CONTACT')
      .order('timestamp', { ascending: false });

    const meetings = actions?.filter(a => a.payload?.meetingScheduled) || [];

    return NextResponse.json({
      meetings: meetings.map(m => ({
        id: m.payload?.meetingId,
        date: m.payload?.meetingTime,
        scheduledAt: m.timestamp
      }))
    });

  } catch (error) {
    console.error('[Demo Scheduler] GET Error:', error);
    return NextResponse.json({ error: 'Error consultando demos' }, { status: 500 });
  }
}
