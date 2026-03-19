import { NextRequest, NextResponse } from 'next/server';
import { ingforge, getTenantId } from '@/lib/ingforge';
import { GoogleCalendarProvider } from '@/lib/calendar/calendar-provider';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    if (error) {
      return NextResponse.redirect(
        new URL(`/settings?calendar_error=${encodeURIComponent(error)}`, request.url)
      );
    }

    if (!code) {
      return NextResponse.redirect(
        new URL('/settings?calendar_error=no_code', request.url)
      );
    }

    const provider = new GoogleCalendarProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
      redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/calendar/callback',
    });

    const tokens = await provider.exchangeCode(code);
    const tenantId = getTenantId();

    const calendar = await ingforge.database.from('calendars').insert({
      provider: 'google',
      name: 'Google Calendar',
      email: '', 
      timezone: 'America/Santiago',
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
      expires_at: new Date(Date.now() + tokens.expiresIn * 1000).toISOString(),
      is_primary: true,
      tenant_id: tenantId,
    });

    return NextResponse.redirect(
      new URL('/settings?calendar_connected=true', request.url)
    );

  } catch (err) {
    console.error('[OAuth Callback] Error:', err);
    return NextResponse.redirect(
      new URL('/settings?calendar_error=callback_failed', request.url)
    );
  }
}
