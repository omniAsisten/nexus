import { NextRequest, NextResponse } from 'next/server';
import { 
  sequenceEngine, 
  SequenceContext 
} from '@/lib/email-sequence/automation-engine';
import { emailTemplateEngine } from '@/lib/email-sequence/template-engine';
import { EmailStage, SequenceEmail, SequenceSettings } from '@/lib/email-sequence/types';

export async function POST(request: NextRequest) {
  try {
    const { action, ...data } = await request.json();

    switch (action) {
      case 'createSequence':
        return createSequence(data);
      case 'updateSequence':
        return updateSequence(data);
      case 'deleteSequence':
        return deleteSequence(data);
      case 'enrollLead':
        return enrollLead(data);
      case 'pauseEnrollment':
        return pauseEnrollment(data);
      case 'resumeEnrollment':
        return resumeEnrollment(data);
      case 'stopEnrollment':
        return stopEnrollment(data);
      case 'getTemplates':
        return getTemplates(data);
      case 'createTemplate':
        return createTemplate(data);
      case 'updateTemplate':
        return updateTemplate(data);
      case 'deleteTemplate':
        return deleteTemplate(data);
      case 'getAnalytics':
        return getAnalytics(data);
      case 'processEmails':
        return processEmails();
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Sequence API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'getSequences':
        return getSequences();
      case 'getSequence':
        return getSequence(searchParams.get('id'));
      case 'getEnrollments':
        return getEnrollments(searchParams.get('sequenceId'), searchParams.get('leadId'));
      case 'getEnrollment':
        return getEnrollment(searchParams.get('id'));
      case 'getTemplates':
        return getTemplates({ stage: searchParams.get('stage') });
      case 'getAnalytics':
        return getAnalytics({ sequenceId: searchParams.get('sequenceId') });
      default:
        return getSequences();
    }
  } catch (error) {
    console.error('Sequence API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

function createSequence(data: any) {
  const { name, description, stage, emails, trigger, settings } = data;

  if (!name || !stage) {
    return NextResponse.json(
      { error: 'Name and stage are required' },
      { status: 400 }
    );
  }

  const sequence = sequenceEngine.createSequence({
    name,
    description: description || '',
    stage,
    emails: emails || [],
    trigger: trigger || { type: 'manual' },
    settings: settings || getDefaultSettings(),
    status: 'draft',
  });

  return NextResponse.json({ success: true, sequence });
}

function updateSequence(data: any) {
  const { id, ...updates } = data;

  if (!id) {
    return NextResponse.json({ error: 'Sequence ID is required' }, { status: 400 });
  }

  const sequence = sequenceEngine.updateSequence(id, updates);

  if (!sequence) {
    return NextResponse.json({ error: 'Sequence not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, sequence });
}

function deleteSequence(data: any) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Sequence ID is required' }, { status: 400 });
  }

  const deleted = sequenceEngine.deleteSequence(id);

  if (!deleted) {
    return NextResponse.json({ error: 'Sequence not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

function getSequences() {
  const sequences = sequenceEngine.getAllSequences();
  return NextResponse.json({ success: true, sequences });
}

function getSequence(id: string | null) {
  if (!id) {
    return NextResponse.json({ error: 'Sequence ID is required' }, { status: 400 });
  }

  const sequence = sequenceEngine.getSequence(id);

  if (!sequence) {
    return NextResponse.json({ error: 'Sequence not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, sequence });
}

function enrollLead(data: any) {
  const { sequenceId, leadId, leadEmail, leadName, company, jobTitle, source, stage, customFields } = data;

  if (!sequenceId || !leadId || !leadEmail || !leadName || !company) {
    return NextResponse.json(
      { error: 'Sequence ID, lead ID, email, name, and company are required' },
      { status: 400 }
    );
  }

  const context: SequenceContext = {
    leadId,
    leadEmail,
    leadName,
    company,
    jobTitle,
    source,
    stage: stage || 'lead',
    customFields: customFields || {},
  };

  const enrollment = sequenceEngine.enrollLead(sequenceId, context);

  if (!enrollment) {
    return NextResponse.json(
      { error: 'Failed to enroll lead. Check if sequence exists and is active.' },
      { status: 400 }
    );
  }

  return NextResponse.json({ success: true, enrollment });
}

function pauseEnrollment(data: any) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Enrollment ID is required' }, { status: 400 });
  }

  const enrollment = sequenceEngine.pauseEnrollment(id);

  if (!enrollment) {
    return NextResponse.json({ error: 'Enrollment not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, enrollment });
}

function resumeEnrollment(data: any) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Enrollment ID is required' }, { status: 400 });
  }

  const enrollment = sequenceEngine.resumeEnrollment(id);

  if (!enrollment) {
    return NextResponse.json({ error: 'Enrollment not found or cannot be resumed' }, { status: 404 });
  }

  return NextResponse.json({ success: true, enrollment });
}

function stopEnrollment(data: any) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Enrollment ID is required' }, { status: 400 });
  }

  const enrollment = sequenceEngine.stopEnrollment(id);

  if (!enrollment) {
    return NextResponse.json({ error: 'Enrollment not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, enrollment });
}

function getEnrollments(sequenceId: string | null, leadId: string | null) {
  if (leadId) {
    const enrollments = sequenceEngine.getEnrollmentsByLead(leadId);
    return NextResponse.json({ success: true, enrollments });
  }

  if (sequenceId) {
    const allEnrollments = sequenceEngine.getActiveEnrollments();
    const enrollments = allEnrollments.filter(e => e.sequenceId === sequenceId);
    return NextResponse.json({ success: true, enrollments });
  }

  const enrollments = Array.from(sequenceEngine['enrollments'].values());
  return NextResponse.json({ success: true, enrollments });
}

function getEnrollment(id: string | null) {
  if (!id) {
    return NextResponse.json({ error: 'Enrollment ID is required' }, { status: 400 });
  }

  const enrollment = sequenceEngine.getEnrollment(id);

  if (!enrollment) {
    return NextResponse.json({ error: 'Enrollment not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, enrollment });
}

function getTemplates(data: any) {
  const { stage } = data;

  if (stage) {
    const templates = emailTemplateEngine.getTemplatesByStage(stage);
    return NextResponse.json({ success: true, templates });
  }

  const templates = emailTemplateEngine.getAllTemplates();
  return NextResponse.json({ success: true, templates });
}

function createTemplate(data: any) {
  const { name, subject, body, stage, variables } = data;

  if (!name || !subject || !body || !stage) {
    return NextResponse.json(
      { error: 'Name, subject, body, and stage are required' },
      { status: 400 }
    );
  }

  const template = emailTemplateEngine.createTemplate({
    name,
    subject,
    body,
    stage,
    variables: variables || [],
  });

  return NextResponse.json({ success: true, template });
}

function updateTemplate(data: any) {
  const { id, ...updates } = data;

  if (!id) {
    return NextResponse.json({ error: 'Template ID is required' }, { status: 400 });
  }

  const template = emailTemplateEngine.updateTemplate(id, updates);

  if (!template) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, template });
}

function deleteTemplate(data: any) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Template ID is required' }, { status: 400 });
  }

  const deleted = emailTemplateEngine.deleteTemplate(id);

  if (!deleted) {
    return NextResponse.json({ error: 'Template not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}

function getAnalytics(data: any) {
  const { sequenceId } = data;

  if (!sequenceId) {
    return NextResponse.json({ error: 'Sequence ID is required' }, { status: 400 });
  }

  try {
    const analytics = sequenceEngine.getSequenceAnalytics(sequenceId);
    return NextResponse.json({ success: true, analytics });
  } catch (error) {
    return NextResponse.json({ error: 'Sequence not found' }, { status: 404 });
  }
}

async function processEmails() {
  try {
    await sequenceEngine.processScheduledEmails();
    return NextResponse.json({ success: true, message: 'Emails processed' });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to process emails' }, { status: 500 });
  }
}

function getDefaultSettings(): SequenceSettings {
  return {
    sendTime: 'business_hours',
    timezone: 'America/New_York',
    maxEmailsPerDay: 50,
    skipWeekends: true,
    replyDetection: true,
    unsubscribeHandling: 'unsubscribe',
  };
}