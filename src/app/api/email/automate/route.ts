import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { ResendProvider } from '@/lib/email-provider/email-provider';
import { getTenantConfig } from '@/lib/tenant-config';
import { stich_generate_power_pitch, type LeadData } from '@/mcp/stich-tools';

export async function POST(request: NextRequest) {
  try {
    const tenantId = getTenantId();
    const config = await getTenantConfig();

    const { 
      action, 
      leadIds, 
      leadId,
      subject,
      body 
    } = await request.json();

    const resendProvider = new ResendProvider({
      apiKey: process.env.RESEND_API_KEY || '',
      fromEmail: `adriana@${process.env.EMAIL_FROM_DOMAIN || 'ediflow.omniasisten.com'}`,
      fromName: process.env.EMAIL_FROM_NAME || 'Adriana de Ediflow'
    });

    switch (action) {
      case 'send_pitch': {
        if (!leadId) {
          return NextResponse.json({ error: 'leadId requerido' }, { status: 400 });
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
        const email = leadData.metadata?.email as string;

        if (!email) {
          return NextResponse.json({ error: 'Lead sin email' }, { status: 400 });
        }

        let pitch = leadData.metadata?.generatedPitch as { subject: string; body: string; cta: string } | undefined;

        if (!pitch) {
          pitch = await stich_generate_power_pitch(leadData, config.pitch);
        }

        const personalizedBody = pitch.body.replace(/{{name}}/g, leadData.name || 'Administrador');
        const personalizedSubject = pitch.subject.replace(/{{name}}/g, leadData.name || 'Administrador');

        const result = await resendProvider.send({
          to: email,
          subject: personalizedSubject,
          body: personalizedBody,
          html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <p>${personalizedBody.replace(/\n/g, '<br>')}</p>
            <hr style="border: 1px solid #eee; margin: 20px 0;">
            <p style="color: #666; font-size: 12px;">
              ¿Tiene 20 minutos esta semana para una demo sin compromiso?<br/>
              <a href="https://calendly.com/ediflow/demo" style="color: #0070f3;">Agendar aquí</a>
            </p>
          </div>`
        });

        if (result.success) {
          await ingforge.database.from('actions').insert({
            agent_id: `${tenantId}-hunter`,
            action_type: 'CONTACT',
            sentiment: 'NEUTRAL',
            payload: {
              leadId,
              emailSent: true,
              messageId: result.messageId,
              pitchUsed: pitch
            },
            timestamp: new Date().toISOString(),
            tenant_id: tenantId
          });

          await ingforge.database.from('leads').update({
            status: 'CONTACTED',
            metadata: {
              ...leadData.metadata,
              lastEmailSent: new Date().toISOString(),
              lastEmailSubject: personalizedSubject
            }
          }).eq('id', leadId).eq('tenant_id', tenantId);
        }

        return NextResponse.json({
          success: result.success,
          messageId: result.messageId,
          error: result.error
        });
      }

      case 'send_bulk': {
        if (!leadIds || !Array.isArray(leadIds) || leadIds.length === 0) {
          return NextResponse.json({ error: 'leadIds requerido' }, { status: 400 });
        }

        const { data: leads } = await ingforge.database
          .from('leads')
          .select('*')
          .in('id', leadIds)
          .eq('tenant_id', tenantId);

        const results = [];
        const errors = [];

        for (const lead of (leads || [])) {
          const leadData = lead as LeadData;
          const email = leadData.metadata?.email as string;

          if (!email) {
            errors.push({ leadId: leadData.id, error: 'Sin email' });
            continue;
          }

          const pitch = await stich_generate_power_pitch(leadData, config.pitch);
          const personalizedBody = pitch.body.replace(/{{name}}/g, leadData.name || 'Administrador');
          const personalizedSubject = pitch.subject.replace(/{{name}}/g, leadData.name || 'Administrador');

          const result = await resendProvider.send({
            to: email,
            subject: personalizedSubject,
            body: personalizedBody,
            html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
              <p>${personalizedBody.replace(/\n/g, '<br>')}</p>
              <hr style="border: 1px solid #eee; margin: 20px 0;">
              <p style="color: #666; font-size: 12px;">
                ¿Tiene 20 minutos esta semana para una demo sin compromiso?<br/>
                <a href="https://calendly.com/ediflow/demo" style="color: #0070f3;">Agendar aquí</a>
              </p>
            </div>`
          });

          if (result.success) {
            results.push({ leadId: leadData.id, messageId: result.messageId });
          } else {
            errors.push({ leadId: leadData.id, error: result.error });
          }

          await new Promise(r => setTimeout(r, 500));
        }

        return NextResponse.json({
          sent: results.length,
          failed: errors.length,
          results,
          errors
        });
      }

      case 'custom': {
        if (!leadIds || !subject || !body) {
          return NextResponse.json({ error: 'leadIds, subject y body requeridos' }, { status: 400 });
        }

        const { data: leads } = await ingforge.database
          .from('leads')
          .select('*')
          .in('id', leadIds)
          .eq('tenant_id', tenantId);

        const results = [];

        for (const lead of (leads || [])) {
          const leadData = lead as LeadData;
          const email = leadData.metadata?.email as string;

          if (!email) continue;

          const personalizedBody = body.replace(/{{name}}/g, leadData.name || 'Administrador');
          const personalizedSubject = subject.replace(/{{name}}/g, leadData.name || 'Administrador');

          const result = await resendProvider.send({
            to: email,
            subject: personalizedSubject,
            body: personalizedBody
          });

          results.push({
            leadId: leadData.id,
            success: result.success,
            messageId: result.messageId,
            error: result.error
          });

          await new Promise(r => setTimeout(r, 500));
        }

        return NextResponse.json({
          total: results.length,
          successful: results.filter(r => r.success).length,
          failed: results.filter(r => !r.success).length,
          results
        });
      }

      default:
        return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
    }

  } catch (error) {
    console.error('[Email Automation] Error:', error);
    return NextResponse.json({ error: 'Error en automatización de email' }, { status: 500 });
  }
}
