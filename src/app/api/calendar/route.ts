import { NextRequest, NextResponse } from 'next/server';
import { meetingScheduler } from '@/lib/calendar/meeting-scheduler';
import { CalendarProviderFactory, GoogleCalendarProvider } from '@/lib/calendar/calendar-provider';

export async function POST(request: NextRequest) {
  try {
    const { action, ...data } = await request.json();

    switch (action) {
      case 'connectCalendar':
        return connectCalendar(data);
      case 'disconnectCalendar':
        return disconnectCalendar(data);
      case 'createBookingPage':
        return createBookingPage(data);
      case 'updateBookingPage':
        return updateBookingPage(data);
      case 'deleteBookingPage':
        return deleteBookingPage(data);
      case 'scheduleMeeting':
        return scheduleMeeting(data);
      case 'cancelMeeting':
        return cancelMeeting(data);
      case 'rescheduleMeeting':
        return rescheduleMeeting(data);
      case 'getAuthUrl':
        return getAuthUrl(data);
      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (error) {
    console.error('Calendar API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');

    switch (action) {
      case 'getCalendars':
        return getCalendars();
      case 'getBookingPages':
        return getBookingPages();
      case 'getBookingPage':
        return getBookingPage(searchParams.get('id'), searchParams.get('slug'));
      case 'getAvailableSlots':
        return getAvailableSlots(searchParams.get('bookingPageId'), searchParams.get('date'));
      case 'getMeetings':
        return getMeetings(searchParams.get('email'));
      case 'getMeeting':
        return getMeeting(searchParams.get('id'));
      case 'getMeetingStats':
        return getMeetingStats(searchParams.get('email'));
      case 'getEvents':
        return getEvents(
          searchParams.get('calendarId'),
          searchParams.get('start'),
          searchParams.get('end')
        );
      default:
        return getCalendars();
    }
  } catch (error) {
    console.error('Calendar API error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

function getAuthUrl(data: { provider: string }) {
  const { provider } = data;
  
  let authUrl = '';
  
  switch (provider) {
    case 'google':
      const googleProvider = new GoogleCalendarProvider({
        clientId: process.env.GOOGLE_CLIENT_ID || '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:3000/api/calendar/callback',
      });
      authUrl = googleProvider.getAuthUrl();
      break;
    default:
      return NextResponse.json({ error: 'Unsupported provider' }, { status: 400 });
  }

  return NextResponse.json({ success: true, authUrl });
}

function connectCalendar(data: any) {
  const { provider, name, email, timezone, isPrimary } = data;

  if (!provider || !name || !email) {
    return NextResponse.json({ error: 'Provider, name, and email are required' }, { status: 400 });
  }

  const calendar = meetingScheduler.addCalendar({
    provider,
    name,
    email,
    timezone: timezone || 'America/New_York',
    isPrimary: isPrimary || false,
  });

  return NextResponse.json({ success: true, calendar });
}

function disconnectCalendar(data: { id: string }) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Calendar ID is required' }, { status: 400 });
  }

  meetingScheduler.deleteCalendar(id);
  return NextResponse.json({ success: true });
}

function getCalendars() {
  const calendars = meetingScheduler.getAllCalendars();
  return NextResponse.json({ success: true, calendars });
}

function createBookingPage(data: any) {
  const { name, description, duration, bufferTime, timezone, meetingLink, notifications } = data;

  if (!name || !duration) {
    return NextResponse.json({ error: 'Name and duration are required' }, { status: 400 });
  }

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const bookingPage = meetingScheduler.createBookingPage({
    name,
    slug,
    description: description || '',
    duration,
    bufferTime: bufferTime || 15,
    timezone: timezone || 'America/New_York',
    meetingLink: meetingLink || '',
    notifications: notifications || [
      { type: 'confirmation', recipient: 'both', template: 'default' },
      { type: 'reminder', recipient: 'both', template: 'default', sendBefore: 60 },
    ],
  });

  return NextResponse.json({ success: true, bookingPage });
}

function updateBookingPage(data: any) {
  const { id, ...updates } = data;

  if (!id) {
    return NextResponse.json({ error: 'Booking page ID is required' }, { status: 400 });
  }

  const bookingPage = meetingScheduler.updateBookingPage(id, updates);

  if (!bookingPage) {
    return NextResponse.json({ error: 'Booking page not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, bookingPage });
}

function deleteBookingPage(data: { id: string }) {
  const { id } = data;

  if (!id) {
    return NextResponse.json({ error: 'Booking page ID is required' }, { status: 400 });
  }

  meetingScheduler.deleteBookingPage(id);
  return NextResponse.json({ success: true });
}

function getBookingPages() {
  const bookingPages = meetingScheduler.getAllBookingPages();
  return NextResponse.json({ success: true, bookingPages });
}

function getBookingPage(id: string | null, slug: string | null) {
  if (id) {
    const page = meetingScheduler.getBookingPage(id);
    if (!page) return NextResponse.json({ error: 'Booking page not found' }, { status: 404 });
    return NextResponse.json({ success: true, bookingPage: page });
  }

  if (slug) {
    const page = meetingScheduler.getBookingPageBySlug(slug);
    if (!page) return NextResponse.json({ error: 'Booking page not found' }, { status: 404 });
    return NextResponse.json({ success: true, bookingPage: page });
  }

  return NextResponse.json({ error: 'ID or slug required' }, { status: 400 });
}

async function getAvailableSlots(bookingPageId: string | null, dateStr: string | null) {
  if (!bookingPageId || !dateStr) {
    return NextResponse.json({ error: 'Booking page ID and date are required' }, { status: 400 });
  }

  const date = new Date(dateStr);
  const slots = await meetingScheduler.getAvailableSlots(bookingPageId, date);

  return NextResponse.json({ success: true, slots });
}

function scheduleMeeting(data: any) {
  const { bookingPageId, title, description, startTime, attendeeEmail, attendeeName, attendeeNotes, hostEmail, hostName } = data;

  if (!bookingPageId || !title || !startTime || !attendeeEmail || !attendeeName || !hostEmail || !hostName) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const meeting = meetingScheduler.scheduleMeeting({
    bookingPageId,
    title,
    description,
    startTime: new Date(startTime),
    attendeeEmail,
    attendeeName,
    attendeeNotes,
    hostEmail,
    hostName,
  });

  return NextResponse.json({ success: true, meeting });
}

function cancelMeeting(data: { id: string; reason?: string }) {
  const { id, reason } = data;

  if (!id) {
    return NextResponse.json({ error: 'Meeting ID is required' }, { status: 400 });
  }

  const meeting = meetingScheduler.cancelMeeting(id, reason);

  if (!meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, meeting });
}

function rescheduleMeeting(data: { id: string; newStartTime: string }) {
  const { id, newStartTime } = data;

  if (!id || !newStartTime) {
    return NextResponse.json({ error: 'Meeting ID and new start time are required' }, { status: 400 });
  }

  const meeting = meetingScheduler.rescheduleMeeting(id, new Date(newStartTime));

  if (!meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, meeting });
}

function getMeetings(email: string | null) {
  if (!email) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 });
  }

  const meetings = meetingScheduler.getUpcomingMeetings(email);
  return NextResponse.json({ success: true, meetings });
}

function getMeeting(id: string | null) {
  if (!id) {
    return NextResponse.json({ error: 'Meeting ID is required' }, { status: 400 });
  }

  const meeting = meetingScheduler.getMeeting(id);

  if (!meeting) {
    return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
  }

  return NextResponse.json({ success: true, meeting });
}

function getMeetingStats(email: string | null) {
  if (!email) {
    return NextResponse.json({ error: 'Email is required' }, { status: 400 });
  }

  const stats = meetingScheduler.getMeetingStats(email);
  return NextResponse.json({ success: true, stats });
}

function getEvents(calendarId: string | null, start: string | null, end: string | null) {
  // For now, return empty events - would need provider setup
  return NextResponse.json({ success: true, events: [] });
}