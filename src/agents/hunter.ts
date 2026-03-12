import { ingforge, getTenantId } from '@/lib/ingforge';
import { getTenantConfig } from '@/lib/tenant-config';
import {
  calculateLeadScore,
  detectSentiment,
  stich_generate_power_pitch,
  type LeadData,
  type Sentiment
} from '@/mcp/stich-tools';

// ============================================================
// AGENTE HUNTER — Worker autónomo de captación de leads
// Filosofía: genérico en lógica, personalizado vía tenantConfig
// ============================================================

/**
 * Carga la configuración del Hunter desde tenant-config.ts
 * Este loader unifica la lógica entre dev (env vars) y prod (INGFORGE)
 */
async function loadHunterConfig() {
  return getTenantConfig();
}

/**
 * Registra una acción del agente en INGFORGE con persistencia de sentimiento.
 */
async function registerAction(params: {
  agentId: string;
  leadId: string;
  actionType: 'SEARCH' | 'QUALIFY' | 'CONTACT' | 'FOLLOWUP' | 'ALERT';
  score: number;
  sentiment: Sentiment;
  reasoning: string[];
  objection?: string;
  suggestedNextAction?: string;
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
      suggestedNextAction: params.suggestedNextAction ?? null
    },
    timestamp: new Date().toISOString(),
    tenant_id: tenantId
  });

  if (error) {
    console.error(`[Hunter] Error registrando acción ${params.actionType}:`, error);
  }
}

/**
 * Proceso principal del Agente Hunter.
 * 1. Carga leads sin calificar
 * 2. Puntúa cada lead con scoring real
 * 3. Registra sentimiento y razonamiento
 * 4. Genera alerta + pitch para leads con score >= alertThreshold
 */
export async function runHunterCycle(agentId: string): Promise<void> {
  console.log(`[Hunter] 🚀 Iniciando ciclo para agente ${agentId}...`);
  const tenantId = getTenantId();
  const config = await loadHunterConfig();

  // 1. Obtener leads sin calificar
  const { data: leads, error } = await ingforge.database
    .from('leads')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('status', 'NEW')
    .limit(50);

  if (error || !leads?.length) {
    console.log('[Hunter] Sin leads nuevos para procesar.');
    return;
  }

  console.log(`[Hunter] Procesando ${leads.length} leads...`);

  for (const rawLead of leads) {
    const lead = rawLead as LeadData;

    // 2. Scoring predictivo real
    const { score, reasoning } = calculateLeadScore(lead, config.scoring);

    // 3. Análisis de sentimiento desde notas del lead
    const notes = (lead.metadata?.lastContactNote as string) ?? '';
    const { sentiment, detectedKeywords } = detectSentiment(notes);

    // 4. Determinar acción sugerida por sentimiento
    let suggestedNextAction: string;
    switch (sentiment) {
      case 'INTERESTED':
        suggestedNextAction = 'Avanzar a demo — Lead receptivo';
        break;
      case 'FRUSTRATED':
        suggestedNextAction = 'Esperar 48h — Cambiar tono a empático';
        break;
      case 'DEFENSIVE':
        suggestedNextAction = 'Reagendar en 7 días — Registrar objeción específica';
        break;
      default:
        suggestedNextAction = 'Activar secuencia de followup canal alternativo';
    }

    // 5. Registrar acción en INGFORGE
    await registerAction({
      agentId,
      leadId: lead.id,
      actionType: score >= config.scoring.alertThreshold ? 'ALERT' : 'QUALIFY',
      score,
      sentiment,
      reasoning,
      objection: sentiment === 'DEFENSIVE' ? detectedKeywords.join(', ') : undefined,
      suggestedNextAction
    });

    // 6. Si score >= alertThreshold: generar pitch y crear ALERTA
    if (score >= config.scoring.alertThreshold) {
      console.log(`[Hunter] ⚡ LEAD CALIENTE: ${lead.name} (score: ${score}) — generando pitch...`);

      const pitch = await stich_generate_power_pitch(lead, config.pitch);

      // Guardar pitch en metadata del lead para uso posterior
      await ingforge.database
        .from('leads')
        .update({
          score,
          status: 'QUALIFIED',
          metadata: {
            ...lead.metadata,
            generatedPitch: pitch,
            lastHunterRun: new Date().toISOString(),
            hunterReasoning: reasoning
          }
        })
        .eq('id', lead.id)
        .eq('tenant_id', tenantId);

      console.log(`[Hunter] ✅ Pitch listo: "${pitch.subject}"`);
      console.log(`[Hunter] 🔔 ALERTA: Score ${score} ≥ ${config.scoring.alertThreshold} — Recomendar ${config.pitch.offerHighlight}`);
    } else {
      // Actualizar solo score
      await ingforge.database
        .from('leads')
        .update({ score })
        .eq('id', lead.id)
        .eq('tenant_id', tenantId);
    }
  }

  console.log(`[Hunter] ✅ Ciclo completado. ${leads.length} leads procesados.`);
}
