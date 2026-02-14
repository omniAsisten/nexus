import { NextRequest, NextResponse } from 'next/server';
import { ResendProvider } from '@/lib/email-provider/email-provider';

export async function POST(req: NextRequest) {
  try {
    const { to, subject, html } = await req.json();

    const provider = new ResendProvider({
        apiKey: process.env.RESEND_API_KEY || '',
        fromEmail: 'onboarding@resend.dev', // Default testing email for Resend
        fromName: 'Nexus Agent Test'
    });

    const result = await provider.send({
        to,
        subject,
        body: 'Text fallback',
        html
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
