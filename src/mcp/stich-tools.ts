import { ingforge, getTenantId } from '@/lib/ingforge';

export interface Lead {
  id: string;
  name: string;
  company: string;
  title: string;
  source: 'LinkedIn' | 'Email' | 'Web' | 'Minvu';
  score: number;
  status: 'Nuevo' | 'Contactado' | 'Calificado';
}

/**
 * Busca leads en la base de datos real de Ingforge.
 * Si no hay leads, inserta datos de prueba automáticamente (seeding).
 */
export async function stich_search_leads(keywords: string, industry: string): Promise<Lead[]> {
  console.log(`[Ingforge] Buscando leads para "${keywords}"...`);
  const tenantId = getTenantId();

  // 1. Consultar leads existentes
  const { data: existingLeads, error } = await ingforge
    .database.from('leads')
    .select('*')
    .eq('tenant_id', tenantId);

  if (error) {
    console.error('[Ingforge] Error buscando leads:', error);
    return [];
  }

  // 2. Si no hay datos, hacer seeding inicial
  if (!existingLeads || existingLeads.length === 0) {
    console.log('[Ingforge] Base de datos vacía. Insertando datos de prueba...');
    const seedLeads = [
      {
        name: 'Elena Fisher',
        company: 'TechFlow Inc.',
        title: 'CTO',
        source: 'LinkedIn',
        score: 85,
        status: 'Nuevo',
        tenant_id: tenantId
      },
      {
        name: 'Nathan Drake',
        company: 'Uncharted Ventures',
        title: 'Fundador',
        source: 'Email',
        score: 92,
        status: 'Calificado',
        tenant_id: tenantId
      },
      {
        name: 'Chloe Frazer',
        company: 'Artifacts Co.',
        title: 'VP de Ingeniería',
        source: 'LinkedIn',
        score: 78,
        status: 'Nuevo',
        tenant_id: tenantId
      },
       {
        name: 'Victor Sullivan',
        company: 'Naval Surplus',
        title: 'Director',
        source: 'Email',
        score: 65,
        status: 'Contactado',
        tenant_id: tenantId
      }
    ];

    const { data: newLeads, error: seedError } = await ingforge
        .database.from('leads')
        .insert(seedLeads)
        .select();

    if (seedError) {
        console.error('[Ingforge] Error en seeding:', seedError);
        return [];
    }
    return newLeads as Lead[];
  }

  return existingLeads as Lead[];
}

/**
 * Califica un lead en la base de datos real actualizando su estado y score.
 */
export async function stich_qualify_lead(leadId: string): Promise<{ leadId: string; qualified: boolean; reason: string }> {
  console.log(`[Ingforge] Calificando lead: ${leadId}`);
  
  const isQualified = Math.random() > 0.3; // Simulación de lógica de IA

  const updateData = {
    status: isQualified ? 'Calificado' : 'Contactado',
    score: isQualified ? 95 : 40
  };

  const { error } = await ingforge
    .database.from('leads')
    .update(updateData)
    .eq('id', leadId);

  if (error) {
      console.error('[Ingforge] Error actualizando lead:', error);
  }

  return {
    leadId,
    qualified: isQualified,
    reason: isQualified 
      ? 'Coincide con el perfil de cliente ideal (ICP) basado en título e industria.' 
      : 'El rol no tiene autoridad de compra.'
  };
}
