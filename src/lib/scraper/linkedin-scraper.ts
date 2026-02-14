import puppeteer, { Browser, Page } from 'puppeteer';
import * as cheerio from 'cheerio';

export interface JobLead {
  id: string;
  title: string;
  company: string;
  location: string;
  postedDate: string;
  jobUrl: string;
  companyName: string;
  companySize?: string;
  industry?: string;
  hqLocation?: string;
  recruiterName?: string;
  recruiterTitle?: string;
  recruiterProfile?: string;
  contactEmail?: string;
  description?: string;
  requirements?: string[];
  scrapedAt: Date;
}

export class LinkedInJobScraper {
  private browser: Browser | null = null;
  private page: Page | null = null;

  async initialize(): Promise<void> {
    this.browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    this.page = await this.browser.newPage();
    
    await this.page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36');
    await this.page.setViewport({ width: 1280, height: 800 });
  }

  async scrapeJobs(searchQuery: string, location: string = '', maxJobs: number = 50): Promise<JobLead[]> {
    if (!this.page) throw new Error('Scraper not initialized');

    const leads: JobLead[] = [];
    const searchUrl = this.buildSearchUrl(searchQuery, location);
    
    await this.page.goto(searchUrl, { waitUntil: 'networkidle2' });
    
    await this.page.waitForSelector('.jobs-search__results-list', { timeout: 10000 });
    
    let jobCount = 0;
    let previousHeight = 0;
    
    while (jobCount < maxJobs) {
      await this.page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const currentHeight = await this.page.evaluate(() => document.body.scrollHeight);
      if (currentHeight === previousHeight) break;
      previousHeight = currentHeight;
      
      const jobCards = await this.page.$$('.job-card-container');
      for (let i = jobCount; i < Math.min(jobCards.length, maxJobs); i++) {
        try {
          const lead = await this.extractJobData(jobCards[i]);
          if (lead) {
            leads.push(lead);
            jobCount++;
          }
        } catch (error) {
          console.error('Error extracting job data:', error);
        }
      }
    }

    return leads;
  }

  private buildSearchUrl(searchQuery: string, location: string): string {
    const baseUrl = 'https://www.linkedin.com/jobs/search/';
    const params = new URLSearchParams({
      keywords: searchQuery,
      location: location,
      f_TPR: 'r86400',
      sortBy: 'DD'
    });
    return `${baseUrl}?${params.toString()}`;
  }

  private async extractJobData(jobCard: any): Promise<JobLead | null> {
    try {
      const jobInfo = await jobCard.evaluate((card: any) => {
        const titleEl = card.querySelector('.job-card-list__title');
        const companyEl = card.querySelector('.job-card-container__company-name');
        const locationEl = card.querySelector('.job-card-container__metadata-item');
        const postedEl = card.querySelector('.job-card-container__footer-job-state');
        const linkEl = card.querySelector('a.job-card-container__link');
        
        return {
          title: titleEl?.textContent?.trim() || '',
          company: companyEl?.textContent?.trim() || '',
          location: locationEl?.textContent?.trim() || '',
          postedDate: postedEl?.textContent?.trim() || '',
          jobUrl: (linkEl as HTMLAnchorElement)?.href || ''
        };
      });

      if (!jobInfo.title || !jobInfo.company) return null;

      const detailedInfo = await this.getJobDetails(jobInfo.jobUrl);
      
      return {
        id: this.generateId(jobInfo.jobUrl),
        ...jobInfo,
        ...detailedInfo,
        scrapedAt: new Date()
      };
    } catch (error) {
      console.error('Error in extractJobData:', error);
      return null;
    }
  }

  private async getJobDetails(jobUrl: string): Promise<Partial<JobLead>> {
    if (!this.page) return {};

    try {
      await this.page.goto(jobUrl, { waitUntil: 'networkidle2' });
      
      const details = await this.page.evaluate(() => {
        const descriptionEl = document.querySelector('.description__text');
        const recruiterNameEl = document.querySelector('.hirer-card__hirer-information .ember-view h3');
        const recruiterTitleEl = document.querySelector('.hirer-card__hirer-information .mt1');
        const recruiterProfileEl = document.querySelector('.hirer-card__link a');
        
        const requirements: string[] = [];
        const requirementsEls = document.querySelectorAll('.description__li');
        requirementsEls.forEach(el => {
          const text = el.textContent?.trim();
          if (text) requirements.push(text);
        });

        return {
          description: descriptionEl?.textContent?.trim() || '',
          recruiterName: recruiterNameEl?.textContent?.trim() || '',
          recruiterTitle: recruiterTitleEl?.textContent?.trim() || '',
          recruiterProfile: (recruiterProfileEl as HTMLAnchorElement)?.href || '',
          requirements
        };
      });

      const companyInfo = await this.getCompanyInfo();

      return {
        ...details,
        ...companyInfo
      };
    } catch (error) {
      console.error('Error getting job details:', error);
      return {};
    }
  }

  private async getCompanyInfo(): Promise<Partial<JobLead>> {
    if (!this.page) return {};

    try {
      const companyInfo = await this.page.evaluate(() => {
        const companySizeEl = document.querySelector('[data-test-id="company-size"]');
        const industryEl = document.querySelector('[data-test-id="industry"]');
        const hqLocationEl = document.querySelector('[data-test-id="headquarters"]');
        
        return {
          companySize: companySizeEl?.textContent?.trim() || '',
          industry: industryEl?.textContent?.trim() || '',
          hqLocation: hqLocationEl?.textContent?.trim() || ''
        };
      });

      return companyInfo;
    } catch (error) {
      console.error('Error getting company info:', error);
      return {};
    }
  }

  private generateId(url: string): string {
    return Buffer.from(url).toString('base64').replace(/[^a-zA-Z0-9]/g, '').substring(0, 16);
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

export const linkedInScraper = new LinkedInJobScraper();