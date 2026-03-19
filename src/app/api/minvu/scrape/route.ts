import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { detectSentiment } from '@/mcp/stich-tools';
import type { LeadData } from '@/mcp/stich-tools';

const CHILEAN_REGIONS = [
  'Arica y Parinacota', 'Tarapacá', 'Antofagasta', 'Atacama', 'Coquimbo',
  'Valparaíso', 'Metropolitana', 'O\'Higgins', 'Maule', 'Ñuble',
  'Biobío', 'La Araucanía', 'Los Ríos', 'Los Lagos', 'Aysén', 'Magallanes'
];

const COMUNAS_SANTIAGO = [
  'Cerrillos', 'Cerro Navia', 'Conchalí', 'El Bosque', 'Estación Central',
  'Huechuraba', 'Independencia', 'La Cisterna', 'La Florida', 'La Granja',
  'La Pintana', 'La Reina', 'Las Condes', 'Lo Barnechea', 'Lo Espejo',
  'Lo Prado', 'Macul', 'Maipú', 'Ñuñoa', 'Pedro Aguirre Cerda',
  'Peñalolén', 'Providencia', 'Pudahuel', 'Quilicura', 'Quinta Normal',
  'Recoleta', 'Renca', 'San Joaquín', 'San Miguel', 'San Ramón',
  'Santiago', 'Vitacura', 'San José de Maipo', 'Pirque', ' Puente Alto'
];

export async function POST(request: NextRequest) {
  try {
    const tenantId = getTenantId();
    const { url, name, buildingCount, address, commune } = await request.json();

    if (!url) {
      return NextResponse.json({ error: 'URL requerida' }, { status: 400 });
    }

    const minvuUrl = url.includes('minvu.cl') ? url : `https://www.minvu.cl${url}`;

    let scrapedData = {
      name: name || null,
      email: null as string | null,
      phone: null as string | null,
      buildingCount: buildingCount || null,
      address: address || null,
      commune: commune || null,
      region: null as string | null,
      url: minvuUrl,
      scrapedAt: new Date().toISOString()
    };

    if (typeof window === 'undefined') {
      try {
        const { default: puppeteer } = await import('puppeteer');
        
        const browser = await puppeteer.launch({
          headless: true,
          args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
        });
        
        const page = await browser.newPage();
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36');
        
        await page.goto(minvuUrl, { waitUntil: 'networkidle2', timeout: 30000 });
        
        const scrapedFromPage = await page.evaluate(() => {
          const getText = (selector: string) => {
            const el = document.querySelector(selector);
            return el?.textContent?.trim() || null;
          };
          
          const getEmail = () => {
            const emailRegex = /[\w.-]+@[\w.-]+\.\w+/;
            const bodyText = document.body.innerText;
            const match = bodyText.match(emailRegex);
            return match ? match[0] : null;
          };
          
          const getPhone = () => {
            const phoneRegex = /(\+?56\s?9\s?\d{4}\s?\d{4})|(\+?56\s?2\s?\d{3,4}\s?\d{4})/;
            const bodyText = document.body.innerText;
            const match = bodyText.match(phoneRegex);
            return match ? match[0] : null;
          };
          
          const getComuna = () => {
            const bodyText = document.body.innerText;
            for (const comuna of ['Santiago Centro', 'Las Condes', 'Ñuñoa', 'Providencia']) {
              if (bodyText.toLowerCase().includes(comuna.toLowerCase())) {
                return comuna;
              }
            }
            return null;
          };
          
          const h1 = document.querySelector('h1');
          const nameEl = document.querySelector('[class*="name"], [class*="titular"], [class*="administrador"]');
          
          return {
            name: nameEl?.textContent?.trim() || h1?.textContent?.trim() || null,
            email: getEmail(),
            phone: getPhone(),
            commune: getComuna()
          };
        });
        
        scrapedData = {
          ...scrapedData,
          ...scrapedFromPage,
          url: minvuUrl,
          scrapedAt: new Date().toISOString()
        };
        
        await browser.close();
      } catch (scrapingError) {
        console.warn('[MINVU Scrape] Puppeteer no disponible, usando datos manuales:', scrapingError);
      }
    }

    const scoreReasons: string[] = [];
    let score = 30;

    if (scrapedData.commune && COMUNAS_SANTIAGO.some(c => 
      scrapedData.commune!.toLowerCase().includes(c.toLowerCase())
    )) {
      score += 25;
      scoreReasons.push('Comuna objetivo (Santiago)');
    }

    if (scrapedData.buildingCount && scrapedData.buildingCount >= 5) {
      score += 30;
      scoreReasons.push(`${scrapedData.buildingCount} edificios (alto valor)`);
    } else if (scrapedData.buildingCount && scrapedData.buildingCount >= 2) {
      score += 15;
      scoreReasons.push(`${scrapedData.buildingCount} edificios`);
    }

    if (scrapedData.email) {
      score += 10;
      scoreReasons.push('Email disponible');
    }

    if (scrapedData.phone) {
      score += 5;
      scoreReasons.push('Teléfono disponible');
    }

    score = Math.min(score, 100);

    const leadPayload: Partial<LeadData> = {
      name: scrapedData.name || 'Administrador MINVU',
      company: scrapedData.commune ? `Administradora ${scrapedData.commune}` : 'Administradora',
      title: 'Administrador de Edificio',
      source: 'Minvu',
      score,
      status: score >= 70 ? 'QUALIFIED' : 'NEW',
      metadata: {
        email: scrapedData.email,
        phone: scrapedData.phone,
        buildingCount: scrapedData.buildingCount,
        address: scrapedData.address,
        commune: scrapedData.commune,
        region: scrapedData.region,
        minvuUrl: scrapedData.url,
        scrapedAt: scrapedData.scrapedAt,
        hunterReasoning: scoreReasons
      }
    };

    const { data: existingLead } = await ingforge.database
      .from('leads')
      .select('id')
      .eq('tenant_id', tenantId)
      .eq('metadata->>minvuUrl', scrapedData.url)
      .single();

    if (existingLead) {
      await ingforge.database.from('leads').update({
        score,
        status: leadPayload.status,
        metadata: leadPayload.metadata
      }).eq('id', existingLead.id).eq('tenant_id', tenantId);

      return NextResponse.json({
        success: true,
        action: 'updated',
        leadId: existingLead.id,
        score,
        reasoning: scoreReasons
      });
    }

    const { data: newLead, error: insertError } = await ingforge.database
      .from('leads')
      .insert({
        ...leadPayload,
        tenant_id: tenantId
      })
      .select('id')
      .single();

    if (insertError) {
      console.error('[MINVU Scrape] Error insertando lead:', insertError);
      return NextResponse.json({ error: 'Error guardando lead' }, { status: 500 });
    }

    await ingforge.database.from('actions').insert({
      agent_id: `${tenantId}-hunter`,
      action_type: 'SEARCH',
      sentiment: 'NEUTRAL',
      payload: {
        leadId: newLead.id,
        source: 'MINVU',
        scrapedUrl: scrapedData.url,
        score,
        reasoning: scoreReasons
      },
      timestamp: new Date().toISOString(),
      tenant_id: tenantId
    });

    return NextResponse.json({
      success: true,
      action: 'created',
      leadId: newLead.id,
      score,
      reasoning: scoreReasons,
      data: scrapedData
    });

  } catch (error) {
    console.error('[MINVU Scrape] Error:', error);
    return NextResponse.json({ error: 'Error en scraping MINVU' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const tenantId = getTenantId();
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');

    const { data: leads, error } = await ingforge.database
      .from('leads')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('source', 'Minvu')
      .order('score', { ascending: false })
      .limit(limit);

    if (error) {
      return NextResponse.json({ error: 'Error consultando leads' }, { status: 500 });
    }

    const stats = {
      total: leads?.length || 0,
      qualified: leads?.filter(l => l.status === 'QUALIFIED' || l.score >= 70).length || 0,
      withEmail: leads?.filter(l => l.metadata?.email).length || 0,
      withPhone: leads?.filter(l => l.metadata?.phone).length || 0,
      avgScore: leads?.length 
        ? Math.round(leads.reduce((sum, l) => sum + (l.score || 0), 0) / leads.length) 
        : 0
    };

    return NextResponse.json({ leads, stats });

  } catch (error) {
    console.error('[MINVU Scrape] GET Error:', error);
    return NextResponse.json({ error: 'Error consultando leads' }, { status: 500 });
  }
}
