import { Pool } from 'pg';
import { JobLead } from '../scraper/linkedin-scraper';

export interface LeadStorage {
  saveLeads(leads: JobLead[]): Promise<void>;
  getLeads(filters?: LeadFilters): Promise<JobLead[]>;
  deleteLead(id: string): Promise<void>;
  exportLeads(format: 'csv' | 'json'): Promise<string>;
}

export interface LeadFilters {
  company?: string;
  location?: string;
  postedAfter?: Date;
  hasContact?: boolean;
}

export class PostgreSQLLeadStorage implements LeadStorage {
  private pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  async initialize(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS job_leads (
        id VARCHAR(16) PRIMARY KEY,
        title VARCHAR(500) NOT NULL,
        company VARCHAR(500) NOT NULL,
        location VARCHAR(500),
        posted_date VARCHAR(100),
        job_url TEXT,
        company_name VARCHAR(500),
        company_size VARCHAR(100),
        industry VARCHAR(200),
        hq_location VARCHAR(500),
        recruiter_name VARCHAR(500),
        recruiter_title VARCHAR(500),
        recruiter_profile TEXT,
        contact_email VARCHAR(500),
        description TEXT,
        requirements TEXT[],
        scraped_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    await this.pool.query(`
      CREATE INDEX IF NOT EXISTS idx_job_leads_company ON job_leads(company);
      CREATE INDEX IF NOT EXISTS idx_job_leads_location ON job_leads(location);
      CREATE INDEX IF NOT EXISTS idx_job_leads_scraped_at ON job_leads(scraped_at);
      CREATE INDEX IF NOT EXISTS idx_job_leads_contact_email ON job_leads(contact_email);
    `);
  }

  async saveLeads(leads: JobLead[]): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      for (const lead of leads) {
        await client.query(`
          INSERT INTO job_leads (
            id, title, company, location, posted_date, job_url,
            company_name, company_size, industry, hq_location,
            recruiter_name, recruiter_title, recruiter_profile,
            contact_email, description, requirements, scraped_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
            $11, $12, $13, $14, $15, $16, $17
          )
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            company = EXCLUDED.company,
            location = EXCLUDED.location,
            posted_date = EXCLUDED.posted_date,
            job_url = EXCLUDED.job_url,
            company_name = EXCLUDED.company_name,
            company_size = EXCLUDED.company_size,
            industry = EXCLUDED.industry,
            hq_location = EXCLUDED.hq_location,
            recruiter_name = EXCLUDED.recruiter_name,
            recruiter_title = EXCLUDED.recruiter_title,
            recruiter_profile = EXCLUDED.recruiter_profile,
            contact_email = EXCLUDED.contact_email,
            description = EXCLUDED.description,
            requirements = EXCLUDED.requirements,
            scraped_at = EXCLUDED.scraped_at
        `, [
          lead.id, lead.title, lead.company, lead.location, lead.postedDate,
          lead.jobUrl, lead.companyName, lead.companySize, lead.industry,
          lead.hqLocation, lead.recruiterName, lead.recruiterTitle,
          lead.recruiterProfile, lead.contactEmail, lead.description,
          lead.requirements, lead.scrapedAt
        ]);
      }

      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getLeads(filters?: LeadFilters): Promise<JobLead[]> {
    let query = 'SELECT * FROM job_leads WHERE 1=1';
    const params: any[] = [];
    let paramIndex = 1;

    if (filters?.company) {
      query += ` AND company ILIKE $${paramIndex}`;
      params.push(`%${filters.company}%`);
      paramIndex++;
    }

    if (filters?.location) {
      query += ` AND location ILIKE $${paramIndex}`;
      params.push(`%${filters.location}%`);
      paramIndex++;
    }

    if (filters?.postedAfter) {
      query += ` AND scraped_at >= $${paramIndex}`;
      params.push(filters.postedAfter);
      paramIndex++;
    }

    if (filters?.hasContact) {
      query += ` AND (contact_email IS NOT NULL OR recruiter_name IS NOT NULL)`;
    }

    query += ' ORDER BY scraped_at DESC';

    const result = await this.pool.query(query, params);
    
    return result.rows.map(row => ({
      id: row.id,
      title: row.title,
      company: row.company,
      location: row.location,
      postedDate: row.posted_date,
      jobUrl: row.job_url,
      companyName: row.company_name,
      companySize: row.company_size,
      industry: row.industry,
      hqLocation: row.hq_location,
      recruiterName: row.recruiter_name,
      recruiterTitle: row.recruiter_title,
      recruiterProfile: row.recruiter_profile,
      contactEmail: row.contact_email,
      description: row.description,
      requirements: row.requirements,
      scrapedAt: new Date(row.scraped_at)
    }));
  }

  async deleteLead(id: string): Promise<void> {
    await this.pool.query('DELETE FROM job_leads WHERE id = $1', [id]);
  }

  async exportLeads(format: 'csv' | 'json'): Promise<string> {
    const leads = await this.getLeads();

    if (format === 'json') {
      return JSON.stringify(leads, null, 2);
    }

    const headers = [
      'ID', 'Title', 'Company', 'Location', 'Posted Date',
      'Company Size', 'Industry', 'Recruiter Name', 'Recruiter Title',
      'Contact Email', 'Job URL', 'Scraped At'
    ];

    const csvRows = [headers.join(',')];

    for (const lead of leads) {
      const row = [
        lead.id,
        `"${lead.title.replace(/"/g, '""')}"`,
        `"${lead.company.replace(/"/g, '""')}"`,
        `"${lead.location.replace(/"/g, '""')}"`,
        `"${lead.postedDate.replace(/"/g, '""')}"`,
        `"${(lead.companySize || '').replace(/"/g, '""')}"`,
        `"${(lead.industry || '').replace(/"/g, '""')}"`,
        `"${(lead.recruiterName || '').replace(/"/g, '""')}"`,
        `"${(lead.recruiterTitle || '').replace(/"/g, '""')}"`,
        `"${(lead.contactEmail || '').replace(/"/g, '""')}"`,
        lead.jobUrl,
        lead.scrapedAt.toISOString()
      ];
      csvRows.push(row.join(','));
    }

    return csvRows.join('\n');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export class InMemoryLeadStorage implements LeadStorage {
  private leads: Map<string, JobLead> = new Map();

  async saveLeads(leads: JobLead[]): Promise<void> {
    leads.forEach(lead => {
      this.leads.set(lead.id, lead);
    });
  }

  async getLeads(filters?: LeadFilters): Promise<JobLead[]> {
    let leads = Array.from(this.leads.values());

    if (filters?.company) {
      leads = leads.filter(lead => 
        lead.company.toLowerCase().includes(filters.company!.toLowerCase())
      );
    }

    if (filters?.location) {
      leads = leads.filter(lead => 
        lead.location.toLowerCase().includes(filters.location!.toLowerCase())
      );
    }

    if (filters?.postedAfter) {
      leads = leads.filter(lead => lead.scrapedAt >= filters.postedAfter!);
    }

    if (filters?.hasContact) {
      leads = leads.filter(lead => 
        lead.contactEmail || lead.recruiterName
      );
    }

    return leads.sort((a, b) => b.scrapedAt.getTime() - a.scrapedAt.getTime());
  }

  async deleteLead(id: string): Promise<void> {
    this.leads.delete(id);
  }

  async exportLeads(format: 'csv' | 'json'): Promise<string> {
    const leads = await this.getLeads();

    if (format === 'json') {
      return JSON.stringify(leads, null, 2);
    }

    const headers = ['ID', 'Title', 'Company', 'Location', 'Posted Date', 'Contact Email', 'Job URL'];
    const csvRows = [headers.join(',')];

    for (const lead of leads) {
      const row = [
        lead.id,
        `"${lead.title.replace(/"/g, '""')}"`,
        `"${lead.company.replace(/"/g, '""')}"`,
        `"${lead.location.replace(/"/g, '""')}"`,
        `"${lead.postedDate.replace(/"/g, '""')}"`,
        `"${(lead.contactEmail || '').replace(/"/g, '""')}"`,
        lead.jobUrl
      ];
      csvRows.push(row.join(','));
    }

    return csvRows.join('\n');
  }
}