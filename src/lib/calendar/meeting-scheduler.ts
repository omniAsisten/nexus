import { v4 as uuidv4 } from 'uuid';
import { 
  CalendarProvider, 
  Calendar, 
  CalendarEvent, 
  TimeSlot, 
  BookingPage, 
  Meeting, 
  WeeklyAvailability,
  CalendarProviderInterface 
} from './calendar-provider';

export class MeetingScheduler {
  private calendars: Map<string, Calendar> = new Map();
  private bookingPages: Map<string, BookingPage> = new Map();
  private meetings: Map<string, Meeting> = new Map();
  private providers: Map<CalendarProvider, CalendarProviderInterface> = new Map();
  private defaultAvailability: WeeklyAvailability = {
    monday: { enabled: true, slots: [{ start: '09:00', end: '17:00' }] },
    tuesday: { enabled: true, slots: [{ start: '09:00', end: '17:00' }] },
    wednesday: { enabled: true, slots: [{ start: '09:00', end: '17:00' }] },
    thursday: { enabled: true, slots: [{ start: '09:00', end: '17:00' }] },
    friday: { enabled: true, slots: [{ start: '09:00', end: '17:00' }] },
    saturday: { enabled: false, slots: [] },
    sunday: { enabled: false, slots: [] },
  };

  registerProvider(provider: CalendarProvider, instance: CalendarProviderInterface): void {
    this.providers.set(provider, instance);
  }

  async addCalendar(calendar: Omit<Calendar, 'id' | 'createdAt'>): Promise<Calendar> {
    const newCalendar: Calendar = {
      ...calendar,
      id: uuidv4(),
      createdAt: new Date(),
    };
    this.calendars.set(newCalendar.id, newCalendar);
    return newCalendar;
  }

  getCalendar(id: string): Calendar | undefined {
    return this.calendars.get(id);
  }

  getAllCalendars(): Calendar[] {
    return Array.from(this.calendars.values());
  }

  getPrimaryCalendar(): Calendar | undefined {
    return Array.from(this.calendars.values()).find(c => c.isPrimary);
  }

  async deleteCalendar(id: string): Promise<boolean> {
    return this.calendars.delete(id);
  }

  createBookingPage(page: Omit<BookingPage, 'id' | 'createdAt' | 'availability'> & { availability?: WeeklyAvailability }): BookingPage {
    const newPage: BookingPage = {
      ...page,
      id: uuidv4(),
      availability: page.availability || this.defaultAvailability,
      createdAt: new Date(),
    };
    this.bookingPages.set(newPage.id, newPage);
    return newPage;
  }

  updateBookingPage(id: string, updates: Partial<BookingPage>): BookingPage | undefined {
    const page = this.bookingPages.get(id);
    if (!page) return undefined;

    const updated = { ...page, ...updates };
    this.bookingPages.set(id, updated);
    return updated;
  }

  getBookingPage(id: string): BookingPage | undefined {
    return this.bookingPages.get(id);
  }

  getBookingPageBySlug(slug: string): BookingPage | undefined {
    return Array.from(this.bookingPages.values()).find(p => p.slug === slug);
  }

  getAllBookingPages(): BookingPage[] {
    return Array.from(this.bookingPages.values());
  }

  deleteBookingPage(id: string): boolean {
    return this.bookingPages.delete(id);
  }

  async getAvailableSlots(bookingPageId: string, date: Date): Promise<TimeSlot[]> {
    const page = this.bookingPages.get(bookingPageId);
    if (!page) return [];

    const calendar = this.getPrimaryCalendar();
    if (!calendar) return [];

    const provider = this.providers.get(calendar.provider);
    if (!provider) return [];

    const dayOfWeek = this.getDayOfWeek(date);
    const dayAvailability = page.availability[dayOfWeek as keyof WeeklyAvailability];

    if (!dayAvailability.enabled) return [];

    const startOfDay = new Date(date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const events = await provider.getEvents(calendar.id, startOfDay, endOfDay);
    const slots: TimeSlot[] = [];

    for (const slotRange of dayAvailability.slots) {
      const [startHour, startMin] = slotRange.start.split(':').map(Number);
      const [endHour, endMin] = slotRange.end.split(':').map(Number);

      const slotStart = new Date(date);
      slotStart.setHours(startHour, startMin, 0, 0);

      const slotEnd = new Date(date);
      slotEnd.setHours(endHour, endMin, 0, 0);

      while (slotStart < slotEnd) {
        const slotEndTime = new Date(slotStart.getTime() + page.duration * 60 * 1000);
        
        if (slotEndTime > slotEnd) break;

        const hasConflict = events.some(event => 
          (slotStart >= event.startTime && slotStart < event.endTime) ||
          (slotEndTime > event.startTime && slotEndTime <= event.endTime) ||
          (slotStart <= event.startTime && slotEndTime >= event.endTime)
        );

        const bufferConflict = await this.checkBufferConflict(calendar.id, slotStart, slotEndTime, page.bufferTime);

        slots.push({
          start: new Date(slotStart),
          end: new Date(slotEndTime),
          available: !hasConflict && !bufferConflict,
        });

        slotStart.setTime(slotStart.getTime() + 30 * 60 * 1000);
      }
    }

    return slots;
  }

  private async checkBufferConflict(calendarId: string, start: Date, end: Date, bufferMinutes: number): Promise<boolean> {
    const bufferStart = new Date(start.getTime() - bufferMinutes * 60 * 1000);
    const bufferEnd = new Date(end.getTime() + bufferMinutes * 60 * 1000);

    const calendar = this.getPrimaryCalendar();
    if (!calendar) return false;

    const provider = this.providers.get(calendar.provider);
    if (!provider) return false;

    const events = await provider.getEvents(calendarId, bufferStart, bufferEnd);
    return events.length > 0;
  }

  private getDayOfWeek(date: Date): string {
    const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[date.getDay()];
  }

  async scheduleMeeting(data: {
    bookingPageId: string;
    title: string;
    description?: string;
    startTime: Date;
    attendeeEmail: string;
    attendeeName: string;
    attendeeNotes?: string;
    hostEmail: string;
    hostName: string;
  }): Promise<Meeting> {
    const page = this.bookingPages.get(data.bookingPageId);
    if (!page) throw new Error('Booking page not found');

    const endTime = new Date(data.startTime.getTime() + page.duration * 60 * 1000);

    const meeting: Meeting = {
      id: uuidv4(),
      bookingPageId: data.bookingPageId,
      title: data.title,
      description: data.description,
      startTime: data.startTime,
      endTime,
      timezone: page.timezone,
      hostEmail: data.hostEmail,
      hostName: data.hostName,
      attendeeEmail: data.attendeeEmail,
      attendeeName: data.attendeeName,
      attendeeNotes: data.attendeeNotes,
      status: 'pending',
      meetingLink: page.meetingLink,
      createdAt: new Date(),
    };

    const calendar = this.getPrimaryCalendar();
    if (calendar) {
      try {
        const provider = this.providers.get(calendar.provider);
        if (provider) {
          const event = await provider.createEvent(calendar.id, {
            title: meeting.title,
            description: meeting.description,
            startTime: meeting.startTime,
            endTime: meeting.endTime,
            timezone: meeting.timezone,
            attendees: [
              { email: meeting.hostEmail, name: meeting.hostName, status: 'accepted' },
              { email: meeting.attendeeEmail, name: meeting.attendeeName, status: 'needs_action' },
            ],
            reminders: [{ method: 'email', minutesBefore: 60 }, { method: 'popup', minutesBefore: 15 }],
          });

          meeting.calendarEventId = event.id;
          meeting.meetingLink = event.meetingLink || meeting.meetingLink;
          meeting.status = 'confirmed';
        }
      } catch (error) {
        console.error('Failed to create calendar event:', error);
      }
    }

    this.meetings.set(meeting.id, meeting);
    return meeting;
  }

  getMeeting(id: string): Meeting | undefined {
    return this.meetings.get(id);
  }

  getMeetingsByHost(hostEmail: string): Meeting[] {
    return Array.from(this.meetings.values())
      .filter(m => m.hostEmail === hostEmail);
  }

  getMeetingsByAttendee(attendeeEmail: string): Meeting[] {
    return Array.from(this.meetings.values())
      .filter(m => m.attendeeEmail === attendeeEmail);
  }

  getUpcomingMeetings(email: string): Meeting[] {
    const now = new Date();
    return Array.from(this.meetings.values())
      .filter(m => 
        (m.hostEmail === email || m.attendeeEmail === email) &&
        m.startTime > now &&
        m.status !== 'cancelled'
      )
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  }

  async cancelMeeting(id: string, reason?: string): Promise<Meeting | undefined> {
    const meeting = this.meetings.get(id);
    if (!meeting) return undefined;

    if (meeting.calendarEventId) {
      const calendar = this.getPrimaryCalendar();
      if (calendar) {
        const provider = this.providers.get(calendar.provider);
        if (provider) {
          try {
            await provider.deleteEvent(calendar.id, meeting.calendarEventId);
          } catch (error) {
            console.error('Failed to delete calendar event:', error);
          }
        }
      }
    }

    meeting.status = 'cancelled';
    meeting.cancelledAt = new Date();
    meeting.cancellationReason = reason;
    this.meetings.set(id, meeting);

    return meeting;
  }

  async rescheduleMeeting(id: string, newStartTime: Date): Promise<Meeting | undefined> {
    const meeting = this.meetings.get(id);
    if (!meeting || meeting.status === 'cancelled') return undefined;

    const page = this.bookingPages.get(meeting.bookingPageId);
    if (!page) return undefined;

    const newEndTime = new Date(newStartTime.getTime() + page.duration * 60 * 1000);

    if (meeting.calendarEventId) {
      const calendar = this.getPrimaryCalendar();
      if (calendar) {
        const provider = this.providers.get(calendar.provider);
        if (provider) {
          await provider.updateEvent(calendar.id, meeting.calendarEventId, {
            startTime: newStartTime,
            endTime: newEndTime,
          });
        }
      }
    }

    meeting.startTime = newStartTime;
    meeting.endTime = newEndTime;
    this.meetings.set(id, meeting);

    return meeting;
  }

  getMeetingStats(email: string): {
    total: number;
    upcoming: number;
    completed: number;
    cancelled: number;
    thisWeek: number;
  } {
    const meetings = this.getMeetingsByHost(email).concat(this.getMeetingsByAttendee(email));
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);

    return {
      total: meetings.length,
      upcoming: meetings.filter(m => m.startTime > now && m.status !== 'cancelled').length,
      completed: meetings.filter(m => m.endTime < now && m.status === 'confirmed').length,
      cancelled: meetings.filter(m => m.status === 'cancelled').length,
      thisWeek: meetings.filter(m => m.startTime >= weekStart && m.startTime <= now && m.status !== 'cancelled').length,
    };
  }
}

export const meetingScheduler = new MeetingScheduler();