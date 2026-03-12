import { ingforge, getTenantId } from '@/lib/ingforge';

// ============================================================
// TIPOS GENÉRICOS — Sin acoplamiento a ningún cliente específico
// ============================================================

export interface ScoringConfig {
  highValueThresholds: Record<string, number>;
  targetZones: string[];
  urgencyKeywords: string[];
  sourceWeights: Record<string, number>;
  alertThreshold: number;
}

export interface LeadData {
  id: string;
  name: string;
  company: string;
  title: string;
  source: string;
  score: number;
  status: 'NEW' | 'QUALIFIED' | 'CONTACTED' | 'CONVERTED' | 'REJECTED';
  metadata: Record<string, unknown>;
  tenant_id: string;
}

export type Lead = LeadData;

export type Sentiment = 'INTERESTED' | 'FRUSTRATED' | 'DEFENSIVE' | 'NEUTRAL';

export interface ActionPayload {
  leadId: string;
  score: number;
  sentiment: Sentiment;
  reasoning: string;
  objection?: string;
  suggestedNextAction?: string;
}

// ============================================================
// SCORING PREDICTIVO REAL (reemplaza Math.random())
// La lógica es genérica — los valores vienen de tenantConfig
// ============================================================

/**
 * Calcula el score predictivo de un lead usando la configuración del tenant.
 * Nunca hardcodea valores de negocio — siempre recibe scoringConfig.
 */
export function calculateLeadScore(
  lead: Partial<LeadData>,
  scoringConfig: ScoringConfig,
  previousActionsCount: number = 0
): { score: number; reasoning: string[] } {
  let score = 0;
  const reasoning: string[] = [];

  // ① Escala del cliente (ej: nº edificios, nº unidades)
  const metaScale = (lead.metadata?.buildingCount as number) ?? 0;
  if (metaScale >= (scoringConfig.highValueThresholds.minBuildings ?? 5)) {
    score += 30;
    reasoning.push(`+30: Cliente de alto valor (${metaScale} edificios/unidades)`);
  }

  // ② Zona geográfica target
  const zone = (lead.metadata?.zone as string) ?? '';
  if (scoringConfig.targetZones.some(z => zone.toLowerCase().includes(z.toLowerCase()))) {
    score += 25;
    reasoning.push(`+25: Zona prioritaria detectada (${zone})`);
  }

  // ③ Keywords de urgencia en notas
  const notes = ((lead.metadata?.notes as string) ?? '').toLowerCase();
  const urgencyFound = scoringConfig.urgencyKeywords.filter(kw =>
    notes.includes(kw.toLowerCase())
  );
  if (urgencyFound.length > 0) {
    score += 20;
    reasoning.push(`+20: Keywords de urgencia: [${urgencyFound.join(', ')}]`);
  }

  // ④ Historial de interacción (memoria de largo plazo)
  if (previousActionsCount > 0) {
    score += 15;
    reasoning.push(`+15: Lead con ${previousActionsCount} interacciones previas`);
  }

  // ⑤ Peso por fuente
  const sourceWeight = scoringConfig.sourceWeights[lead.source ?? ''] ?? 0;
  if (sourceWeight > 0) {
    score += sourceWeight;
    reasoning.push(`+${sourceWeight}: Fuente de calidad (${lead.source})`);
  }

  // Score máximo 100
  return { score: Math.min(score, 100), reasoning };
}

// ============================================================
// ANÁLISIS DE SENTIMIENTO (sin dependencias externas)
// En producción reemplazar por llamada a API de IA
// ============================================================

const SENTIMENT_KEYWORDS: Record<Sentiment, string[]> = {
  INTERESTED:  ['interesado', 'me gustaría', 'cuéntame', 'demo', 'precio', 'cuándo', 'sí', 'perfecto', 'genial'],
  FRUSTRATED:  ['problema', 'molesto', 'no funciona', 'siempre', 'nunca', 'horrible', 'pésimo', 'cansado'],
  DEFENSIVE:   ['no gracias', 'no necesito', 'ya tengo', 'no me interesa', 'no llame', 'no busqué'],
  NEUTRAL:     []
};

export function detectSentiment(text: string): { sentiment: Sentiment; confidence: number; detectedKeywords: string[] } {
  const lower = text.toLowerCase();
  let best: Sentiment = 'NEUTRAL';
  let bestCount = 0;
  let detectedKeywords: string[] = [];

  for (const [sentiment, keywords] of Object.entries(SENTIMENT_KEYWORDS) as [Sentiment, string[]][]) {
    if (keywords.length === 0) continue;
    const found = keywords.filter(kw => lower.includes(kw));
    if (found.length > bestCount) {
      bestCount = found.length;
      best = sentiment;
      detectedKeywords = found;
    }
  }

  return {
    sentiment: best,
    confidence: bestCount > 0 ? Math.min(bestCount / 3, 1) : 0.5,
    detectedKeywords
  };
}

// ============================================================
// HERRAMIENTAS MCP STICH — Parametrizadas por tenantConfig
// ============================================================

/**
 * Busca leads en INGFORGE para el tenant activo.
 */
export async function stich_search_leads(
  keywords: string,
  industry: string,
  limit: number = 20
): Promise<LeadData[]> {
  console.log(`[Hunter] Buscando leads: "${keywords}" en "${industry}"...`);
  const tenantId = getTenantId();

  const { data, error } = await ingforge.database
    .from('leads')
    .select('*')
    .eq('tenant_id', tenantId)
    .limit(limit);

  if (error) {
    console.error('[INGFORGE] Error en búsqueda:', error);
    return [];
  }

  return (data ?? []) as LeadData[];
}

/**
 * Califica un lead usando scoring real (no Math.random).
 * Requiere scoringConfig del tenant para funcionar correctamente.
 */
export async function stich_qualify_lead(
  leadId: string,
  scoringConfig: ScoringConfig
): Promise<{ leadId: string; score: number; recommendation: 'CONTACT' | 'NURTURE' | 'REJECT'; reasoning: string[] }> {
  const tenantId = getTenantId();

  // Obtener datos del lead
  const { data: lead, error: fetchError } = await ingforge.database
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .eq('tenant_id', tenantId)
    .single();

  if (fetchError || !lead) {
    console.error('[INGFORGE] Lead no encontrado:', leadId);
    return { leadId, score: 0, recommendation: 'REJECT', reasoning: ['Lead no encontrado'] };
  }

  // Contar acciones previas (memoria de largo plazo)
  const { count: prevActions } = await ingforge.database
    .from('actions')
    .select('*', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('payload->>leadId', leadId);

  const { score, reasoning } = calculateLeadScore(lead as LeadData, scoringConfig, prevActions ?? 0);

  // Persistir score actualizado
  await ingforge.database
    .from('leads')
    .update({ score, status: score >= 70 ? 'QUALIFIED' : score >= 40 ? 'CONTACTED' : 'NEW' })
    .eq('id', leadId)
    .eq('tenant_id', tenantId);

  const recommendation = score >= 70 ? 'CONTACT' : score >= 40 ? 'NURTURE' : 'REJECT';
  return { leadId, score, recommendation, reasoning };
}

/**
 * Genera un pitch de ventas personalizado usando la configuración del tenant.
 */
export interface PitchConfig {
  technique: 'loss_aversion' | 'social_proof' | 'urgency';
  tone: 'formal' | 'direct' | 'empathetic';
  productName: string;
  painPoint: string;
  offerHighlight: string;
}

export async function stich_generate_power_pitch(
  lead: Partial<LeadData>,
  pitchConfig: PitchConfig
): Promise<{ subject: string; body: string; cta: string }> {
  const buildingName = (lead.metadata?.buildingName as string) ?? lead.company ?? 'su edificio';
  const zone = (lead.metadata?.zone as string) ?? 'su zona';

  let subject = '';
  let body = '';
  let cta = '';

  if (pitchConfig.technique === 'loss_aversion') {
    subject = `${buildingName} — Riesgo no resuelto: ${pitchConfig.painPoint}`;
    body = `Estimado/a ${lead.name ?? 'Administrador/a'},\n\n` +
      `Detectamos que ${buildingName} en ${zone} podría estar expuesto/a a: ${pitchConfig.painPoint}.\n\n` +
      `${pitchConfig.productName} resuelve esto en 48 horas. ${pitchConfig.offerHighlight}.\n\n` +
      `¿Tiene 20 minutos esta semana para una demo sin compromiso?`;
    cta = 'Agendar demo gratuita';
  } else if (pitchConfig.technique === 'social_proof') {
    subject = `Cómo ${buildingName} puede hacer lo mismo que sus vecinos`;
    body = `Estimado/a ${lead.name ?? 'Administrador/a'},\n\n` +
      `Administradoras en ${zone} ya están usando ${pitchConfig.productName} para resolver: ${pitchConfig.painPoint}.\n\n` +
      `${pitchConfig.offerHighlight}. Únase a ellos hoy.`;
    cta = 'Ver caso de éxito';
  } else {
    subject = `Últimos cupos: ${pitchConfig.offerHighlight}`;
    body = `Estimado/a ${lead.name ?? 'Administrador/a'},\n\n` +
      `Solo quedan pocos cupos para ${pitchConfig.offerHighlight} en ${pitchConfig.productName}.\n\n` +
      `No deje que ${buildingName} se quede sin este beneficio.`;
    cta = 'Reservar mi cupo';
  }

  return { subject, body, cta };
}
