import { 
  EmailSequence, 
  SequenceEnrollment, 
  SentEmail, 
  SequenceEmail, 
  EmailStage,
  SequenceSettings,
  EmailStatus 
} from './types';
import { emailTemplateEngine } from './template-engine';

export interface SequenceContext {
  leadId: string;
  leadEmail: string;
  leadName: string;
  company: string;
  jobTitle?: string;
  source?: string;
  stage: EmailStage;
  customFields: Record<string, any>;
}

export class SequenceAutomationEngine {
  private sequences: Map<string, EmailSequence> = new Map();
  private enrollments: Map<string, SequenceEnrollment> = new Map();
  private sentEmails: Map<string, SentEmail> = new Map();
  private emailProvider: EmailProvider | null = null;

  setEmailProvider(provider: EmailProvider): void {
    this.emailProvider = provider;
  }

  createSequence(sequence: Omit<EmailSequence, 'id' | 'createdAt' | 'updatedAt'>): EmailSequence {
    const newSequence: EmailSequence = {
      ...sequence,
      id: this.generateId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.sequences.set(newSequence.id, newSequence);
    return newSequence;
  }

  updateSequence(id: string, updates: Partial<EmailSequence>): EmailSequence | undefined {
    const sequence = this.sequences.get(id);
    if (!sequence) return undefined;

    const updatedSequence = {
      ...sequence,
      ...updates,
      updatedAt: new Date(),
    };
    this.sequences.set(id, updatedSequence);
    return updatedSequence;
  }

  deleteSequence(id: string): boolean {
    return this.sequences.delete(id);
  }

  getSequence(id: string): EmailSequence | undefined {
    return this.sequences.get(id);
  }

  getAllSequences(): EmailSequence[] {
    return Array.from(this.sequences.values());
  }

  getSequencesByStage(stage: EmailStage): EmailSequence[] {
    return this.getAllSequences().filter(s => s.stage === stage);
  }

  enrollLead(sequenceId: string, context: SequenceContext): SequenceEnrollment | null {
    const sequence = this.sequences.get(sequenceId);
    if (!sequence) return null;

    if (!this.validateEnrollment(sequence, context)) {
      return null;
    }

    const enrollment: SequenceEnrollment = {
      id: this.generateId(),
      sequenceId,
      leadId: context.leadId,
      leadEmail: context.leadEmail,
      leadName: context.leadName,
      company: context.company,
      currentEmailIndex: 0,
      status: 'active',
      enrolledAt: new Date(),
      nextEmailAt: this.calculateNextEmailTime(sequence.emails[0], sequence.settings),
      metadata: {
        ...context.customFields,
        jobTitle: context.jobTitle,
        source: context.source,
        originalStage: context.stage,
      },
    };

    this.enrollments.set(enrollment.id, enrollment);

    if (sequence.settings.sendTime === 'immediately') {
      this.processEnrollment(enrollment);
    }

    return enrollment;
  }

  private validateEnrollment(sequence: EmailSequence, context: SequenceContext): boolean {
    if (sequence.status !== 'active') return false;
    if (!sequence.emails.length) return false;

    const activeEnrollment = Array.from(this.enrollments.values())
      .find(e => e.sequenceId === sequence.id && e.leadId === context.leadId && e.status === 'active');

    return !activeEnrollment;
  }

  private calculateNextEmailTime(email: SequenceEmail | undefined, settings: SequenceSettings): Date | undefined {
    if (!email) return undefined;

    const now = new Date();
    let sendTime = new Date(now.getTime() + (email.delayDays * 24 * 60 * 60 * 1000) + (email.delayHours * 60 * 60 * 1000));

    if (settings.skipWeekends) {
      const day = sendTime.getDay();
      if (day === 0) sendTime.setDate(sendTime.getDate() + 1);
      if (day === 6) sendTime.setDate(sendTime.getDate() + 2);
    }

    if (settings.sendTime === 'business_hours') {
      sendTime.setHours(9, 0, 0, 0);
    } else if (settings.sendTime === 'specific_time' && settings.specificTime) {
      const [hours, minutes] = settings.specificTime.split(':').map(Number);
      sendTime.setHours(hours, minutes, 0, 0);
    }

    return sendTime;
  }

  private async processEnrollment(enrollment: SequenceEnrollment): Promise<void> {
    const sequence = this.sequences.get(enrollment.sequenceId);
    if (!sequence) return;

    const currentEmail = sequence.emails[enrollment.currentEmailIndex];
    if (!currentEmail) {
      this.completeEnrollment(enrollment);
      return;
    }

    if (!this.shouldSendEmail(enrollment, currentEmail, sequence)) {
      return;
    }

    await this.sendEmail(enrollment, currentEmail, sequence);
  }

  private shouldSendEmail(
    enrollment: SequenceEnrollment, 
    email: SequenceEmail, 
    sequence: EmailSequence
  ): boolean {
    if (!email.conditions || email.conditions.length === 0) {
      return true;
    }

    const previousEmailIndex = enrollment.currentEmailIndex - 1;
    if (previousEmailIndex < 0) return true;

    const previousSentEmail = Array.from(this.sentEmails.values())
      .find(e => e.enrollmentId === enrollment.id && e.sequenceEmailId === sequence.emails[previousEmailIndex].id);

    if (!previousSentEmail) return true;

    return email.conditions.every(condition => {
      switch (condition.field) {
        case 'previous_email_opened':
          return this.evaluateCondition(previousSentEmail.status === 'opened', condition.operator, condition.value);
        case 'previous_email_clicked':
          return this.evaluateCondition(previousSentEmail.status === 'clicked', condition.operator, condition.value);
        case 'previous_email_replied':
          return this.evaluateCondition(previousSentEmail.status === 'replied', condition.operator, condition.value);
        case 'days_since_last_email':
          const daysSince = Math.floor((Date.now() - new Date(previousSentEmail.sentAt).getTime()) / (1000 * 60 * 60 * 24));
          return this.evaluateCondition(daysSince, condition.operator, Number(condition.value));
        default:
          return true;
      }
    });
  }

  private evaluateCondition(actual: boolean | number, operator: string, expected: string | number): boolean {
    switch (operator) {
      case 'equals': return actual === expected;
      case 'not_equals': return actual !== expected;
      case 'greater_than': return Number(actual) > Number(expected);
      case 'less_than': return Number(actual) < Number(expected);
      default: return true;
    }
  }

  private async sendEmail(
    enrollment: SequenceEnrollment, 
    sequenceEmail: SequenceEmail,
    sequence: EmailSequence
  ): Promise<void> {
    const template = emailTemplateEngine.getTemplate(sequenceEmail.templateId);
    
    const variables = {
      first_name: enrollment.leadName.split(' ')[0],
      last_name: enrollment.leadName.split(' ').slice(1).join(' '),
      company_name: enrollment.company,
      job_title: enrollment.metadata.jobTitle || '',
      sender_name: 'Your Name',
      sender_title: 'Your Title',
      meeting_link: '',
      company_website: '',
      ...enrollment.metadata,
    };

    const subject = emailTemplateEngine.personalizeEmail(sequenceEmail.subject, variables);
    const body = emailTemplateEngine.personalizeEmail(sequenceEmail.body, variables);

    let emailStatus: EmailStatus = 'pending';
    let metadata = {};

    if (this.emailProvider) {
      try {
        await this.emailProvider.send({
          to: enrollment.leadEmail,
          subject,
          body,
          from: 'your-email@company.com',
        });
        emailStatus = 'sent';
      } catch (error) {
        emailStatus = 'failed';
        metadata = { error: String(error) };
      }
    }

    const sentEmail: SentEmail = {
      id: this.generateId(),
      enrollmentId: enrollment.id,
      sequenceEmailId: sequenceEmail.id,
      leadId: enrollment.leadId,
      leadEmail: enrollment.leadEmail,
      subject,
      body,
      status: emailStatus,
      sentAt: new Date(),
      metadata,
    };

    this.sentEmails.set(sentEmail.id, sentEmail);

    const enrollmentUpdates: Partial<SequenceEnrollment> = {
      lastEmailAt: new Date(),
      currentEmailIndex: enrollment.currentEmailIndex + 1,
    };

    const nextEmail = sequence.emails[enrollment.currentEmailIndex + 1];
    if (nextEmail) {
      enrollmentUpdates.nextEmailAt = this.calculateNextEmailTime(nextEmail, sequence.settings);
    } else {
      enrollmentUpdates.status = 'completed';
      enrollmentUpdates.completedAt = new Date();
    }

    this.updateEnrollment(enrollment.id, enrollmentUpdates);
  }

  updateEnrollment(id: string, updates: Partial<SequenceEnrollment>): SequenceEnrollment | undefined {
    const enrollment = this.enrollments.get(id);
    if (!enrollment) return undefined;

    const updatedEnrollment = {
      ...enrollment,
      ...updates,
    };
    this.enrollments.set(id, updatedEnrollment);
    return updatedEnrollment;
  }

  pauseEnrollment(id: string): SequenceEnrollment | undefined {
    return this.updateEnrollment(id, { status: 'paused' });
  }

  resumeEnrollment(id: string): SequenceEnrollment | undefined {
    const enrollment = this.enrollments.get(id);
    if (!enrollment || enrollment.status !== 'paused') return undefined;

    const sequence = this.sequences.get(enrollment.sequenceId);
    if (!sequence) return undefined;

    const nextEmail = sequence.emails[enrollment.currentEmailIndex];
    
    return this.updateEnrollment(id, {
      status: 'active',
      nextEmailAt: nextEmail ? this.calculateNextEmailTime(nextEmail, sequence.settings) : undefined,
    });
  }

  stopEnrollment(id: string): SequenceEnrollment | undefined {
    return this.updateEnrollment(id, { status: 'stopped' });
  }

  private completeEnrollment(enrollment: SequenceEnrollment): void {
    this.updateEnrollment(enrollment.id, {
      status: 'completed',
      completedAt: new Date(),
      nextEmailAt: undefined,
    });
  }

  getEnrollment(id: string): SequenceEnrollment | undefined {
    return this.enrollments.get(id);
  }

  getEnrollmentsByLead(leadId: string): SequenceEnrollment[] {
    return Array.from(this.enrollments.values())
      .filter(e => e.leadId === leadId);
  }

  getActiveEnrollments(): SequenceEnrollment[] {
    return Array.from(this.enrollments.values())
      .filter(e => e.status === 'active');
  }

  getPendingEmails(): Array<{ enrollment: SequenceEnrollment; sequence: EmailSequence; email: SequenceEmail }> {
    const now = new Date();
    const pending: Array<{ enrollment: SequenceEnrollment; sequence: EmailSequence; email: SequenceEmail }> = [];

    this.getActiveEnrollments().forEach(enrollment => {
      if (enrollment.nextEmailAt && new Date(enrollment.nextEmailAt) <= now) {
        const sequence = this.sequences.get(enrollment.sequenceId);
        if (!sequence) return;

        const email = sequence.emails[enrollment.currentEmailIndex];
        if (email) {
          pending.push({ enrollment, sequence, email });
        }
      }
    });

    return pending;
  }

  async processScheduledEmails(): Promise<void> {
    const pending = this.getPendingEmails();
    
    for (const item of pending) {
      await this.sendEmail(item.enrollment, item.email, item.sequence);
    }
  }

  handleEmailEvent(event: EmailEvent): void {
    const sentEmail = Array.from(this.sentEmails.values())
      .find(e => e.leadEmail === event.email && e.sequenceEmailId === event.sequenceEmailId);

    if (!sentEmail) return;

    const updates: Partial<SentEmail> = {};

    switch (event.type) {
      case 'delivered':
        updates.status = 'delivered';
        updates.deliveredAt = new Date();
        break;
      case 'opened':
        updates.status = 'opened';
        updates.openedAt = new Date();
        break;
      case 'clicked':
        updates.status = 'clicked';
        updates.clickedAt = new Date();
        break;
      case 'replied':
        updates.status = 'replied';
        updates.repliedAt = new Date();
        break;
      case 'bounced':
        updates.status = 'bounced';
        updates.bounceReason = event.reason;
        break;
    }

    this.sentEmails.set(sentEmail.id, { ...sentEmail, ...updates });

    if (event.type === 'replied' || event.type === 'clicked') {
      const enrollment = this.enrollments.get(sentEmail.enrollmentId);
      if (enrollment) {
        this.handlePositiveResponse(enrollment, event.type);
      }
    }
  }

  private handlePositiveResponse(enrollment: SequenceEnrollment, responseType: string): void {
    const sequence = this.sequences.get(enrollment.sequenceId);
    if (!sequence || !sequence.settings.replyDetection) return;

    if (responseType === 'replied') {
      this.updateEnrollment(enrollment.id, {
        metadata: {
          ...enrollment.metadata,
          responded: true,
          responseType,
          respondedAt: new Date(),
        },
      });
    }
  }

  getSequenceAnalytics(sequenceId: string): SequenceAnalyticsData {
    const sequence = this.sequences.get(sequenceId);
    if (!sequence) throw new Error('Sequence not found');

    const enrollments = Array.from(this.enrollments.values())
      .filter(e => e.sequenceId === sequenceId);

    const sentEmails = Array.from(this.sentEmails.values())
      .filter(e => enrollments.some(en => en.id === e.enrollmentId));

    const total = sentEmails.length;
    const delivered = sentEmails.filter(e => ['delivered', 'opened', 'clicked', 'replied'].includes(e.status)).length;
    const opened = sentEmails.filter(e => ['opened', 'clicked', 'replied'].includes(e.status)).length;
    const clicked = sentEmails.filter(e => ['clicked', 'replied'].includes(e.status)).length;
    const replied = sentEmails.filter(e => e.status === 'replied').length;
    const bounced = sentEmails.filter(e => e.status === 'bounced').length;

    return {
      totalEnrolled: enrollments.length,
      activeEnrollments: enrollments.filter(e => e.status === 'active').length,
      completedEnrollments: enrollments.filter(e => e.status === 'completed').length,
      stoppedEnrollments: enrollments.filter(e => e.status === 'stopped').length,
      totalEmailsSent: total,
      totalDelivered: delivered,
      totalOpened: opened,
      totalClicked: clicked,
      totalReplied: replied,
      openRate: delivered > 0 ? (opened / delivered) * 100 : 0,
      clickRate: opened > 0 ? (clicked / opened) * 100 : 0,
      replyRate: total > 0 ? (replied / total) * 100 : 0,
      bounceRate: total > 0 ? (bounced / total) * 100 : 0,
      conversionRate: enrollments.length > 0 ? (replied / enrollments.length) * 100 : 0,
    };
  }

  private generateId(): string {
    return `seq_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export interface SequenceAnalyticsData {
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
}

export interface EmailEvent {
  email: string;
  sequenceEmailId: string;
  type: 'delivered' | 'opened' | 'clicked' | 'replied' | 'bounced';
  reason?: string;
}

export interface EmailProvider {
  send(email: { to: string; subject: string; body: string; from: string }): Promise<void>;
  verifyConnection(): Promise<boolean>;
}

export const sequenceEngine = new SequenceAutomationEngine();