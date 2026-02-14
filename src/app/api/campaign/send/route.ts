import { NextRequest, NextResponse } from 'next/server';
import { ResendProvider } from '@/lib/email-provider/email-provider';

export async function POST(req: NextRequest) {
  try {
    const { recipients, subject, body } = await req.json();

    if (!recipients || !Array.isArray(recipients) || recipients.length === 0) {
      return NextResponse.json({ error: 'Recipients list is required' }, { status: 400 });
    }

    if (!subject || !body) {
      return NextResponse.json({ error: 'Subject and body are required' }, { status: 400 });
    }

    const provider = new ResendProvider({
        apiKey: process.env.RESEND_API_KEY || '',
        fromEmail: 'adriana@ediflow.omniasisten.com', 
        fromName: 'Adriana de Ediflow'
    });

    const results = [];
    const errors = [];

    // Send in batches or individually to handle errors per recipient
    // For Resend, we can send individually or use batch API if available in SDK (v2 supports batch)
    // Here we iterate for simplicity and individual error tracking
    for (const recipient of recipients) {
        if (!recipient.email) continue;
        
        // Basic personalization
        const personalizedBody = body.replace('{{name}}', recipient.name || 'Administrador');

        const result = await provider.send({
            to: recipient.email,
            subject: subject,
            body: personalizedBody,
            html: `<div>${personalizedBody.replace(/\n/g, '<br>')}</div>` // Simple HTML conversion
        });

        if (result.success) {
            results.push({ email: recipient.email, id: result.messageId });
        } else {
            errors.push({ email: recipient.email, error: result.error });
        }
        
        // Rate limit protection (optional, Resend is fast but good practice)
        await new Promise(r => setTimeout(r, 200));
    }

    return NextResponse.json({ 
        success: true, 
        sent: results.length, 
        failed: errors.length, 
        results, 
        errors 
    });

  } catch (error) {
    console.error('Campaign error:', error);
    return NextResponse.json({ error: 'Failed to send campaign' }, { status: 500 });
  }
}
