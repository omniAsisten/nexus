import { NextRequest, NextResponse } from 'next/server';
import puppeteer from 'puppeteer';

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

    // Strategy for Minvu: Intercept API response to get IDs
    let minvuLinks: string[] = [];
    if (url.includes('condominios.minvu.cl')) {
        console.log('Minvu URL detected, attaching interceptor...');
        page.on('response', async response => {
            if (response.url().includes('condominios-api.minvu.cl/administradores')) {
                try {
                    console.log('Intercepted Minvu API response');
                    const json = await response.json();
                    if (json && json.data && Array.isArray(json.data)) {
                        minvuLinks = json.data.map((item: any) => 
                            `https://condominios.minvu.cl/administradores/${item.id_administrador}`
                        );
                        console.log(`Extracted ${minvuLinks.length} Minvu profile links`);
                    }
                } catch (e) {
                   console.error('Error parsing Minvu API response', e);
                }
            }
        });
    }

    // Set a reasonable timeout
    await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });

    // Specific wait for Minvu to ensure API fires
    if (url.includes('condominios.minvu.cl')) {
        console.log('Waiting for Minvu API data...');
        // Wait a few seconds for the API response to process
        await new Promise(r => setTimeout(r, 5000));
        
        if (minvuLinks.length > 0) {
            await browser.close();
            return NextResponse.json({ links: minvuLinks, total: minvuLinks.length });
        }
    }

    const links = await page.evaluate(() => {
        const anchorTags = Array.from(document.querySelectorAll('a'));
        const uniqueLinks = new Set<string>();
        
        anchorTags.forEach(a => {
            if (a.href && a.href.startsWith('http')) {
                uniqueLinks.add(a.href);
            }
        });

        return Array.from(uniqueLinks);
    });

    await browser.close();

    // Simple heuristic to filter "meaningful" links?
    // For now, return all unique links. 
    // The frontend can filter or valid logic can be added here if we know the domain pattern.
    // Ideally, we might want to return only links that belong to the same domain to avoid external ads/nav.
    const domain = new URL(url).hostname;
    const filteredLinks = links.filter(link => {
        try {
            return new URL(link).hostname === domain;
        } catch {
            return false;
        }
    });

    return NextResponse.json({ links: filteredLinks, total: filteredLinks.length });

  } catch (error) {
    console.error('Analysis error:', error);
    return NextResponse.json({ error: 'Failed to analyze page' }, { status: 500 });
  }
}
