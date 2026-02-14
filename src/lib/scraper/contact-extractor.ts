import { JobLead } from './linkedin-scraper';

export interface ContactInfo {
  email?: string;
  phone?: string;
  linkedinProfile?: string;
  name?: string;
  title?: string;
  company?: string;
  confidence: number;
}

export class ContactExtractor {
  private emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  private phoneRegex = /(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})/g;
  
  extractContactsFromDescription(description: string): ContactInfo[] {
    const contacts: ContactInfo[] = [];
    
    const emails = this.extractEmails(description);
    const phones = this.extractPhones(description);
    
    if (emails.length > 0) {
      contacts.push(...emails.map(email => ({
        email,
        confidence: 0.9
      })));
    }
    
    if (phones.length > 0) {
      contacts.push(...phones.map(phone => ({
        phone,
        confidence: 0.7
      })));
    }
    
    return contacts;
  }

  extractRecruiterInfo(recruiterName?: string, recruiterTitle?: string, recruiterProfile?: string): ContactInfo[] {
    const contacts: ContactInfo[] = [];
    
    if (recruiterName) {
      contacts.push({
        name: recruiterName,
        title: recruiterTitle,
        linkedinProfile: recruiterProfile,
        confidence: 0.95
      });
    }
    
    return contacts;
  }

  findCompanyContacts(companyName: string, jobTitle: string): ContactInfo[] {
    const contacts: ContactInfo[] = [];
    
    const hrKeywords = ['hr', 'human resources', 'recruiter', 'talent acquisition', 'hiring manager', 'people'];
    const isHRRelated = hrKeywords.some(keyword => 
      jobTitle.toLowerCase().includes(keyword)
    );
    
    if (isHRRelated) {
      contacts.push({
        name: `HR Department at ${companyName}`,
        title: 'Human Resources',
        company: companyName,
        confidence: 0.6
      });
    }
    
    return contacts;
  }

  enrichLeadWithContacts(lead: JobLead): JobLead {
    const allContacts: ContactInfo[] = [];
    
    if (lead.description) {
      const descriptionContacts = this.extractContactsFromDescription(lead.description);
      allContacts.push(...descriptionContacts);
    }
    
    const recruiterContacts = this.extractRecruiterInfo(
      lead.recruiterName,
      lead.recruiterTitle,
      lead.recruiterProfile
    );
    allContacts.push(...recruiterContacts);
    
    const companyContacts = this.findCompanyContacts(lead.company, lead.title);
    allContacts.push(...companyContacts);
    
    const bestContact = this.selectBestContact(allContacts);
    
    return {
      ...lead,
      contactEmail: bestContact.email,
      recruiterName: bestContact.name || lead.recruiterName,
      recruiterTitle: bestContact.title || lead.recruiterTitle,
      recruiterProfile: bestContact.linkedinProfile || lead.recruiterProfile
    };
  }

  private selectBestContact(contacts: ContactInfo[]): ContactInfo {
    if (contacts.length === 0) return { confidence: 0 };
    
    const sortedContacts = contacts.sort((a, b) => b.confidence - a.confidence);
    return sortedContacts[0];
  }

  private extractEmails(text: string): string[] {
    const matches = text.match(this.emailRegex);
    return matches ? [...new Set(matches)] : [];
  }

  private extractPhones(text: string): string[] {
    const matches = text.match(this.phoneRegex);
    return matches ? [...new Set(matches)] : [];
  }

  validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  formatPhoneNumber(phone: string): string {
    const cleaned = phone.replace(/\D/g, '');
    if (cleaned.length === 10) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    } else if (cleaned.length === 11 && cleaned.startsWith('1')) {
      return `+1 (${cleaned.slice(1, 4)}) ${cleaned.slice(4, 7)}-${cleaned.slice(7)}`;
    }
    return phone;
  }
}

export const contactExtractor = new ContactExtractor();