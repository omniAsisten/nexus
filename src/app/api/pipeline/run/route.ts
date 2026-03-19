import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { runHunterCycle } from '@/agents/hunter';
import { runFarmerCycle } from '@/agents/farmer';
import { getTenantConfig } from '@/lib/tenant-config';
import { ResendProvider } from '@/lib/email-provider/email-provider';
import { stich_generate_power_pitch } from '@/mcp/stich-tools';
import type { LeadData } from '@/mcp/stich-tools';

interface PipelineResult {
  success: boolean;
  hunter?: { processed: number; hotLeads: number };
  farmer?: { processed: number; interested: number };
  emails?: { sent: number; failed: number };
  errors: string[];
}

export async function POST(request: NextRequest) {
  try {
    const tenantId = getTenantId();
    const { 
      action,
      leadIds,
      minScore = 70,
      maxEmails = 20 
    } = await request.json();

    const result: PipelineResult = {
      success: true,
      errors: []
    };

    switch (action) {
      case 'run_hunter': {
        console.log('[Pipeline] Ejecutando Hunter...');
        
        await runHunterCycle(`${tenantId}-hunter`);

        const hotLeads = await ingforge.database
          .from('leads')
          .select('id, name, score, status, metadata', { count: 'exact' })
          .eq('tenant_id', tenantId)
          .gte('score', 70)
          .order('score', { ascending: false });

        result.hunter = {
          processed: hotLeads.count || 0,
          hotLeads: hotLeads.data?.filter(l => l.score >= 80).length || 0
        };

        break;
      }

      case 'run_farmer': {
        console.log('[Pipeline] Ejecutando Farmer...');

        const farmerResult = await runFarmerCycle(`${tenantId}-farmer`);

        result.farmer = {
          processed: farmerResult.processed,
          interested: farmerResult.actions.filter(a => a.sentiment === 'INTERESTED').length
        };

        break;
      }

      case 'email_hot_leads': {
        console.log('[Pipeline] Enviando emails a leads calientes...');

        const config = await getTenantConfig();
        
        const resendProvider = new ResendProvider({
          apiKey: process.env.RESEND_API_KEY || '',
          fromEmail: `adriana@${process.env.EMAIL_FROM_DOMAIN || 'ediflow.omniasisten.com'}`,
          fromName: process.env.EMAIL_FROM_NAME || 'Adriana de Ediflow'
        });

        let query = ingforge.database
          .from('leads')
          .select('*')
          .eq('tenant_id', tenantId)
          .gte('score', minScore)
          .eq('status', 'NEW');

        if (leadIds && leadIds.length > 0) {
          query = query.in('id', leadIds);
        }

        const { data: leads } = await query
          .order('score', { ascending: false })
          .limit(maxEmails);

        const emailsSent: string[] = [];
        const emailsFailed: string[] = [];

        for (const lead of (leads || [])) {
          const leadData = lead as LeadData;
          const email = leadData.metadata?.email as string;

          if (!email) {
            result.errors.push(`Lead ${leadData.id}: Sin email`);
            continue;
          }

          const pitch = await stich_generate_power_pitch(leadData, config.pitch);
          
          const personalizedBody = pitch.body
            .replace(/{{name}}/g, leadData.name || 'Administrador')
            .replace(/{{company}}/g, leadData.company || 'su edificio');

          const personalizedSubject = pitch.subject
            .replace(/{{name}}/g, leadData.name || 'Administrador');

          const emailResult = await resendProvider.send({
            to: email,
            subject: personalizedSubject,
            body: personalizedBody,
            html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #1a1a1a;">Estimado/a ${leadData.name || 'Administrador/a'},</h2>
              <div style="line-height: 1.6; color: #333;">
                ${personalizedBody.split('\n\n').map(p => `<p>${p}</p>`).join('')}
              </div>
              <div style="margin-top: 30px; padding: 20px; background: #f5f5f5; border-radius: 8px;">
                <p style="margin: 0;"><strong>¿Tiene 20 minutos esta semana?</strong></p>
                <p style="margin: 10px 0 0 0;">
                  <a href="https://calendly.com/ediflow/demo" style="background: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
                    Agendar demo gratuita
                  </a>
                </p>
              </div>
              <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
              <p style="color: #666; font-size: 12px;">
                Este email fue enviado por Ediflow. Si no desea recibir más comunicaciones, responda indicando su solicitud.
              </p>
            </div>`,
            customArgs: {
              leadId: leadData.id,
              score: String(leadData.score)
            }
          });

          if (emailResult.success) {
            emailsSent.push(leadData.id);

            await ingforge.database.from('actions').insert({
              agent_id: `${tenantId}-hunter`,
              action_type: 'CONTACT',
              sentiment: 'NEUTRAL',
              payload: {
                leadId: leadData.id,
                emailSent: true,
                messageId: emailResult.messageId,
                pitchSubject: personalizedSubject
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
            }).eq('id', leadData.id).eq('tenant_id', tenantId);
          } else {
            emailsFailed.push(leadData.id);
            result.errors.push(`Email fallido para ${leadData.id}: ${emailResult.error}`);
          }

          await new Promise(r => setTimeout(r, 300));
        }

        result.emails = {
          sent: emailsSent.length,
          failed: emailsFailed.length
        };

        break;
      }

      case 'full_cycle': {
        console.log('[Pipeline] Ejecutando ciclo completo...');

        await runHunterCycle(`${tenantId}-hunter`);
        console.log('[Pipeline] ✅ Hunter completado');

        const hotLeads = await ingforge.database
          .from('leads')
          .select('id, name, score, metadata', { count: 'exact' })
          .eq('tenant_id', tenantId)
          .gte('score', minScore)
          .eq('status', 'NEW')
          .limit(maxEmails);

        result.hunter = {
          processed: hotLeads.count || 0,
          hotLeads: hotLeads.data?.length || 0
        };

        if (hotLeads.data && hotLeads.data.length > 0) {
          const leadIds = hotLeads.data.map(l => l.id);
          
          const config = await getTenantConfig();
          
          const resendProvider = new ResendProvider({
            apiKey: process.env.RESEND_API_KEY || '',
            fromEmail: `adriana@${process.env.EMAIL_FROM_DOMAIN || 'ediflow.omniasisten.com'}`,
            fromName: process.env.EMAIL_FROM_NAME || 'Adriana de Ediflow'
          });

          const emailsSent: string[] = [];

          for (const lead of hotLeads.data) {
            const leadData = lead as unknown as LeadData;
            const email = leadData.metadata?.email as string;

            if (!email) continue;

            const pitch = await stich_generate_power_pitch(leadData, config.pitch);
            
            const personalizedBody = pitch.body
              .replace(/{{name}}/g, leadData.name || 'Administrador');

            const personalizedSubject = pitch.subject
              .replace(/{{name}}/g, leadData.name || 'Administrador');

            const emailResult = await resendProvider.send({
              to: email,
              subject: personalizedSubject,
              body: personalizedBody,
              html: `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2>Estimado/a ${leadData.name || 'Administrador/a'},</h2>
                <div style="line-height: 1.6;">
                  ${personalizedBody.split('\n\n').map(p => `<p>${p}</p>`).join('')}
                </div>
                <div style="margin-top: 30px;">
                  <a href="https://calendly.com/ediflow/demo" style="background: #0070f3; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                    Agendar demo gratuita
                  </a>
                </div>
              </div>`,
              customArgs: { leadId: leadData.id, score: String(leadData.score) }
            });

            if (emailResult.success) {
              emailsSent.push(leadData.id);

              await ingforge.database.from('leads').update({
                status: 'CONTACTED'
              }).eq('id', leadData.id).eq('tenant_id', tenantId);
            }

            await new Promise(r => setTimeout(r, 300));
          }

          result.emails = {
            sent: emailsSent.length,
            failed: (hotLeads.data.length || 0) - emailsSent.length
          };
        }

        console.log('[Pipeline] ✅ Ciclo completo terminado');

        break;
      }

      default:
        return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
    }

    return NextResponse.json(result);

  } catch (error) {
    console.error('[Pipeline] Error:', error);
    return NextResponse.json({
      success: false,
      error: String(error)
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const tenantId = getTenantId();

    const [
      leadsStats,
      actions24h,
      emailsStats,
      meetingsStats
    ] = await Promise.all([
      ingforge.database
        .from('leads')
        .select('status, score', { count: 'exact' })
        .eq('tenant_id', tenantId),
      ingforge.database
        .from('actions')
        .select('action_type', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .gte('timestamp', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
      ingforge.database
        .from('leads')
        .select('id', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .eq('status', 'CONTACTED')
        .gte('updated_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()),
      ingforge.database
        .from('leads')
        .select('id', { count: 'exact' })
        .eq('tenant_id', tenantId)
        .not('metadata->>demoScheduled', 'is', null)
    ]);

    const leads = leadsStats.data || [];
    const hotLeads = leads.filter(l => l.score >= 80).length;
    const qualifiedLeads = leads.filter(l => l.status === 'QUALIFIED' || l.status === 'CONTACTED').length;

    return NextResponse.json({
      leads: {
        total: leadsStats.count || 0,
        hot: hotLeads,
        qualified: qualifiedLeads,
        avgScore: leads.length ? Math.round(leads.reduce((sum, l) => sum + l.score, 0) / leads.length) : 0
      },
      activity: {
        actions24h: actions24h.count || 0,
        emailsSent7d: emailsStats.count || 0,
        demosScheduled: meetingsStats.count || 0
      }
    });

  } catch (error) {
    console.error('[Pipeline] GET Error:', error);
    return NextResponse.json({ error: 'Error consultando métricas' }, { status: 500 });
  }
}
