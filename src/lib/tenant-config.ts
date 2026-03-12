import { ingforge, getTenantId } from './ingforge';
import type { ScoringConfig, PitchConfig } from '@/mcp/stich-tools';

const isDev = process.env.NODE_ENV === 'development';

const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  highValueThresholds: { minBuildings: 5 },
  targetZones: [],
  urgencyKeywords: [],
  sourceWeights: {},
  alertThreshold: 80
};

const DEFAULT_PITCH_CONFIG: PitchConfig = {
  technique: 'loss_aversion',
  tone: 'direct',
  productName: 'Producto',
  painPoint: 'riesgo de incumplimiento',
  offerHighlight: 'Oferta especial'
};

export async function getTenantScoringConfig(): Promise<ScoringConfig> {
  const tenantId = getTenantId();

  if (isDev) {
    return {
      highValueThresholds: {
        minBuildings: parseInt(process.env.TENANT_MIN_BUILDINGS ?? '5'),
        minUnits: parseInt(process.env.TENANT_MIN_UNITS ?? '50')
      },
      targetZones: (process.env.TENANT_TARGET_ZONES ?? '').split(',').filter(Boolean),
      urgencyKeywords: (process.env.TENANT_URGENCY_KEYWORDS ?? '').split(',').filter(Boolean),
      sourceWeights: {
        Minvu: parseInt(process.env.TENANT_SOURCE_MINVU ?? '10'),
        LinkedIn: parseInt(process.env.TENANT_SOURCE_LINKEDIN ?? '7'),
        Referido: parseInt(process.env.TENANT_SOURCE_REFERIDO ?? '10'),
        Web: parseInt(process.env.TENANT_SOURCE_WEB ?? '5'),
        Email: parseInt(process.env.TENANT_SOURCE_EMAIL ?? '4')
      },
      alertThreshold: parseInt(process.env.TENANT_ALERT_THRESHOLD ?? '80')
    };
  }

  try {
    const { data } = await ingforge.database
      .from('agents')
      .select('config_json')
      .eq('tenant_id', tenantId)
      .eq('type', 'HUNTER')
      .single();

    if (data?.config_json?.scoring) {
      return data.config_json.scoring as ScoringConfig;
    }
  } catch (error) {
    console.warn('[TenantConfig] Error fetching from INGFORGE, using defaults:', error);
  }

  return DEFAULT_SCORING_CONFIG;
}

export async function getTenantPitchConfig(): Promise<PitchConfig> {
  const tenantId = getTenantId();

  if (isDev) {
    return {
      technique: (process.env.TENANT_PITCH_TECHNIQUE as PitchConfig['technique']) ?? 'loss_aversion',
      tone: (process.env.TENANT_PITCH_TONE as PitchConfig['tone']) ?? 'direct',
      productName: process.env.TENANT_PRODUCT_NAME ?? 'Producto',
      painPoint: process.env.TENANT_PAIN_POINT ?? 'riesgo de incumplimiento',
      offerHighlight: process.env.TENANT_OFFER ?? 'Oferta especial'
    };
  }

  try {
    const { data } = await ingforge.database
      .from('agents')
      .select('config_json')
      .eq('tenant_id', tenantId)
      .eq('type', 'HUNTER')
      .single();

    if (data?.config_json?.pitch) {
      return data.config_json.pitch as PitchConfig;
    }
  } catch (error) {
    console.warn('[TenantConfig] Error fetching from INGFORGE, using defaults:', error);
  }

  return DEFAULT_PITCH_CONFIG;
}

export async function getTenantConfig(): Promise<{
  scoring: ScoringConfig;
  pitch: PitchConfig;
}> {
  const [scoring, pitch] = await Promise.all([
    getTenantScoringConfig(),
    getTenantPitchConfig()
  ]);

  return { scoring, pitch };
}
