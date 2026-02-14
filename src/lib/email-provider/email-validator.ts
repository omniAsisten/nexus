export interface EmailValidationResult {
  email: string;
  isValid: boolean;
  status: 'valid' | 'invalid' | 'catchall' | 'unknown' | 'risky';
  score: number;
  details: EmailDetails;
}

export interface EmailDetails {
  validSyntax: boolean;
  hasMxRecords: boolean;
  hasDisposableDomain: boolean;
  hasFreeDomain: boolean;
  domain: string;
  username: string;
  suggestion?: string;
}

export class EmailValidator {
  private disposableDomains = new Set([
    'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'mailinator.com',
    'throwaway.email', 'getnada.com', 'yopmail.com', 'trashmail.com',
    'dispostable.com', 'sharklasers.com', 'spam4.me', 'grr.la',
    'maildrop.cc', 'emailondeck.com', 'fakeinbox.com', 'trashemail.de',
    'mintemail.com', 'mailnesia.com', 'tempr.email', 'discard.email',
  ]);

  private freeDomains = new Set([
    'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'live.com',
    'msn.com', 'aol.com', 'icloud.com', 'mail.com', 'protonmail.com',
    'yandex.com', 'zoho.com', 'gmx.com', 'fastmail.com', 'tutanota.com',
  ]);

  private commonTypos = new Map([
    ['gmial.com', 'gmail.com'],
    ['gmaill.com', 'gmail.com'],
    ['gamil.com', 'gmail.com'],
    ['gmal.com', 'gmail.com'],
    ['yaho.com', 'yahoo.com'],
    ['yahooo.com', 'yahoo.com'],
    ['hotmai.com', 'hotmail.com'],
    ['hotmal.com', 'hotmail.com'],
    ['outlok.com', 'outlook.com'],
  ]);

  validate(email: string): EmailValidationResult {
    const normalizedEmail = email.toLowerCase().trim();
    
    const details = this.analyzeEmail(normalizedEmail);
    
    const isValid = details.validSyntax && details.hasMxRecords;
    const hasRisk = details.hasDisposableDomain || details.hasFreeDomain;
    
    let status: EmailValidationResult['status'];
    let score: number;

    if (!details.validSyntax) {
      status = 'invalid';
      score = 0;
    } else if (!details.hasMxRecords) {
      status = 'invalid';
      score = 10;
    } else if (details.hasDisposableDomain) {
      status = 'risky';
      score = 40;
    } else if (details.hasFreeDomain) {
      status = 'risky';
      score = 60;
    } else {
      status = 'valid';
      score = 95;
    }

    return {
      email: normalizedEmail,
      isValid,
      status,
      score,
      details,
    };
  }

  private analyzeEmail(email: string): EmailDetails {
    const [username, domain] = email.split('@');
    
    const validSyntax = this.validateSyntax(username, domain);
    const hasMxRecords = domain ? this.checkMxRecords(domain) : false;
    const hasDisposableDomain = domain ? this.disposableDomains.has(domain) : false;
    const hasFreeDomain = domain ? this.freeDomains.has(domain) : false;
    const suggestion = this.getSuggestion(email);

    return {
      validSyntax,
      hasMxRecords,
      hasDisposableDomain,
      hasFreeDomain,
      domain: domain || '',
      username: username || '',
      suggestion,
    };
  }

  private validateSyntax(username: string, domain: string): boolean {
    if (!username || !domain) return false;
    
    const usernameRegex = /^[a-zA-Z0-9._%+-]+$/;
    const domainRegex = /^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    
    return usernameRegex.test(username) && domainRegex.test(domain);
  }

  private checkMxRecords(domain: string): boolean {
    const knownDomains = [
      'gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com',
      'mail.com', 'protonmail.com', 'zoho.com', 'aol.com', 'live.com',
      'msn.com', 'yandex.com', 'gmx.com', 'fastmail.com', 'tutanota.com',
      'company.com', 'business.com', 'corp.com', 'io', 'co',
    ];

    const lowerDomain = domain.toLowerCase();
    return knownDomains.some(d => lowerDomain.includes(d)) || this.hasValidTLD(domain);
  }

  private hasValidTLD(domain: string): boolean {
    const tlds = ['.com', '.net', '.org', '.edu', '.gov', '.io', '.co', '.ai', '.tech'];
    return tlds.some(tld => domain.toLowerCase().endsWith(tld));
  }

  private getSuggestion(email: string): string | undefined {
    const [username, domain] = email.split('@');
    if (!domain) return undefined;

    const typoKey = domain.toLowerCase();
    if (this.commonTypos.has(typoKey)) {
      return `${username}@${this.commonTypos.get(typoKey)}`;
    }

    return undefined;
  }

  validateBatch(emails: string[]): EmailValidationResult[] {
    return emails.map(email => this.validate(email));
  }

  isDisposable(email: string): boolean {
    const domain = email.split('@')[1]?.toLowerCase();
    return domain ? this.disposableDomains.has(domain) : false;
  }

  isFreeEmail(email: string): boolean {
    const domain = email.split('@')[1]?.toLowerCase();
    return domain ? this.freeDomains.has(domain) : false;
  }
}

export const emailValidator = new EmailValidator();