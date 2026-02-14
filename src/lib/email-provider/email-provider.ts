export interface EmailProviderConfig {
  provider: 'sendgrid' | 'mailgun' | 'smtp' | 'resend';
  apiKey?: string;
  domain?: string;
  fromEmail: string;
  fromName: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
}

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  body: string;
  html?: string;
  from?: string;
  replyTo?: string;
  attachments?: Attachment[];
  categories?: string[];
  customArgs?: Record<string, string>;
}

export interface Attachment {
  content: string;
  filename: string;
  type: string;
  disposition?: string;
}

export interface EmailDeliveryResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface EmailStats {
  sent: number;
  delivered: number;
  bounced: number;
  opened: number;
  clicked: number;
  unsubscribed: number;
}

export class SendGridProvider {
  private apiKey: string;
  private fromEmail: string;
  private fromName: string;

  constructor(config: { apiKey: string; fromEmail: string; fromName: string }) {
    this.apiKey = config.apiKey;
    this.fromEmail = config.fromEmail;
    this.fromName = config.fromName;
  }

  async send(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    const recipients = Array.isArray(options.to) ? options.to : [options.to];
    
    const personalizations = recipients.map(to => ({
      to: [{ email: to }],
      ...(options.customArgs && { custom_args: options.customArgs }),
    }));

    const payload = {
      personalizations,
      from: { email: this.fromEmail, name: this.fromName },
      subject: options.subject,
      content: [
        { type: 'text/plain', value: options.body },
        ...(options.html ? [{ type: 'text/html', value: options.html }] : []),
      ],
      ...(options.replyTo && { reply_to: { email: options.replyTo } }),
      ...(options.categories && { categories: options.categories }),
      ...(options.attachments && {
        attachments: options.attachments.map(att => ({
          content: att.content,
          filename: att.filename,
          type: att.type,
          disposition: att.disposition || 'attachment',
        })),
      }),
    };

    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const messageId = response.headers.get('x-message-id') || `sg_${Date.now()}`;
        return { success: true, messageId };
      }

      const error = await response.text();
      return { success: false, error: error || 'Failed to send email' };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  async sendBatch(emails: SendEmailOptions[]): Promise<EmailDeliveryResult[]> {
    return Promise.all(emails.map(email => this.send(email)));
  }

  async getStats(startDate: string, endDateDate: string): Promise<EmailStats> {
    try {
      const url = `https://api.sendgrid.com/v3/stats/global?start_date=${startDate}&end_date=${endDateDate}`;
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch stats');
      }

      const data = await response.json();
      
      return {
        sent: data[0]?.stats?.[0]?.metrics?.requests || 0,
        delivered: data[0]?.stats?.[0]?.metrics?.delivered || 0,
        bounced: data[0]?.stats?.[0]?.metrics?.bounce || 0,
        opened: data[0]?.stats?.[0]?.metrics?.unique_open || 0,
        clicked: data[0]?.stats?.[0]?.metrics?.unique_click || 0,
        unsubscribed: data[0]?.stats?.[0]?.metrics?.unsubscribe || 0,
      };
    } catch {
      return { sent: 0, delivered: 0, bounced: 0, opened: 0, clicked: 0, unsubscribed: 0 };
    }
  }
}

export class MailgunProvider {
  private apiKey: string;
  private domain: string;
  private fromEmail: string;
  private fromName: string;

  constructor(config: { apiKey: string; domain: string; fromEmail: string; fromName: string }) {
    this.apiKey = config.apiKey;
    this.domain = config.domain;
    this.fromEmail = config.fromEmail;
    this.fromName = config.fromName;
  }

  async send(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    const recipients = Array.isArray(options.to) ? options.to.join(',') : options.to;

    const formData = new URLSearchParams();
    formData.append('from', `${this.fromName} <${this.fromEmail}>`);
    formData.append('to', recipients);
    formData.append('subject', options.subject);
    formData.append('text', options.body);
    if (options.html) formData.append('html', options.html);
    if (options.replyTo) formData.append('h:Reply-To', options.replyTo);

    try {
      const response = await fetch(
        `https://api.mailgun.net/v3/${this.domain}/messages`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Basic ${btoa(`api:${this.apiKey}`)}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formData,
        }
      );

      if (response.ok) {
        const data = await response.json();
        return { success: true, messageId: data.id };
      }

      const error = await response.text();
      return { success: false, error };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }
}

import { Resend } from 'resend';

export class ResendProvider {
  private resend: Resend;
  private fromEmail: string;
  private fromName: string;

  constructor(config: { apiKey: string; fromEmail: string; fromName: string }) {
    this.resend = new Resend(config.apiKey);
    this.fromEmail = config.fromEmail;
    this.fromName = config.fromName;
  }

  async send(options: SendEmailOptions): Promise<EmailDeliveryResult> {
    try {
      const { data, error } = await this.resend.emails.send({
        from: `${this.fromName} <${this.fromEmail}>`,
        to: options.to,
        subject: options.subject,
        html: options.html || options.body,
        text: options.body, // Resend supports both, good to have fallback
        replyTo: options.replyTo,
        attachments: options.attachments?.map(att => ({
          filename: att.filename,
          content: Buffer.from(att.content).toString('base64'), // Resend expects buffer or string, usually base64 for content
        })),
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true, messageId: data?.id };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }
}

export class EmailProviderFactory {
  static create(config: EmailProviderConfig): SendGridProvider | MailgunProvider | ResendProvider | null {
    switch (config.provider) {
      case 'sendgrid':
        if (!config.apiKey) return null;
        return new SendGridProvider({
          apiKey: config.apiKey,
          fromEmail: config.fromEmail,
          fromName: config.fromName,
        });

      case 'mailgun':
        if (!config.apiKey || !config.domain) return null;
        return new MailgunProvider({
          apiKey: config.apiKey,
          domain: config.domain,
          fromEmail: config.fromEmail,
          fromName: config.fromName,
        });
        
      case 'resend': // Add Resend case
         if (!config.apiKey) return null;
         return new ResendProvider({
            apiKey: config.apiKey,
            fromEmail: config.fromEmail,
            fromName: config.fromName,
         });

      default:
        return null;
    }
  }
}