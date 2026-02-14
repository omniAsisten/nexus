'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Calendar as CalendarIcon,
  Plus,
  Clock,
  Users,
  Video,
  ChevronLeft,
  ChevronRight,
  ExternalLink
} from 'lucide-react';

interface BookingPage {
  id: string;
  slug: string;
  name: string;
  description: string;
  duration: number;
  timezone: string;
}

interface Meeting {
  id: string;
  title: string;
  startTime: string;
  endTime: string;
  attendeeEmail: string;
  attendeeName: string;
  status: string;
  meetingLink?: string;
}

interface TimeSlot {
  start: string;
  end: string;
  available: boolean;
}

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [bookingPages, setBookingPages] = useState<BookingPage[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showBookingDialog, setShowBookingDialog] = useState(false);
  const [showCreatePageDialog, setShowCreatePageDialog] = useState(false);
  const [availableSlots, setAvailableSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);

  const [newPage, setNewPage] = useState({
    name: '',
    description: '',
    duration: 30,
    timezone: 'America/Mexico_City',
  });

  const [booking, setBooking] = useState({
    bookingPageId: '',
    title: '',
    date: '',
    time: '',
    name: '',
    email: '',
    notes: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [meetingsRes, pagesRes] = await Promise.all([
        fetch('/api/calendar?action=getMeetings&email=user@example.com'),
        fetch('/api/calendar?action=getBookingPages'),
      ]);

      const meetingsData = await meetingsRes.json();
      const pagesData = await pagesRes.json();

      if (meetingsData.success) setMeetings(meetingsData.meetings);
      if (pagesData.success) setBookingPages(pagesData.bookingPages);
    } catch (error) {
      console.error('Error al cargar datos:', error);
    }
    setLoading(false);
  }

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDay = firstDay.getDay();

    const days: (number | null)[] = [];
    for (let i = 0; i < startingDay; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const getMeetingsForDay = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    return meetings.filter(meeting => {
      const meetingDate = new Date(meeting.startTime);
      return meetingDate.toDateString() === date.toDateString();
    });
  };

  const isToday = (day: number) => {
    const today = new Date();
    return day === today.getDate() && 
           currentDate.getMonth() === today.getMonth() && 
           currentDate.getFullYear() === today.getFullYear();
  };

  const navigateMonth = (direction: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + direction);
    setCurrentDate(newDate);
  };

  const handleDateClick = async (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    setSelectedDate(date);
    
    if (booking.bookingPageId) {
      await loadAvailableSlots(date);
    }
  };

  const loadAvailableSlots = async (date: Date) => {
    try {
      const dateStr = date.toISOString().split('T')[0];
      const res = await fetch(`/api/calendar?action=getAvailableSlots&bookingPageId=${booking.bookingPageId}&date=${dateStr}`);
      const data = await res.json();
      if (data.success) {
        setAvailableSlots(data.slots);
      }
    } catch (error) {
      console.error('Error al cargar horarios:', error);
    }
  };

  const handleBookingPageChange = (pageId: string) => {
    setBooking({ ...booking, bookingPageId: pageId });
    if (selectedDate) {
      loadAvailableSlots(selectedDate);
    }
  };

  const createBookingPage = async () => {
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createBookingPage',
          ...newPage,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setBookingPages([...bookingPages, data.bookingPage]);
        setShowCreatePageDialog(false);
        setNewPage({ name: '', description: '', duration: 30, timezone: 'America/Mexico_City' });
      }
    } catch (error) {
      console.error('Error al crear página:', error);
    }
  };

  const bookMeeting = async () => {
    if (!booking.bookingPageId || !booking.date || !booking.time || !booking.name || !booking.email) {
      return;
    }

    try {
      const startTime = new Date(`${booking.date}T${booking.time}`);
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'scheduleMeeting',
          bookingPageId: booking.bookingPageId,
          title: booking.title,
          startTime: startTime.toISOString(),
          attendeeName: booking.name,
          attendeeEmail: booking.email,
          attendeeNotes: booking.notes,
          hostEmail: 'tu@email.com',
          hostName: 'Tu Nombre',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setMeetings([...meetings, data.meeting]);
        setShowBookingDialog(false);
        setBooking({ bookingPageId: '', title: '', date: '', time: '', name: '', email: '', notes: '' });
      }
    } catch (error) {
      console.error('Error al agendar:', error);
    }
  };

  const days = getDaysInMonth(currentDate);

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold">Calendario</h1>
          <p className="text-zinc-400">Programa y gestiona reuniones</p>
        </div>
        <div className="flex gap-2">
          <Dialog open={showCreatePageDialog} onOpenChange={setShowCreatePageDialog}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Plus className="h-4 w-4 mr-2" />
                Nueva Página de Reserva
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Crear Página de Reserva</DialogTitle>
                <DialogDescription>Crea una página para que others reserven reuniones contigo</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Nombre de la Página</label>
                  <Input
                    placeholder="ej., Consulta de 30 minutos"
                    value={newPage.name}
                    onChange={(e) => setNewPage({ ...newPage, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Descripción</label>
                  <Input
                    placeholder="¿De qué trata esta reunión?"
                    value={newPage.description}
                    onChange={(e) => setNewPage({ ...newPage, description: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Duración (minutos)</label>
                  <Select
                    value={newPage.duration.toString()}
                    onValueChange={(v) => setNewPage({ ...newPage, duration: parseInt(v) })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15">15 minutos</SelectItem>
                      <SelectItem value="30">30 minutos</SelectItem>
                      <SelectItem value="45">45 minutos</SelectItem>
                      <SelectItem value="60">60 minutos</SelectItem>
                      <SelectItem value="90">90 minutos</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button onClick={createBookingPage} className="w-full">
                  Crear Página
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={showBookingDialog} onOpenChange={setShowBookingDialog}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Reservar Reunión
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Reservar una Reunión</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Seleccionar Tipo de Reunión</label>
                  <Select value={booking.bookingPageId} onValueChange={handleBookingPageChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Elige un tipo de reunión" />
                    </SelectTrigger>
                    <SelectContent>
                      {bookingPages.map(page => (
                        <SelectItem key={page.id} value={page.id}>
                          {page.name} ({page.duration}min)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {booking.bookingPageId && (
                  <>
                    <div>
                      <label className="block text-sm font-medium mb-2">Título de la Reunión</label>
                      <Input
                        placeholder="¿Qué quieres discutir?"
                        value={booking.title}
                        onChange={(e) => setBooking({ ...booking, title: e.target.value })}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Fecha</label>
                        <Input
                          type="date"
                          value={booking.date}
                          onChange={(e) => setBooking({ ...booking, date: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Hora</label>
                        <Select value={booking.time} onValueChange={(v) => setBooking({ ...booking, time: v })}>
                          <SelectTrigger>
                            <SelectValue placeholder="Seleccionar hora" />
                          </SelectTrigger>
                          <SelectContent>
                            {availableSlots.filter(s => s.available).map(slot => (
                              <SelectItem key={slot.start} value={slot.start.split('T')[1]?.slice(0, 5)}>
                                {new Date(slot.start).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium mb-2">Tu Nombre</label>
                        <Input
                          placeholder="Juan Pérez"
                          value={booking.name}
                          onChange={(e) => setBooking({ ...booking, name: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2">Tu Email</label>
                        <Input
                          type="email"
                          placeholder="juan@ejemplo.com"
                          value={booking.email}
                          onChange={(e) => setBooking({ ...booking, email: e.target.value })}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium mb-2">Notas (opcional)</label>
                      <Input
                        placeholder="Algo más que debamos saber?"
                        value={booking.notes}
                        onChange={(e) => setBooking({ ...booking, notes: e.target.value })}
                      />
                    </div>
                  </>
                )}

                <Button onClick={bookMeeting} className="w-full" disabled={!booking.bookingPageId || !booking.date || !booking.time}>
                  Confirmar Reserva
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Tabs defaultValue="calendar" className="space-y-4">
        <TabsList>
          <TabsTrigger value="calendar">Calendario</TabsTrigger>
          <TabsTrigger value="meetings">Próximas Reuniones</TabsTrigger>
          <TabsTrigger value="booking-pages">Páginas de Reserva</TabsTrigger>
        </TabsList>

        <TabsContent value="calendar">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="flex items-center gap-4">
                <Button variant="outline" size="icon" onClick={() => navigateMonth(-1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <CardTitle>{MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}</CardTitle>
                <Button variant="outline" size="icon" onClick={() => navigateMonth(1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <Button variant="ghost" onClick={() => setCurrentDate(new Date())}>
                Hoy
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-7 gap-1">
                {DAYS.map(day => (
                  <div key={day} className="text-center text-sm font-medium text-zinc-400 py-2">
                    {day}
                  </div>
                ))}
                {days.map((day, index) => {
                  const dayMeetings = day ? getMeetingsForDay(day) : [];
                  return (
                    <div
                      key={index}
                      className={`min-h-[100px] border border-zinc-800 p-1 ${
                        day ? 'cursor-pointer hover:bg-zinc-800/50' : 'bg-zinc-900/30'
                      } ${isToday(day || 0) ? 'bg-zinc-800' : ''}`}
                      onClick={() => day && handleDateClick(day)}
                    >
                      {day && (
                        <>
                          <div className={`text-sm mb-1 ${isToday(day) ? 'text-cyan-400 font-bold' : ''}`}>
                            {day}
                          </div>
                          <div className="space-y-1">
                            {dayMeetings.slice(0, 2).map(meeting => (
                              <div
                                key={meeting.id}
                                className="text-xs bg-cyan-500/20 text-cyan-400 px-1 py-0.5 rounded truncate"
                              >
                                {new Date(meeting.startTime).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })} {meeting.title}
                              </div>
                            ))}
                            {dayMeetings.length > 2 && (
                              <div className="text-xs text-zinc-500">
                                +{dayMeetings.length - 2} más
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="meetings">
          <div className="space-y-4">
            {meetings.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <CalendarIcon className="h-12 w-12 text-zinc-600 mb-4" />
                  <p className="text-zinc-400">No hay reuniones próximas</p>
                </CardContent>
              </Card>
            ) : (
              meetings.map(meeting => (
                <Card key={meeting.id}>
                  <CardContent className="pt-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-semibold text-lg">{meeting.title}</h3>
                        <div className="flex items-center gap-4 mt-2 text-sm text-zinc-400">
                          <span className="flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {new Date(meeting.startTime).toLocaleString('es-MX', { 
                              weekday: 'short', 
                              month: 'short', 
                              day: 'numeric',
                              hour: '2-digit', 
                              minute: '2-digit' 
                            })}
                          </span>
                          <span className="flex items-center gap-1">
                            <Users className="h-4 w-4" />
                            {meeting.attendeeName}
                          </span>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {meeting.meetingLink && (
                          <Button variant="outline" size="sm" asChild>
                            <a href={meeting.meetingLink} target="_blank" rel="noopener noreferrer">
                              <Video className="h-4 w-4 mr-1" />
                              Unirse
                            </a>
                          </Button>
                        )}
                        <Badge variant={meeting.status === 'confirmed' ? 'default' : 'secondary'}>
                          {meeting.status === 'confirmed' ? 'Confirmada' : meeting.status}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>

        <TabsContent value="booking-pages">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookingPages.map(page => (
              <Card key={page.id}>
                <CardHeader>
                  <CardTitle className="text-lg">{page.name}</CardTitle>
                  <CardDescription>{page.description || 'Sin descripción'}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-400">Duración</span>
                      <span>{page.duration} min</span>
                    </div>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-zinc-400">Zona Horaria</span>
                      <span>{page.timezone}</span>
                    </div>
                    <div className="pt-2">
                      <Button variant="outline" size="sm" className="w-full">
                        <ExternalLink className="h-4 w-4 mr-2" />
                        Compartir Enlace
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {bookingPages.length === 0 && (
              <Card className="col-span-full">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <CalendarIcon className="h-12 w-12 text-zinc-600 mb-4" />
                  <p className="text-zinc-400 mb-4">No hay páginas de reserva aún</p>
                  <Button onClick={() => setShowCreatePageDialog(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Crea Tu Primera Página
                  </Button>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}