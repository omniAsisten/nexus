import { v4 as uuidv4 } from 'uuid';

export type WebhookEvent = 
  | 'lead.created'
  | 'lead.updated'
  | 'lead.score_changed'
  | 'lead.stage_changed'
  | 'email.sent'
  | 'email.delivered'
  | 'email.opened'
  | 'email.clicked'
  | 'email.replied'
  | 'email.bounced'
  | 'sequence.enrolled'
  | 'sequence.completed'
  | 'sequence.stopped'
  | 'enrollment.created'
  | 'enrollment.completed'
  | 'enrollment.paused'
  | 'enrollment.stopped';

export interface Webhook {
  id: string;
  name: string;
  url: string;
  events: WebhookEvent[];
  secret: string;
  enabled: boolean;
  headers?: Record<string, string>;
  retryPolicy: WebhookRetryPolicy;
  createdAt: Date;
  lastTriggeredAt?: Date;
}

export interface WebhookRetryPolicy {
  maxRetries: number;
  retryInterval: number;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  event: WebhookEvent;
  payload: any;
  status: 'pending' | 'success' | 'failed' | 'retrying';
  attempts: number;
  responseCode?: number;
  responseBody?: string;
  createdAt: Date;
  deliveredAt?: Date;
}

export interface WebhookPayload {
  event: WebhookEvent;
  timestamp: string;
  data: any;
}

export class WebhookManager {
  private webhooks: Map<string, Webhook> = new Map();
  private deliveries: Map<string, WebhookDelivery> = new Map();
  private retryQueue: Map<string, NodeJS.Timeout> = new Map();

  createWebhook(webhook: Omit<Webhook, 'id' | 'secret' | 'createdAt'>): Webhook {
    const newWebhook: Webhook = {
      ...webhook,
      id: uuidv4(),
      secret: this.generateSecret(),
      createdAt: new Date(),
    };

    this.webhooks.set(newWebhook.id, newWebhook);
    return newWebhook;
  }

  updateWebhook(id: string, updates: Partial<Webhook>): Webhook | undefined {
    const webhook = this.webhooks.get(id);
    if (!webhook) return undefined;

    const updated = { ...webhook, ...updates };
    this.webhooks.set(id, updated);
    return updated;
  }

  deleteWebhook(id: string): boolean {
    return this.webhooks.delete(id);
  }

  getWebhook(id: string): Webhook | undefined {
    return this.webhooks.get(id);
  }

  getAllWebhooks(): Webhook[] {
    return Array.from(this.webhooks.values());
  }

  getWebhooksByEvent(event: WebhookEvent): Webhook[] {
    return this.getAllWebhooks().filter(w => w.enabled && w.events.includes(event));
  }

  async trigger(event: WebhookEvent, data: any): Promise<void> {
    const webhooks = this.getWebhooksByEvent(event);
    
    for (const webhook of webhooks) {
      await this.deliverWebhook(webhook, event, data);
    }
  }

  private async deliverWebhook(webhook: Webhook, event: WebhookEvent, data: any): Promise<void> {
    const payload: WebhookPayload = {
      event,
      timestamp: new Date().toISOString(),
      data,
    };

    const delivery: WebhookDelivery = {
      id: uuidv4(),
      webhookId: webhook.id,
      event,
      payload,
      status: 'pending',
      attempts: 0,
      createdAt: new Date(),
    };

    this.deliveries.set(delivery.id, delivery);

    try {
      const signature = this.generateSignature(payload, webhook.secret);
      
      const response = await fetch(webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Event': event,
          ...webhook.headers,
        },
        body: JSON.stringify(payload),
      });

      delivery.status = response.ok ? 'success' : 'failed';
      delivery.responseCode = response.status;
      delivery.responseBody = await response.text();
      delivery.deliveredAt = new Date();

      const webhookRecord = this.webhooks.get(webhook.id);
      if (webhookRecord) {
        webhookRecord.lastTriggeredAt = new Date();
        this.webhooks.set(webhook.id, webhookRecord);
      }

      if (!response.ok && delivery.attempts < webhook.retryPolicy.maxRetries) {
        this.scheduleRetry(webhook, delivery, event, data);
      }

    } catch (error) {
      delivery.status = 'failed';
      delivery.responseBody = String(error);

      if (delivery.attempts < webhook.retryPolicy.maxRetries) {
        this.scheduleRetry(webhook, delivery, event, data);
      }
    }

    this.deliveries.set(delivery.id, delivery);
  }

  private scheduleRetry(webhook: Webhook, delivery: WebhookDelivery, event: WebhookEvent, data: any): void {
    const retryKey = delivery.id;
    
    if (this.retryQueue.has(retryKey)) {
      clearTimeout(this.retryQueue.get(retryKey));
    }

    const timeout = setTimeout(async () => {
      delivery.attempts++;
      delivery.status = 'retrying';
      this.deliveries.set(delivery.id, delivery);
      
      await this.deliverWebhook(webhook, event, data);
      this.retryQueue.delete(retryKey);
    }, webhook.retryPolicy.retryInterval * 1000);

    this.retryQueue.set(retryKey, timeout);
  }

  private generateSecret(): string {
    return `whsec_${uuidv4().replace(/-/g, '')}`;
  }

  private generateSignature(payload: WebhookPayload, secret: string): string {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const msgData = encoder.encode(JSON.stringify(payload));
    
    let hash = 0;
    for (let i = 0; i < msgData.length; i++) {
      hash = ((hash << 5) - hash) + msgData[i];
      hash = hash & hash;
    }
    
    return `sha256=${hash.toString(16)}${secret.slice(0, 8)}`;
  }

  getDeliveries(webhookId?: string): WebhookDelivery[] {
    const all = Array.from(this.deliveries.values());
    if (webhookId) {
      return all.filter(d => d.webhookId === webhookId);
    }
    return all;
  }

  getDelivery(id: string): WebhookDelivery | undefined {
    return this.deliveries.get(id);
  }

  getWebhookStats(webhookId: string) {
    const deliveries = this.getDeliveries(webhookId);
    
    return {
      total: deliveries.length,
      success: deliveries.filter(d => d.status === 'success').length,
      failed: deliveries.filter(d => d.status === 'failed').length,
      pending: deliveries.filter(d => d.status === 'pending' || d.status === 'retrying').length,
      successRate: deliveries.length > 0 
        ? (deliveries.filter(d => d.status === 'success').length / deliveries.length) * 100 
        : 0,
    };
  }

  retryDelivery(deliveryId: string): WebhookDelivery | undefined {
    const delivery = this.deliveries.get(deliveryId);
    if (!delivery) return undefined;

    const webhook = this.webhooks.get(delivery.webhookId);
    if (!webhook) return undefined;

    delivery.attempts = 0;
    delivery.status = 'pending';
    this.deliveries.set(deliveryId, delivery);

    this.deliverWebhook(webhook, delivery.event, delivery.payload);
    return delivery;
  }
}

export const webhookManager = new WebhookManager();

export const WEBHOOK_EVENT_LABELS: Record<WebhookEvent, string> = {
  'lead.created': 'Lead Creado',
  'lead.updated': 'Lead Actualizado',
  'lead.score_changed': 'Cambio de Score',
  'lead.stage_changed': 'Cambio de Etapa',
  'email.sent': 'Email Enviado',
  'email.delivered': 'Email Entregado',
  'email.opened': 'Email Abierto',
  'email.clicked': 'Email Clickeado',
  'email.replied': 'Email Respondido',
  'email.bounced': 'Email Rebotado',
  'sequence.enrolled': 'Secuencia Iniciada',
  'sequence.completed': 'Secuencia Completada',
  'sequence.stopped': 'Secuencia Detenida',
  'enrollment.created': 'Enrollment Creado',
  'enrollment.completed': 'Enrollment Completado',
  'enrollment.paused': 'Enrollment Pausado',
  'enrollment.stopped': 'Enrollment Detenido',
};