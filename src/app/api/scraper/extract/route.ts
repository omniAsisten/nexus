import { NextRequest, NextResponse } from 'next/server';
import puppeteer from 'puppeteer';

const CHILE_REGIONS = [
    "Arica y Parinacota", "Tarapacá", "Antofagasta", "Atacama", "Coquimbo",
    "Valparaíso", "Metropolitana", "O'Higgins", "Maule", "Ñuble", "Biobío",
    "Araucanía", "Los Ríos", "Los Lagos", "Aysén", "Magallanes",
    "Santiago", "Concepción", "Viña del Mar", "Valdivia", "Temuco", "Puerto Montt" // Comunas mayores
];

export async function POST(req: NextRequest) {
  try {
    const { url } = await req.json();

    if (!url) {
      return NextResponse.json({ error: 'URL is required' }, { status: 400 });
    }

    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();

    await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });

    const data = await page.evaluate((regions) => {
      const text = document.body.innerText;
      let name = null;
      let email = null;
      let region = null;
      let phone = null;

      // Specific Logic for Minvu
      if (window.location.href.includes('condominios.minvu.cl')) {
          // Extract Name
          const nameEl = document.querySelector('.administrador-view .title div:first-child') as HTMLElement;
          if (nameEl) {
              name = nameEl.innerText.trim();
          }

          // Extract Fields from Grid
          const labels = document.querySelectorAll('.administrador-view .label');
          labels.forEach(el => {
              const label = el as HTMLElement;
              const labelText = label.innerText.toLowerCase();
              const valueDiv = label.nextElementSibling as HTMLElement;
              
              if (valueDiv) {
                  const value = valueDiv.innerText.trim();

                  if (labelText.includes('correo electrónico')) {
                      email = value;
                  } else if (labelText.includes('regiones donde presta servicios')) {
                      region = value;
                  }
              }
          });
      }

      // Fallback strategies if specific logic didn't find everything
      
      // Email Fallback
      if (!email) {
          const emailRegex = /[\w.-]+@[\w.-]+\.\w+/;
          const emailMatch = text.match(emailRegex);
          email = emailMatch ? emailMatch[0] : null;
      }

      // Phone Fallback (Minvu usually doesn't show phone publicly in profile, but good to keep)
      if (!phone) {
          const phoneRegex = /(\+?56\s?9\s?\d{4}\s?\d{4})|(\+?56\s?2\s?\d{3,4}\s?\d{4})/; 
          const phoneMatch = text.match(phoneRegex);
          phone = phoneMatch ? phoneMatch[0] : null;
      }

      // Name Fallback
      if (!name) {
          const h1 = document.querySelector('h1') as HTMLElement;
          name = h1?.innerText?.trim() || document.title;
          if (name.includes('|')) name = name.split('|')[0].trim();
          if (name.includes('-')) name = name.split('-')[0].trim();
      }

      // Region Fallback
      if (!region) {
          for (const r of regions) {
              if (text.includes(r)) {
                  region = r;
                  break;
              }
          }
      }

      return {
        name,
        email,
        phone,
        region,
        url: window.location.href,
        scrapedAt: new Date().toISOString()
      };
    }, CHILE_REGIONS);

    await browser.close();

    return NextResponse.json(data);

  } catch (error) {
    console.error('Extraction error:', error);
    return NextResponse.json({ error: 'Failed to extract data' }, { status: 500 });
  }
}
