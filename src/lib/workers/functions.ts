import { inngest } from './client';
import { runHunterCycle } from '@/agents/hunter';
import { runFarmerCycle } from '@/agents/farmer';
import { ingforge } from '@/lib/ingforge';
import { getTenantConfig } from '@/lib/tenant-config';
import { ResendProvider } from '@/lib/email-provider/email-provider';
import { stich_generate_power_pitch } from '@/mcp/stich-tools';
import type { LeadData } from '@/mcp/stich-tools';

export const hunterCycle = inngest.createFunction(
  { id: 'nexus/hunter-cycle', name: 'Hunter Cycle', triggers: [{ event: 'internal/hunter.run' }] },
  async () => {
    const tenantId = process.env.DEFAULT_TENANT_ID || 'demo-tenant-001';
    
    console.log(`[Inngest] 🚀 Hunter Cycle started at ${new Date().toISOString()}`);
    
    await runHunterCycle(`${tenantId}-hunter`);
    
    const { data } = await ingforge.database
      .from('leads')
      .select('id, name, score', { count: 'exact' })
      .eq('tenant_id', tenantId)
      .gte('score', 80);
    
    console.log(`[Inngest] ✅ Hunter Cycle completed. ${data?.length || 0} hot leads found`);
    
    return { success: true, hotLeadsCount: data?.length || 0 };
  }
);

export const farmerCycle = inngest.createFunction(
  { id: 'nexus/farmer-cycle', name: 'Farmer Cycle', triggers: [{ event: 'internal/farmer.run' }] },
  async () => {
    const tenantId = process.env.DEFAULT_TENANT_ID || 'demo-tenant-001';
    
    console.log(`[Inngest] 🚀 Farmer Cycle started at ${new Date().toISOString()}`);
    
    const result = await runFarmerCycle(`${tenantId}-farmer`);
    
    console.log(`[Inngest] ✅ Farmer Cycle completed. ${result.processed} leads processed`);
    
    return { success: true, ...result };
  }
);

export const emailHotLeads = inngest.createFunction(
  { id: 'nexus/email-sequence', name: 'Email Hot Leads', triggers: [{ event: 'internal/email.run' }] },
  async () => {
    const tenantId = process.env.DEFAULT_TENANT_ID || 'demo-tenant-001';
    const config = await getTenantConfig();
    
    const { data: hotLeads } = await ingforge.database
      .from('leads')
      .select('*')
      .eq('tenant_id', tenantId)
      .gte('score', 80)
      .eq('status', 'QUALIFIED')
      .is('metadata->>lastEmailSent', null)
      .limit(20);
    
    const resendProvider = new ResendProvider({
      apiKey: process.env.RESEND_API_KEY || '',
      fromEmail: `adriana@${process.env.EMAIL_FROM_DOMAIN || 'ediflow.omniasisten.com'}`,
      fromName: process.env.EMAIL_FROM_NAME || 'Adriana de Ediflow'
    });
    
    let emailsSent = 0;
    
    for (const lead of (hotLeads || [])) {
      const leadData = lead as LeadData;
      const email = leadData.metadata?.email as string;
      
      if (!email) continue;
      
      const pitch = await stich_generate_power_pitch(leadData, config.pitch);
      const personalizedBody = pitch.body.replace(/{{name}}/g, leadData.name || 'Administrador');
      const personalizedSubject = pitch.subject.replace(/{{name}}/g, leadData.name || 'Administrador');
      
      const result = await resendProvider.send({
        to: email,
        subject: personalizedSubject,
        body: personalizedBody,
        html: `<div style="font-family: Arial; max-width: 600px;">
          <p>${personalizedBody.replace(/\n/g, '<br>')}</p>
          <hr/>
          <p style="color: #666; font-size: 12px;">
            <a href="https://calendly.com/ediflow/demo" style="color: #0070f3;">Agendar demo gratuita</a>
          </p>
        </div>`
      });
      
      if (result.success) {
        await ingforge.database.from('leads').update({
          status: 'CONTACTED',
          metadata: {
            ...leadData.metadata,
            lastEmailSent: new Date().toISOString()
          }
        }).eq('id', leadData.id).eq('tenant_id', tenantId);
        
        emailsSent++;
      }
      
      await new Promise(r => setTimeout(r, 500));
    }
    
    return { success: true, emailsSent };
  }
);

export const scrapeMinvu = inngest.createFunction(
  { id: 'nexus/scrape-minvu', name: 'Scrape MINVU', triggers: [{ event: 'internal/scrape.run' }] },
  async () => {
    console.log(`[Inngest] 🚀 MINVU Scrape started at ${new Date().toISOString()}`);
    return { success: true, scraped: 0 };
  }
);

export const cleanupSessions = inngest.createFunction(
  { id: 'nexus/cleanup-sessions', name: 'Cleanup Sessions', triggers: [{ event: 'internal/cleanup.run' }] },
  async () => {
    await ingforge.database
      .from('sessions')
      .delete()
      .lt('expires_at', new Date().toISOString());
    
    return { success: true };
  }
);

export const scoreLead = inngest.createFunction(
  { id: 'nexus/score-lead', name: 'Score Single Lead', triggers: [{ event: 'lead/created' }] },
  async ({ event }) => {
    const { leadId, tenantId } = event.data as { leadId: string; tenantId: string };
    
    const { data: lead } = await ingforge.database
      .from('leads')
      .select('*')
      .eq('id', leadId)
      .eq('tenant_id', tenantId)
      .single();
    
    if (!lead) return { success: false, error: 'Lead not found' };
    
    const config = await getTenantConfig();
    const { calculateLeadScore } = await import('@/mcp/stich-tools');
    
    const { score } = calculateLeadScore(lead as LeadData, config.scoring);
    
    await ingforge.database.from('leads').update({
      score,
      status: score >= 70 ? 'QUALIFIED' : 'NEW'
    }).eq('id', leadId).eq('tenant_id', tenantId);
    
    return { success: true, leadId, score };
  }
);

export const functions = [
  hunterCycle,
  farmerCycle,
  emailHotLeads,
  scrapeMinvu,
  cleanupSessions,
  scoreLead,
];

export default functions;
