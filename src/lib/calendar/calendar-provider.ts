export type CalendarProvider = 'google' | 'outlook' | 'calcom' | 'calendly';

export interface Calendar {
  id: string;
  name: string;
  provider: CalendarProvider;
  email: string;
  timezone: string;
  accessToken?: string;
  refreshToken?: string;
  expiresAt?: Date;
  isPrimary: boolean;
  createdAt: Date;
}

export interface CalendarEvent {
  id: string;
  calendarId: string;
  title: string;
  description?: string;
  location?: string;
  startTime: Date;
  endTime: Date;
  timezone: string;
  attendees: Attendee[];
  organizer?: Organizer;
  status: 'confirmed' | 'tentative' | 'cancelled';
  recurrence?: RecurrenceRule;
  reminders: Reminder[];
  meetingLink?: string;
  meetingId?: string;
  externalId?: string;
}

export interface Attendee {
  email: string;
  name?: string;
  status: 'accepted' | 'declined' | 'tentative' | 'needs_action' | 'pending';
  responseTime?: Date;
}

export interface Organizer {
  email: string;
  name: string;
}

export interface RecurrenceRule {
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  interval: number;
  endDate?: Date;
  count?: number;
  daysOfWeek?: number[];
  dayOfMonth?: number;
}

export interface Reminder {
  method: 'email' | 'popup' | 'sms';
  minutesBefore: number;
}

export interface TimeSlot {
  start: Date;
  end: Date;
  available: boolean;
  bookingId?: string;
}

export interface Availability {
  calendarId: string;
  timezone: string;
  slots: TimeSlot[];
}

export interface BookingPage {
  id: string;
  slug: string;
  name: string;
  description?: string;
  duration: number;
  bufferTime: number;
  timezone: string;
  availability: WeeklyAvailability;
  meetingLink?: string;
  notifications: BookingNotification[];
  createdAt: Date;
}

export interface WeeklyAvailability {
  monday: DayAvailability;
  tuesday: DayAvailability;
  wednesday: DayAvailability;
  thursday: DayAvailability;
  friday: DayAvailability;
  saturday: DayAvailability;
  sunday: DayAvailability;
}

export interface DayAvailability {
  enabled: boolean;
  slots: TimeRange[];
}

export interface TimeRange {
  start: string;
  end: string;
}

export interface BookingNotification {
  type: 'confirmation' | 'reminder' | 'cancellation' | 'reschedule';
  recipient: 'host' | 'attendee' | 'both';
  template: string;
  sendBefore?: number;
}

export interface Meeting {
  id: string;
  bookingPageId: string;
  title: string;
  description?: string;
  startTime: Date;
  endTime: Date;
  timezone: string;
  hostEmail: string;
  hostName: string;
  attendeeEmail: string;
  attendeeName: string;
  attendeeNotes?: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
  calendarEventId?: string;
  meetingLink?: string;
  createdAt: Date;
  cancelledAt?: Date;
  cancellationReason?: string;
}

export interface MeetingInvitation {
  id: string;
  meetingId: string;
  email: string;
  name: string;
  status: 'pending' | 'accepted' | 'declined';
  sentAt: Date;
  respondedAt?: Date;
}

export class CalendarProviderFactory {
  static create(provider: CalendarProvider, config: any): CalendarProviderInterface {
    switch (provider) {
      case 'google':
        return new GoogleCalendarProvider(config);
      case 'outlook':
        return new OutlookCalendarProvider(config);
      case 'calcom':
      case 'calendly':
        return new CalComProvider(config);
      default:
        throw new Error(`Unsupported calendar provider: ${provider}`);
    }
  }
}

export interface CalendarProviderInterface {
  getAuthUrl(): string;
  exchangeCode(code: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }>;
  refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }>;
  getCalendars(): Promise<Calendar[]>;
  getEvents(calendarId: string, start: Date, end: Date): Promise<CalendarEvent[]>;
  createEvent(calendarId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent>;
  updateEvent(calendarId: string, eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent>;
  deleteEvent(calendarId: string, eventId: string): Promise<void>;
  getAvailability(calendarId: string, start: Date, end: Date): Promise<TimeSlot[]>;
}

export class GoogleCalendarProvider implements CalendarProviderInterface {
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;
  private accessToken?: string;

  constructor(config: { clientId: string; clientSecret: string; redirectUri: string }) {
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
  }

  getAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events',
      access_type: 'offline',
      prompt: 'consent',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  async exchangeCode(code: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri,
      }),
    });

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
    };
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken,
      expiresIn: data.expires_in,
    };
  }

  async getCalendars(): Promise<Calendar[]> {
    const response = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
      headers: { Authorization: `Bearer ${this.accessToken}` },
    });
    const data = await response.json();
    
    return data.items?.map((cal: any) => ({
      id: cal.id,
      name: cal.summary,
      provider: 'google' as CalendarProvider,
      email: cal.id,
      timezone: cal.timeZone || 'UTC',
      isPrimary: cal.primary || false,
      createdAt: new Date(),
    })) || [];
  }

  async getEvents(calendarId: string, start: Date, end: Date): Promise<CalendarEvent[]> {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?` +
      new URLSearchParams({
        timeMin: start.toISOString(),
        timeMax: end.toISOString(),
        singleEvents: 'true',
        orderBy: 'startTime',
      }),
      { headers: { Authorization: `Bearer ${this.accessToken}` } }
    );
    
    const data = await response.json();
    return data.items?.map((event: any) => this.mapGoogleEvent(event, calendarId)) || [];
  }

  private mapGoogleEvent(event: any, calendarId: string): CalendarEvent {
    return {
      id: event.id,
      calendarId,
      title: event.summary,
      description: event.description,
      location: event.location,
      startTime: new Date(event.start.dateTime || event.start.date),
      endTime: new Date(event.end.dateTime || event.end.date),
      timezone: event.start.timeZone || 'UTC',
      attendees: event.attendees?.map((a: any) => ({
        email: a.email,
        name: a.displayName,
        status: a.responseStatus,
      })) || [],
      organizer: event.organizer ? {
        email: event.organizer.email,
        name: event.organizer.displayName || '',
      } : undefined,
      status: event.status === 'confirmed' ? 'confirmed' : event.status === 'tentative' ? 'tentative' : 'cancelled',
      meetingLink: event.conferenceData?.entryPoints?.find((e: any) => e.entryPointType === 'video')?.uri,
      reminders: event.reminders?.overrides?.map((r: any) => ({
        method: r.method,
        minutesBefore: r.minutes,
      })) || [{ method: 'popup', minutesBefore: 30 }],
    };
  }

  async createEvent(calendarId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: event.title,
          description: event.description,
          location: event.location,
          start: {
            dateTime: event.startTime?.toISOString(),
            timeZone: event.timezone,
          },
          end: {
            dateTime: event.endTime?.toISOString(),
            timeZone: event.timezone,
          },
          attendees: event.attendees?.map(a => ({ email: a.email })),
          conferenceData: event.meetingLink ? {
            createRequest: { requestId: `meeting_${Date.now()}` },
          } : undefined,
          reminders: {
            useDefault: false,
            overrides: event.reminders?.map(r => ({
              method: r.method,
              minutes: r.minutesBefore,
            })),
          },
        }),
      }
    );

    const data = await response.json();
    return this.mapGoogleEvent(data, calendarId);
  }

  async updateEvent(calendarId: string, eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          summary: updates.title,
          description: updates.description,
          location: updates.location,
          start: updates.startTime ? {
            dateTime: updates.startTime.toISOString(),
            timeZone: updates.timezone,
          } : undefined,
          end: updates.endTime ? {
            dateTime: updates.endTime.toISOString(),
            timeZone: updates.timezone,
          } : undefined,
        }),
      }
    );

    const data = await response.json();
    return this.mapGoogleEvent(data, calendarId);
  }

  async deleteEvent(calendarId: string, eventId: string): Promise<void> {
    await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${eventId}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${this.accessToken}` },
      }
    );
  }

  async getAvailability(calendarId: string, start: Date, end: Date): Promise<TimeSlot[]> {
    const events = await this.getEvents(calendarId, start, end);
    const slots: TimeSlot[] = [];
    
    const current = new Date(start);
    while (current < end) {
      const slotEnd = new Date(current.getTime() + 30 * 60 * 1000);
      const isAvailable = !events.some(e => 
        (current >= e.startTime && current < e.endTime) ||
        (slotEnd > e.startTime && slotEnd <= e.endTime)
      );
      
      slots.push({
        start: new Date(current),
        end: slotEnd,
        available: isAvailable,
      });
      
      current.setTime(current.getTime() + 30 * 60 * 1000);
    }
    
    return slots;
  }
}

export class OutlookCalendarProvider implements CalendarProviderInterface {
  private clientId: string;
  private clientSecret: string;
  private redirectUri: string;
  private accessToken?: string;

  constructor(config: { clientId: string; clientSecret: string; redirectUri: string }) {
    this.clientId = config.clientId;
    this.clientSecret = config.clientSecret;
    this.redirectUri = config.redirectUri;
  }

  getAuthUrl(): string {
    const params = new URLSearchParams({
      client_id: this.clientId,
      redirect_uri: this.redirectUri,
      response_type: 'code',
      scope: 'openid profile email Calendars.ReadWrite offline_access',
    });
    return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params}`;
  }

  async exchangeCode(code: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code,
        redirect_uri: this.redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
    };
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
    };
  }

  async getCalendars(): Promise<Calendar[]> {
    const response = await fetch('https://graph.microsoft.com/v1.0/me/calendars', {
      headers: { Authorization: `Bearer ${this.accessToken}` },
    });
    const data = await response.json();
    
    return data.value?.map((cal: any) => ({
      id: cal.id,
      name: cal.name,
      provider: 'outlook' as CalendarProvider,
      email: cal.id,
      timezone: cal.timeZone,
      isPrimary: cal.isDefaultCalendar,
      createdAt: new Date(),
    })) || [];
  }

  async getEvents(calendarId: string, start: Date, end: Date): Promise<CalendarEvent[]> {
    const response = await fetch(
      `https://graph.microsoft.com/v1.0/me/calendars/${calendarId}/events?` +
      new URLSearchParams({
        $filter: `start/dateTime ge '${start.toISOString()}' and end/dateTime le '${end.toISOString()}'`,
        $orderby: 'start/dateTime',
      }),
      { headers: { Authorization: `Bearer ${this.accessToken}` } }
    );
    
    const data = await response.json();
    return data.value?.map((event: any) => this.mapOutlookEvent(event, calendarId)) || [];
  }

  private mapOutlookEvent(event: any, calendarId: string): CalendarEvent {
    return {
      id: event.id,
      calendarId,
      title: event.subject,
      description: event.bodyPreview,
      location: event.location?.displayName,
      startTime: new Date(event.start.dateTime),
      endTime: new Date(event.end.dateTime),
      timezone: event.start.timeZone,
      attendees: event.attendees?.map((a: any) => ({
        email: a.emailAddress.address,
        name: a.emailAddress.name,
        status: a.status.response,
      })) || [],
      organizer: event.organizer ? {
        email: event.organizer.emailAddress.address,
        name: event.organizer.emailAddress.name,
      } : undefined,
      status: event.showAs === 'busy' ? 'confirmed' : event.showAs === 'tentative' ? 'tentative' : 'cancelled',
      meetingLink: event.onlineMeeting?.joinUrl,
      reminders: [{ method: 'popup', minutesBefore: 30 }],
    };
  }

  async createEvent(calendarId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(`https://graph.microsoft.com/v1.0/me/calendars/${calendarId}/events`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        subject: event.title,
        body: { contentType: 'text', content: event.description },
        location: event.location ? { displayName: event.location } : undefined,
        start: { dateTime: event.startTime?.toISOString(), timeZone: event.timezone },
        end: { dateTime: event.endTime?.toISOString(), timeZone: event.timezone },
        attendees: event.attendees?.map(a => ({
          emailAddress: { address: a.email, name: a.name },
          type: 'required',
        })),
        isOnlineMeeting: true,
        onlineMeetingProvider: 'teamsForBusiness',
      }),
    });

    const data = await response.json();
    return this.mapOutlookEvent(data, calendarId);
  }

  async updateEvent(calendarId: string, eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(`https://graph.microsoft.com/v1.0/me/calendars/${calendarId}/events/${eventId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        subject: updates.title,
        body: updates.description ? { contentType: 'text', content: updates.description } : undefined,
        location: updates.location ? { displayName: updates.location } : undefined,
        start: updates.startTime ? { dateTime: updates.startTime.toISOString(), timeZone: updates.timezone } : undefined,
        end: updates.endTime ? { dateTime: updates.endTime.toISOString(), timeZone: updates.timezone } : undefined,
      }),
    });

    const data = await response.json();
    return this.mapOutlookEvent(data, calendarId);
  }

  async deleteEvent(calendarId: string, eventId: string): Promise<void> {
    await fetch(`https://graph.microsoft.com/v1.0/me/calendars/${calendarId}/events/${eventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${this.accessToken}` },
    });
  }

  async getAvailability(calendarId: string, start: Date, end: Date): Promise<TimeSlot[]> {
    const events = await this.getEvents(calendarId, start, end);
    const slots: TimeSlot[] = [];
    
    const current = new Date(start);
    while (current < end) {
      const slotEnd = new Date(current.getTime() + 30 * 60 * 1000);
      const isAvailable = !events.some(e => 
        (current >= e.startTime && current < e.endTime) ||
        (slotEnd > e.startTime && slotEnd <= e.endTime)
      );
      
      slots.push({
        start: new Date(current),
        end: slotEnd,
        available: isAvailable,
      });
      
      current.setTime(current.getTime() + 30 * 60 * 1000);
    }
    
    return slots;
  }
}

export class CalComProvider implements CalendarProviderInterface {
  private apiKey: string;
  private baseUrl: string;

  constructor(config: { apiKey: string; baseUrl?: string }) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl || 'https://api.cal.com/v1';
  }

  getAuthUrl(): string {
    return `${this.baseUrl}/auth/oauth/authorize`;
  }

  async exchangeCode(code: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    const response = await fetch(`${this.baseUrl}/auth/oauth/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, api_key: this.apiKey }),
    });

    const data = await response.json();
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: 3600,
    };
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string; expiresIn: number }> {
    return this.exchangeCode(refreshToken);
  }

  async getCalendars(): Promise<Calendar[]> {
    const response = await fetch(`${this.baseUrl}/calendars`, {
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
    const data = await response.json();
    
    return data.calendars?.map((cal: any) => ({
      id: cal.id,
      name: cal.name,
      provider: 'calcom' as CalendarProvider,
      email: cal.email,
      timezone: cal.timezone || 'UTC',
      isPrimary: cal.primary,
      createdAt: new Date(),
    })) || [];
  }

  async getEvents(calendarId: string, start: Date, end: Date): Promise<CalendarEvent[]> {
    const response = await fetch(
      `${this.baseUrl}/calendars/${calendarId}/events?` +
      new URLSearchParams({
        start: start.toISOString(),
        end: end.toISOString(),
      }),
      { headers: { Authorization: `Bearer ${this.apiKey}` } }
    );
    
    const data = await response.json();
    return data.events?.map((event: any) => ({
      id: event.id,
      calendarId,
      title: event.title,
      description: event.description,
      location: event.location,
      startTime: new Date(event.start),
      endTime: new Date(event.end),
      timezone: event.timezone || 'UTC',
      attendees: event.attendees?.map((a: any) => ({
        email: a.email,
        name: a.name,
        status: 'accepted',
      })) || [],
      status: 'confirmed',
      meetingLink: event.location,
    })) || [];
  }

  async createEvent(calendarId: string, event: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(`${this.baseUrl}/calendars/${calendarId}/events`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: event.title,
        description: event.description,
        location: event.location,
        start: event.startTime?.toISOString(),
        end: event.endTime?.toISOString(),
        attendees: event.attendees?.map(a => ({ email: a.email, name: a.name })),
      }),
    });

    const data = await response.json();
    return {
      id: data.event.id,
      calendarId,
      title: data.event.title,
      description: data.event.description,
      location: data.event.location,
      startTime: new Date(data.event.start),
      endTime: new Date(data.event.end),
      timezone: 'UTC',
      attendees: [],
      status: 'confirmed',
      meetingLink: data.event.location,
      reminders: [{ method: 'popup', minutesBefore: 30 }],
    };
  }

  async updateEvent(calendarId: string, eventId: string, updates: Partial<CalendarEvent>): Promise<CalendarEvent> {
    const response = await fetch(`${this.baseUrl}/calendars/${calendarId}/events/${eventId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: updates.title,
        description: updates.description,
        location: updates.location,
        start: updates.startTime?.toISOString(),
        end: updates.endTime?.toISOString(),
      }),
    });

    const data = await response.json();
    return {
      id: data.event.id,
      calendarId,
      title: data.event.title,
      description: data.event.description,
      location: data.event.location,
      startTime: new Date(data.event.start),
      endTime: new Date(data.event.end),
      timezone: 'UTC',
      attendees: [],
      status: 'confirmed',
      reminders: [{ method: 'popup', minutesBefore: 30 }],
    };
  }

  async deleteEvent(calendarId: string, eventId: string): Promise<void> {
    await fetch(`${this.baseUrl}/calendars/${calendarId}/events/${eventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${this.apiKey}` },
    });
  }

  async getAvailability(calendarId: string, start: Date, end: Date): Promise<TimeSlot[]> {
    const events = await this.getEvents(calendarId, start, end);
    const slots: TimeSlot[] = [];
    
    const current = new Date(start);
    while (current < end) {
      const slotEnd = new Date(current.getTime() + 30 * 60 * 1000);
      const isAvailable = !events.some(e => 
        (current >= e.startTime && current < e.endTime) ||
        (slotEnd > e.startTime && slotEnd <= e.endTime)
      );
      
      slots.push({
        start: new Date(current),
        end: slotEnd,
        available: isAvailable,
      });
      
      current.setTime(current.getTime() + 30 * 60 * 1000);
    }
    
    return slots;
  }
}