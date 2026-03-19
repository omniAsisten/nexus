import { NextRequest, NextResponse } from 'next/server';
import { inngest } from '@/lib/workers/client';

export async function POST(request: NextRequest) {
  try {
    const { action, functionId, data } = await request.json();

    switch (action) {
      case 'trigger':
        if (!functionId) {
          return NextResponse.json({ error: 'functionId requerido' }, { status: 400 });
        }
        await inngest.send({
          name: functionId,
          data: data || {},
        });
        return NextResponse.json({ success: true, functionId });

      case 'run_hunter':
        await inngest.send({
          name: 'nexus/hunter-cycle',
          data: {},
        });
        return NextResponse.json({ success: true, message: 'Hunter triggered' });

      case 'run_farmer':
        await inngest.send({
          name: 'nexus/farmer-cycle',
          data: {},
        });
        return NextResponse.json({ success: true, message: 'Farmer triggered' });

      case 'run_email_sequence':
        await inngest.send({
          name: 'nexus/email-sequence',
          data: {},
        });
        return NextResponse.json({ success: true, message: 'Email sequence triggered' });

      case 'send_test_email':
        const { email } = data || {};
        if (!email) {
          return NextResponse.json({ error: 'email requerido' }, { status: 400 });
        }
        await inngest.send({
          name: 'nexus/email-sequence',
          data: { testEmail: email },
        });
        return NextResponse.json({ success: true, message: 'Test email queued' });

      default:
        return NextResponse.json({ error: 'Acción no válida' }, { status: 400 });
    }
  } catch (error) {
    console.error('[Inngest/Trigger] Error:', error);
    return NextResponse.json({ error: 'Error triggering function' }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({
    functions: [
      { id: 'nexus/hunter-cycle', name: 'Hunter Cycle', schedule: '0 */6 * * *' },
      { id: 'nexus/farmer-cycle', name: 'Farmer Cycle', schedule: '0 */4 * * *' },
      { id: 'nexus/email-sequence', name: 'Email Hot Leads', schedule: '0 9 * * *' },
      { id: 'nexus/scrape-minvu', name: 'Scrape MINVU', schedule: '0 */12 * * *' },
      { id: 'nexus/cleanup-sessions', name: 'Cleanup Sessions', schedule: '0 3 * * *' },
    ],
    status: 'active'
  });
}
