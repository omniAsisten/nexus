import { ingforge, getTenantId } from '@/lib/ingforge';
import { getTenantConfig } from '@/lib/tenant-config';
import {
  stich_generate_power_pitch,
  type LeadData,
  type Sentiment,
  type PitchConfig
} from '@/mcp/stich-tools';

interface ActionRecord {
  id: string;
  action_type: string;
  sentiment: Sentiment;
  payload: {
    leadId: string;
    score: number;
    objection?: string;
    suggestedNextAction?: string;
  };
  timestamp: string;
}

async function getLeadHistory(leadId: string): Promise<ActionRecord[]> {
  const tenantId = getTenantId();

  const { data, error } = await ingforge.database
    .from('actions')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('payload->>leadId', leadId)
    .order('timestamp', { ascending: false });

  if (error) {
    console.error('[Farmer] Error fetching lead history:', error);
    return [];
  }

  return (data ?? []) as ActionRecord[];
}

async function registerAction(params: {
  agentId: string;
  leadId: string;
  actionType: 'SEARCH' | 'QUALIFY' | 'CONTACT' | 'FOLLOWUP' | 'ALERT';
  score: number;
  sentiment: Sentiment;
  reasoning: string[];
  objection?: string;
  suggestedNextAction?: string;
  pitch?: { subject: string; body: string; cta: string };
}) {
  const tenantId = getTenantId();

  const { error } = await ingforge.database.from('actions').insert({
    agent_id: params.agentId,
    action_type: params.actionType,
    sentiment: params.sentiment,
    payload: {
      leadId: params.leadId,
      score: params.score,
      reasoning: params.reasoning,
      objection: params.objection ?? null,
      suggestedNextAction: params.suggestedNextAction ?? null,
      pitch: params.pitch ?? null
    },
    timestamp: new Date().toISOString(),
    tenant_id: tenantId
  });

  if (error) {
    console.error(`[Farmer] Error registering action ${params.actionType}:`, error);
  }
}

function adaptToneBySentiment(
  basePitch: PitchConfig,
  sentiment: Sentiment
): PitchConfig {
  const toneMap: Record<Sentiment, PitchConfig['tone']> = {
    INTERESTED: basePitch.tone,
    FRUSTRATED: 'empathetic',
    DEFENSIVE: 'empathetic',
    NEUTRAL: 'direct'
  };

  return {
    ...basePitch,
    tone: toneMap[sentiment]
  };
}

export async function runFarmerCycle(agentId: string): Promise<{
  processed: number;
  actions: { leadId: string; action: string; sentiment: Sentiment }[];
}> {
  console.log(`[Farmer] 🚀 Iniciando ciclo para agente ${agentId}...`);
  const tenantId = getTenantId();
  const config = await getTenantConfig();

  const { data: leads, error } = await ingforge.database
    .from('leads')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('status', 'QUALIFIED')
    .limit(50);

  if (error || !leads?.length) {
    console.log('[Farmer] Sin leads QUALIFIED para procesar.');
    return { processed: 0, actions: [] };
  }

  console.log(`[Farmer] Procesando ${leads.length} leads QUALIFIED...`);
  const actions: { leadId: string; action: string; sentiment: Sentiment }[] = [];

  for (const rawLead of leads) {
    const lead = rawLead as LeadData;
    const history = await getLeadHistory(lead.id);

    if (!history.length) {
      console.log(`[Farmer] Lead ${lead.id} sin historial, skipping...`);
      continue;
    }

    const lastAction = history[0];
    const lastSentiment = lastAction.sentiment;
    const lastPayload = lastAction.payload;

    let decision: {
      action: string;
      newSentiment: Sentiment;
      rescheduleDays?: number;
      tone?: PitchConfig['tone'];
    };

    switch (lastSentiment) {
      case 'DEFENSIVE':
        const lastActionDate = new Date(lastAction.timestamp);
        const daysSinceLastAction = Math.floor(
          (Date.now() - lastActionDate.getTime()) / (1000 * 60 * 60 * 24)
        );

        if (daysSinceLastAction < 7) {
          console.log(`[Farmer] Lead ${lead.id} en espera DEFENSIVA (${daysSinceLastAction}d), reagendar en ${7 - daysSinceLastAction} días`);
          decision = {
            action: 'RESCHEDULE',
            newSentiment: 'DEFENSIVE',
            rescheduleDays: 7 - daysSinceLastAction
          };
        } else {
          const adaptedPitch = adaptToneBySentiment(config.pitch, 'DEFENSIVE');
          const pitch = await stich_generate_power_pitch(lead, adaptedPitch);

          decision = {
            action: 'FOLLOWUP_EMPATHETIC',
            newSentiment: 'NEUTRAL',
            tone: 'empathetic'
          };

          await registerAction({
            agentId,
            leadId: lead.id,
            actionType: 'FOLLOWUP',
            score: lead.score,
            sentiment: 'NEUTRAL',
            reasoning: [
              `Re-intento tras objeción: ${lastPayload.objection ?? 'Sin especificar'}`,
              'Tono adaptado a empático'
            ],
            suggestedNextAction: 'Re-intentar con caso de éxito o prueba gratuita',
            pitch
          });

          await ingforge.database
            .from('leads')
            .update({
              metadata: {
                ...lead.metadata,
                lastFarmerAction: new Date().toISOString(),
                farmerPitch: pitch
              }
            })
            .eq('id', lead.id)
            .eq('tenant_id', tenantId);
        }
        break;

      case 'FRUSTRATED':
        const frustratedPitch = adaptToneBySentiment(config.pitch, 'FRUSTRATED');
        const frustratedPitchResult = await stich_generate_power_pitch(lead, frustratedPitch);

        decision = {
          action: 'FOLLOWUP_EMPATHETIC',
          newSentiment: 'NEUTRAL',
          tone: 'empathetic'
        };

        await registerAction({
          agentId,
          leadId: lead.id,
          actionType: 'FOLLOWUP',
          score: lead.score,
          sentiment: 'NEUTRAL',
          reasoning: [
            'Tono cambiado a empático por frustración detectada',
            'Esperar 48h antes de seguir'
          ],
          suggestedNextAction: 'Llamada de empatía en 48h',
          pitch: frustratedPitchResult
        });

        await ingforge.database
          .from('leads')
          .update({
            metadata: {
              ...lead.metadata,
              lastFarmerAction: new Date().toISOString(),
              farmerPitch: frustratedPitchResult
            }
          })
          .eq('id', lead.id)
          .eq('tenant_id', tenantId);
        break;

      case 'INTERESTED':
        const closingPitch: PitchConfig = {
          ...config.pitch,
          technique: 'urgency',
          offerHighlight: config.pitch.offerHighlight + ' — ¡Últimos cupos!'
        };
        const closingResult = await stich_generate_power_pitch(lead, closingPitch);

        decision = {
          action: 'ADVANCE_TO_CLOSE',
          newSentiment: 'INTERESTED'
        };

        await registerAction({
          agentId,
          leadId: lead.id,
          actionType: 'CONTACT',
          score: lead.score,
          sentiment: 'INTERESTED',
          reasoning: [
            'Lead INTERESADO — avanzada a propuesta de cierre',
            'Técnica: urgencia + oferta especial'
          ],
          suggestedNextAction: 'Agendar demo o llamada de cierre',
          pitch: closingResult
        });

        await ingforge.database
          .from('leads')
          .update({
            status: 'CONTACTED',
            metadata: {
              ...lead.metadata,
              lastFarmerAction: new Date().toISOString(),
              farmerPitch: closingResult,
              closingStage: true
            }
          })
          .eq('id', lead.id)
          .eq('tenant_id', tenantId);
        break;

      default:
        const neutralPitch = adaptToneBySentiment(config.pitch, 'NEUTRAL');
        const neutralResult = await stich_generate_power_pitch(lead, neutralPitch);

        decision = {
          action: 'FOLLOWUP_NEUTRAL',
          newSentiment: 'NEUTRAL'
        };

        await registerAction({
          agentId,
          leadId: lead.id,
          actionType: 'FOLLOWUP',
          score: lead.score,
          sentiment: 'NEUTRAL',
          reasoning: [
            'Seguimiento con ángulo diferente (neutral)',
            'Activación de secuencia alternate channel'
          ],
          suggestedNextAction: 'Sequencia de followup canal alternativo',
          pitch: neutralResult
        });

        await ingforge.database
          .from('leads')
          .update({
            metadata: {
              ...lead.metadata,
              lastFarmerAction: new Date().toISOString(),
              farmerPitch: neutralResult
            }
          })
          .eq('id', lead.id)
          .eq('tenant_id', tenantId);
    }

    actions.push({
      leadId: lead.id,
      action: decision.action,
      sentiment: decision.newSentiment
    });

    console.log(`[Farmer] ✅ Lead ${lead.name}: ${decision.action} (sentiment: ${decision.newSentiment})`);
  }

  console.log(`[Farmer] ✅ Ciclo completado. ${actions.length} acciones ejecutadas.`);
  return { processed: leads.length, actions };
}

export async function getNextActionForLead(leadId: string): Promise<{
  action: string;
  daysToWait: number;
  pitch?: { subject: string; body: string; cta: string };
}> {
  const history = await getLeadHistory(leadId);

  if (!history.length) {
    return { action: 'INITIAL_CONTACT', daysToWait: 0 };
  }

  const lastSentiment = history[0].sentiment;

  switch (lastSentiment) {
    case 'DEFENSIVE':
      return { action: 'WAIT', daysToWait: 7 };
    case 'FRUSTRATED':
      return { action: 'WAIT', daysToWait: 2 };
    case 'INTERESTED':
      return { action: 'ADVANCE_TO_CLOSE', daysToWait: 0 };
    default:
      return { action: 'FOLLOWUP', daysToWait: 3 };
  }
}
