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

    await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });

    const data = await page.evaluate(() => {
      const text = document.body.innerText;
      
      // Extract email
      const emailRegex = /[\w.-]+@[\w.-]+\.\w+/;
      const emailMatch = text.match(emailRegex);
      const email = emailMatch ? emailMatch[0] : null;

      // Extract phone (simple regex, might need refinement based on exact format)
      // Looking for patterns like +56 9 1234 5678 or similar
      const phoneRegex = /(\+?56\s?9\s?\d{4}\s?\d{4})|(\+?56\s?2\s?\d{3,4}\s?\d{4})/; 
      const phoneMatch = text.match(phoneRegex);
      const phone = phoneMatch ? phoneMatch[0] : null;

      // Extract Name (This is tricky without specific selectors, looking for "ADMINISTRADOR" context if possible, or taking the first line/title)
      // Based on previous dump, name seemed to be in uppercase. Let's try to find a pattern or use a heuristic.
      // Heuristic: Look for lines that look like names (uppercase, multiple words) before the email?
      // For now, let's grab the title or h1 if available, or just return null and let user fill it.
      const h1 = document.querySelector('h1');
      const name = h1 ? h1.innerText : "Nombre no encontrado"; // Placeholder

      // Try to find specific label "Nombre:"
      // const nameLabel = Array.from(document.querySelectorAll('*')).find(el => el.innerText.includes('Nombre:'));
      // const name = nameLabel ? nameLabel.nextElementSibling?.innerText : null;


      return {
        name,
        email,
        phone,
        url: window.location.href,
        scrapedAt: new Date().toISOString()
      };
    });

    await browser.close();

    return NextResponse.json(data);

  } catch (error) {
    console.error('Scraping error:', error);
    return NextResponse.json({ error: 'Failed to scrape data' }, { status: 500 });
  }
}
