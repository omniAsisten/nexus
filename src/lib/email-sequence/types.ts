export type EmailStage = 'lead' | 'prospect' | 'opportunity' | 'customer';
export type EmailStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'replied' | 'bounced' | 'failed';
export type SequenceStatus = 'draft' | 'active' | 'paused' | 'completed' | 'cancelled';

export interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
  stage: EmailStage;
  variables: TemplateVariable[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TemplateVariable {
  name: string;
  type: 'text' | 'number' | 'date' | 'select';
  required: boolean;
  defaultValue?: string;
  options?: string[];
}

export interface EmailSequence {
  id: string;
  name: string;
  description: string;
  stage: EmailStage;
  emails: SequenceEmail[];
  trigger: SequenceTrigger;
  status: SequenceStatus;
  settings: SequenceSettings;
  createdAt: Date;
  updatedAt: Date;
}

export interface SequenceEmail {
  id: string;
  templateId: string;
  template?: EmailTemplate;
  order: number;
  delayDays: number;
  delayHours: number;
  subject: string;
  body: string;
  conditions?: EmailCondition[];
}

export interface EmailCondition {
  field: 'previous_email_opened' | 'previous_email_clicked' | 'previous_email_replied' | 'days_since_last_email';
  operator: 'equals' | 'not_equals' | 'greater_than' | 'less_than';
  value: string | number;
}

export interface SequenceTrigger {
  type: 'manual' | 'lead_score' | 'stage_change' | 'new_lead' | 'custom_field';
  conditions?: TriggerCondition[];
}

export interface TriggerCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than';
  value: string | number;
}

export interface SequenceSettings {
  sendTime: 'immediately' | 'business_hours' | 'specific_time';
  specificTime?: string;
  timezone: string;
  maxEmailsPerDay: number;
  skipWeekends: boolean;
  replyDetection: boolean;
  unsubscribeHandling: 'unsubscribe' | 'pause' | 'ignore';
}

export interface SequenceEnrollment {
  id: string;
  sequenceId: string;
  leadId: string;
  leadEmail: string;
  leadName: string;
  company: string;
  currentEmailIndex: number;
  status: 'active' | 'completed' | 'paused' | 'stopped';
  enrolledAt: Date;
  lastEmailAt?: Date;
  nextEmailAt?: Date;
  completedAt?: Date;
  metadata: Record<string, any>;
}

export interface SentEmail {
  id: string;
  enrollmentId: string;
  sequenceEmailId: string;
  leadId: string;
  leadEmail: string;
  subject: string;
  body: string;
  status: EmailStatus;
  sentAt: Date;
  deliveredAt?: Date;
  openedAt?: Date;
  clickedAt?: Date;
  repliedAt?: Date;
  bounceReason?: string;
  metadata: Record<string, any>;
}

export interface SequenceAnalytics {
  sequenceId: string;
  totalEnrolled: number;
  activeEnrollments: number;
  completedEnrollments: number;
  stoppedEnrollments: number;
  totalEmailsSent: number;
  totalDelivered: number;
  totalOpened: number;
  totalClicked: number;
  totalReplied: number;
  openRate: number;
  clickRate: number;
  replyRate: number;
  bounceRate: number;
  conversionRate: number;
  avgResponseTime: number;
  periodStart: Date;
  periodEnd: Date;
}

export const DEFAULT_TEMPLATE_VARIABLES: TemplateVariable[] = [
  { name: 'first_name', type: 'text', required: true, defaultValue: 'there' },
  { name: 'last_name', type: 'text', required: false },
  { name: 'company_name', type: 'text', required: true },
  { name: 'job_title', type: 'text', required: false },
  { name: 'sender_name', type: 'text', required: true },
  { name: 'sender_title', type: 'text', required: false },
  { name: 'meeting_link', type: 'text', required: false },
  { name: 'company_website', type: 'text', required: false },
];

export const STAGE_LABELS: Record<EmailStage, string> = {
  lead: 'Lead',
  prospect: 'Prospecto',
  opportunity: 'Oportunidad',
  customer: 'Cliente',
};

export const STAGE_COLORS: Record<EmailStage, string> = {
  lead: 'blue',
  prospect: 'yellow',
  opportunity: 'orange',
  customer: 'green',
};