import { 
  EmailTemplate, 
  TemplateVariable, 
  EmailStage, 
  DEFAULT_TEMPLATE_VARIABLES 
} from './types';

export class EmailTemplateEngine {
  private templates: Map<string, EmailTemplate> = new Map();
  private customVariables: TemplateVariable[] = [];

  constructor() {
    this.initializeDefaultTemplates();
  }

  private initializeDefaultTemplates(): void {
    const defaultTemplates: EmailTemplate[] = [
      {
        id: 'ediflow-nurture-1',
        name: 'Ediflow - Aportar Valor (Ley de Copropiedad)',
        subject: 'Guía práctica: Nueva Ley de Copropiedad para administradores como tú',
        body: `Hola {{first_name}},
        
Espero que estés muy bien.

Sé que como administrador estás siempre buscando formas de optimizar la gestión de las comunidades que lideras. Por eso, quería compartir contigo una Guía Rápida que preparamos sobre los puntos clave de la Nueva Ley de Copropiedad Inmobiliaria (Ley 21.442) y cómo afecta directamente los cobros de gastos comunes y la morosidad.

Puedes descargarla gratis aquí: [Enlace a la guía]

En Ediflow, nuestro objetivo es ayudar a administradores como tú a digitalizar y simplificar estas tareas para reducir la carga de trabajo. 

Espero que este recurso te sea de mucha utilidad. ¡Me encantaría saber qué te parece!

Un abrazo,
{{sender_name}}
Equipo Ediflow`,
        stage: 'lead',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'lead-intro-1',
        name: 'Lead - Introductory First Contact',
        subject: 'Quick question about {{company_name}}',
        body: `Hi {{first_name}},

I came across your profile and noticed {{company_name}} is working on some exciting projects. I wanted to reach out because I think we might be able to help.

We work with companies like yours to [add your value proposition here]. 

Would you be open to a quick 15-minute call this week? I'd love to learn more about what you're working on and see if there's a fit.

Best regards,
{{sender_name}}
{{sender_title}}`,
        stage: 'lead',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'lead-followup-1',
        name: 'Lead - First Follow-up',
        subject: 'Following up - {{company_name}}',
        body: `Hi {{first_name}},

I wanted to follow up on my previous email. I understand you're busy, so I'll keep this brief.

I specifically wanted to see if you had a chance to consider my proposal about [specific benefit]. 

If now isn't the right time, no worries at all. But if you're interested, I'm happy to schedule a quick call at your convenience.

Looking forward to hearing from you.

Best,
{{sender_name}}`,
        stage: 'lead',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'lead-value-1',
        name: 'Lead - Value Proposition',
        subject: '{{first_name}}, thought you might find this useful',
        body: `Hi {{first_name}},

I recently wrote an article about [relevant topic] that I think could help {{company_name}}.

[Brief summary of the article and why it's relevant]

You can read it here: [link]

Let me know what you think - I'd love to hear your thoughts.

Best regards,
{{sender_name}}`,
        stage: 'lead',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'prospect-intro-1',
        name: 'Prospect - Initial Outreach',
        subject: 'Ideas for accelerating {{company_name}}\'s growth',
        body: `Hi {{first_name}},

Since our last conversation, I've been thinking about how we could help {{company_name}} achieve [specific goal].

I wanted to share a few ideas:

1. [First idea with brief explanation]
2. [Second idea with brief explanation]  
3. [Third idea with brief explanation]

Would you be open to a short call to discuss these in more detail? I think there's real potential here.

Best regards,
{{sender_name}}
{{sender_title}}`,
        stage: 'prospect',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'prospect-nurture-1',
        name: 'Prospect - Case Study',
        subject: 'How [Similar Company] achieved {{result}}',
        body: `Hi {{first_name}},

I wanted to share a success story that I think is relevant to {{company_name}}.

[Similar Company] was facing similar challenges to what you described. Here's what they achieved:

- [Metric 1]
- [Metric 2]
- [Metric 3]

You can read the full case study here: [link]

Would you like to discuss how we could achieve similar results for {{company_name}}?

Best,
{{sender_name}}`,
        stage: 'prospect',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'prospect-meeting-1',
        name: 'Prospect - Meeting Request',
        subject: 'Next steps for {{company_name}}',
        body: `Hi {{first_name}},

Based on our conversations, I think we have a good understanding of what {{company_name}} needs.

I'd like to propose a next step:

[Specific proposal - e.g., a demo call, a strategy session, a pilot program]

Here's what I'm thinking:
- [Agenda item 1]
- [Agenda item 2]
- [Agenda item 3]

Are you available this week for a 30-minute call? Here's my calendar: {{meeting_link}}

Best regards,
{{sender_name}}`,
        stage: 'prospect',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'opportunity-proposal-1',
        name: 'Opportunity - Proposal',
        subject: 'Proposal for {{company_name}} - [Project Name]',
        body: `Hi {{first_name}},

Thank you for taking the time to speak with me about {{company_name}}'s needs.

Based on our conversation, I've put together a proposal that I believe addresses your requirements:

**Executive Summary:**
[Brief overview of the proposed solution]

**Scope of Work:**
[Detailed breakdown of what's included]

**Investment:**
[Pricing details]

**Timeline:**
[Expected timeline for implementation]

I've attached the full proposal document. Would you like to schedule a call to walk through it together?

Best regards,
{{sender_name}}
{{sender_title}}`,
        stage: 'opportunity',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'opportunity-followup-1',
        name: 'Opportunity - Proposal Follow-up',
        subject: 'Thoughts on the proposal?',
        body: `Hi {{first_name}},

I wanted to follow up on the proposal I sent over last week. I hope you had a chance to review it.

I understand you may have questions or need additional information. Here are some common questions I get:

**Q: What's included in the price?**
A: [Answer]

**Q: What's the implementation timeline?**
A: [Answer]

**Q: What happens if we need to make changes?**
A: [Answer]

Feel free to schedule a call at your convenience to discuss: {{meeting_link}}

Best,
{{sender_name}}`,
        stage: 'opportunity',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'customer-onboarding-1',
        name: 'Customer - Welcome',
        subject: 'Welcome to [Your Company], {{first_name}}!',
        body: `Hi {{first_name}},

Welcome aboard! We're thrilled to have {{company_name}} as a customer.

Here's what to expect next:

**Day 1-2:** You'll receive a welcome email with your account details and onboarding schedule.

**Day 3-5:** Onboarding call with your dedicated account manager.

**Week 1:** Initial setup and configuration.

**Week 2+:** Regular check-ins and optimization sessions.

In the meantime, feel free to explore our resources:
- Getting Started Guide: [link]
- Knowledge Base: [link]
- Support Portal: [link]

Do you have any questions in the meantime?

Best regards,
{{sender_name}}
Customer Success Team`,
        stage: 'customer',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: 'customer-upsell-1',
        name: 'Customer - Upsell/Cross-sell',
        subject: 'Exclusive offer for {{company_name}}',
        body: `Hi {{first_name}},

I noticed {{company_name}} has been getting great results with [current product/service]. I wanted to let you know about an opportunity to get even more value.

We've recently launched [new feature/product] that could help you:

- [Benefit 1]
- [Benefit 2]
- [Benefit 3]

As an existing customer, you're eligible for [special offer/discount/exclusive access].

Would you like to schedule a quick call to discuss how this could benefit {{company_name}}?

Best,
{{sender_name}}`,
        stage: 'customer',
        variables: DEFAULT_TEMPLATE_VARIABLES,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    defaultTemplates.forEach(template => {
      this.templates.set(template.id, template);
    });
  }

  getTemplate(id: string): EmailTemplate | undefined {
    return this.templates.get(id);
  }

  getAllTemplates(): EmailTemplate[] {
    return Array.from(this.templates.values());
  }

  getTemplatesByStage(stage: EmailStage): EmailTemplate[] {
    return this.getAllTemplates().filter(t => t.stage === stage);
  }

  createTemplate(template: Omit<EmailTemplate, 'id' | 'createdAt' | 'updatedAt'>): EmailTemplate {
    const newTemplate: EmailTemplate = {
      ...template,
      id: this.generateId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.templates.set(newTemplate.id, newTemplate);
    return newTemplate;
  }

  updateTemplate(id: string, updates: Partial<EmailTemplate>): EmailTemplate | undefined {
    const template = this.templates.get(id);
    if (!template) return undefined;

    const updatedTemplate = {
      ...template,
      ...updates,
      updatedAt: new Date(),
    };
    this.templates.set(id, updatedTemplate);
    return updatedTemplate;
  }

  deleteTemplate(id: string): boolean {
    return this.templates.delete(id);
  }

  personalizeEmail(template: string, variables: Record<string, string>): string {
    let personalized = template;
    
    Object.entries(variables).forEach(([key, value]) => {
      const regex = new RegExp(`{{${key}}}`, 'gi');
      personalized = personalized.replace(regex, value || `{{${key}}}`);
    });

    return personalized;
  }

  extractVariables(content: string): string[] {
    const regex = /\{\{(\w+)\}\}/g;
    const matches = content.matchAll(regex);
    const variables: string[] = [];
    
    for (const match of matches) {
      if (!variables.includes(match[1])) {
        variables.push(match[1]);
      }
    }
    
    return variables;
  }

  validateTemplate(template: Partial<EmailTemplate>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!template.name?.trim()) {
      errors.push('Template name is required');
    }

    if (!template.subject?.trim()) {
      errors.push('Email subject is required');
    }

    if (!template.body?.trim()) {
      errors.push('Email body is required');
    }

    if (!template.stage) {
      errors.push('Stage is required');
    }

    const missingVariables = this.extractVariables(template.subject + ' ' + template.body)
      .filter(v => !DEFAULT_TEMPLATE_VARIABLES.find(vt => vt.name === v));

    if (missingVariables.length > 0) {
      errors.push(`Unknown variables: ${missingVariables.join(', ')}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private generateId(): string {
    return `template_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

export const emailTemplateEngine = new EmailTemplateEngine();