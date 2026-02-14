import puppeteer, { Browser, Page } from 'puppeteer';

export interface MapsLead {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string | null;
  website: string | null;
  rating: number | null;
  reviews: number | null;
  location: string;
  description: string | null;
  hours: string | null;
  priceLevel: string | null;
  ownerName: string | null;
  ownerUrl: string | null;
  photos: string[];
  scrapedAt: Date;
}

export class GoogleMapsScraper {
  private browser: Browser | null = null;
  private page: Page | null = null;

  async initialize(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    });
    this.page = await this.browser.newPage();
    
    await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
    await this.page.setViewport({ width: 1280, height: 800 });
  }

  async searchBusinesses(query: string, location: string, maxResults: number = 20): Promise<MapsLead[]> {
    if (!this.page) throw new Error('Scraper no inicializado');

    const leads: MapsLead[] = [];
    const searchQuery = `${query} in ${location}`;
    const searchUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}`;

    console.log(`Buscando: ${searchQuery}`);

    await this.page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 });
    
    await this.page.waitForSelector('[role="feed"]', { timeout: 15000 });

    let previousHeight = 0;
    let attempts = 0;
    const maxAttempts = 5;

    while (leads.length < maxResults && attempts < maxAttempts) {
      const currentHeight = await this.page.evaluate(() => document.body.scrollHeight);
      
      await this.page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      
      await new Promise(resolve => setTimeout(resolve, 2000));

      if (currentHeight === previousHeight) {
        attempts++;
      } else {
        attempts = 0;
      }
      previousHeight = currentHeight;

      const results = await this.page.$$('[role="feed"] > div > div');
      
      for (const result of results) {
        if (leads.length >= maxResults) break;

        try {
          const lead = await this.extractBusinessData(result);
          if (lead) {
            leads.push(lead);
          }
        } catch (e) {
          console.error('Error extrayendo negocio:', e);
        }
      }
    }

    return leads;
  }

  private async extractBusinessData(element: any): Promise<MapsLead | null> {
    try {
      const data = await element.evaluate((el: any) => {
        const nameEl = el.querySelector('h3') || el.querySelector('.fontFace');
        const name = nameEl?.textContent?.trim() || '';
        
        const categoryEl = el.querySelector('span[role="img"]')?.parentElement;
        const category = categoryEl?.textContent?.trim() || '';
        
        const ratingEl = el.querySelector('span[aria-label*="estrellas"]') || el.querySelector('.kgYHvb');
        const ratingText = ratingEl?.getAttribute('aria-label') || ratingEl?.textContent || '';
        const ratingMatch = ratingText.match(/(\d+[.,]\d+)/);
        const rating = ratingMatch ? parseFloat(ratingMatch[1].replace(',', '.')) : null;
        
        const reviewsMatch = ratingText.match(/\((\d+)\)/);
        const reviews = reviewsMatch ? parseInt(reviewsMatch[1]) : null;
        
        const addressEl = el.querySelector('[data-item-type="address"]') || el.querySelector('.W4Efsd');
        const address = addressEl?.textContent?.trim() || '';
        
        const phoneEl = el.querySelector('[data-item-type="phone"]') || el.querySelector('.W4Efsd');
        const phone = phoneEl?.textContent?.trim() || null;
        
        const websiteEl = el.querySelector('[data-item-type="website"]') || el.querySelector('a[data-link]');
        const website = websiteEl?.href || null;
        
        const linkEl = el.querySelector('a');
        const link = linkEl?.href || '';

        return {
          name,
          category,
          rating,
          reviews,
          address,
          phone,
          website,
          link
        };
      });

      if (!data.name) return null;

      let ownerName = null;
      let ownerUrl = null;
      let description = null;

      if (data.link && data.link.includes('/maps/place/')) {
        try {
          await this.page?.goto(data.link, { waitUntil: 'networkidle2', timeout: 10000 });
          await new Promise(resolve => setTimeout(resolve, 1000));

          const details = await this.page?.evaluate(() => {
            const titleEl = document.querySelector('.lMbq3b h1');
            const ownerEl = document.querySelector('[data-owner-id]') || document.querySelector('.oNwCof');
            const descEl = document.querySelector('.W4Efsd') || document.querySelector('[data-section-id="info"]');
            const hoursEl = document.querySelector('[data-hours-id]') || document.querySelector('.FGpQub');
            const priceEl = document.querySelector('.eXFKNe');
            
            return {
              ownerName: ownerEl?.textContent?.trim() || null,
              ownerUrl: ownerEl?.closest('a')?.href || null,
              description: descEl?.textContent?.trim() || null,
              hours: hoursEl?.textContent?.trim() || null,
              priceLevel: priceEl?.textContent?.trim() || null
            };
          });

          if (details) {
            ownerName = details.ownerName;
            ownerUrl = details.ownerUrl;
            description = details.description;
          }
        } catch (e) {
          console.error('Error obteniendo detalles:', e);
        }
      }

      return {
        id: this.generateId(data.name + data.address),
        name: data.name,
        category: data.category,
        address: data.address || '',
        phone: data.phone,
        website: data.website,
        rating: data.rating,
        reviews: data.reviews,
        location: '',
        description,
        hours: null,
        priceLevel: null,
        ownerName,
        ownerUrl,
        photos: [],
        scrapedAt: new Date()
      };

    } catch (error) {
      console.error('Error en extractBusinessData:', error);
      return null;
    }
  }

  private generateId(text: string): string {
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  async close(): Promise<void> {
    if (this.page) {
      await this.page.close();
      this.page = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

export const googleMapsScraper = new GoogleMapsScraper();