'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { 
  Search, 
  Mail, 
  BarChart3, 
  Calendar, 
  Database, 
  Users, 
  Target,
  Zap,
  ArrowRight,
  CheckCircle,
  TrendingUp,
  Bot,
  MessageSquare,
  ExternalLink,
  Play
} from 'lucide-react';

interface Stats {
  leadsFound: number;
  activeSequences: number;
  meetingsScheduled: number;
  conversionRate: number;
}

interface RecentActivity {
  id: string;
  type: string;
  description: string;
  time: string;
}

export default function AppOverview() {
  const [stats, setStats] = useState<Stats>({
    leadsFound: 0,
    activeSequences: 0,
    meetingsScheduled: 0,
    conversionRate: 0,
  });

  const [activities, setActivities] = useState<RecentActivity[]>([]);

  const features = [
    {
      title: 'LinkedIn Scraper',
      description: 'Encuentra leads automáticamente en LinkedIn Jobs',
      icon: Search,
      href: '/scraper',
      color: 'from-blue-500 to-cyan-500',
      status: 'ready',
    },
    {
      title: 'Email Sequences',
      description: 'Automatiza tu embudo de ventas',
      icon: Mail,
      href: '/sequences',
      color: 'from-purple-500 to-pink-500',
      status: 'ready',
    },
    {
      title: 'Analytics',
      description: 'Dashboard ejecutivo con KPIs',
      icon: BarChart3,
      href: '/analytics',
      color: 'from-green-500 to-emerald-500',
      status: 'ready',
    },
    {
      title: 'Calendar',
      description: 'Agenda reuniones automáticamente',
      icon: Calendar,
      href: '/calendar',
      color: 'from-orange-500 to-yellow-500',
      status: 'ready',
    },
  ];

  const capabilities = [
    'Scraping de LinkedIn Jobs',
    'Extracción de contactos',
    'Lead scoring automático',
    'Secuencias de email',
    'A/B testing',
    'Booking pages',
    'Integración con Google Calendar',
    'Webhooks para integraciones',
    'Validación de emails',
    'Analytics en tiempo real',
    'Exportación CSV/JSON',
    'Dashboard ejecutivo',
  ];

  return (
    <div className="min-h-screen bg-[#050505] text-white">
      {/* Header */}
      <div className="border-b border-white/5 bg-black/20 backdrop-blur-xl">
        <div className="container mx-auto px-6 py-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-cyan-400 to-blue-500 bg-clip-text text-transparent">
                Nexus Agent
              </h1>
              <p className="text-zinc-400 mt-2 text-lg">
                Tu asistente de ventas con IA
              </p>
            </div>
            <Badge variant="outline" className="text-green-400 border-green-400/30 bg-green-400/10">
              <Zap className="h-3 w-3 mr-1" />
              Sistema Activo
            </Badge>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-6 py-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-zinc-900/40 border-white/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Leads Encontrados</p>
                  <div className="text-3xl font-bold mt-1">{stats.leadsFound}</div>
                </div>
                <div className="p-3 bg-blue-500/20 rounded-xl">
                  <Database className="h-6 w-6 text-blue-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/40 border-white/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Secuencias Activas</p>
                  <div className="text-3xl font-bold mt-1">{stats.activeSequences}</div>
                </div>
                <div className="p-3 bg-purple-500/20 rounded-xl">
                  <Mail className="h-6 w-6 text-purple-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/40 border-white/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Reuniones</p>
                  <div className="text-3xl font-bold mt-1">{stats.meetingsScheduled}</div>
                </div>
                <div className="p-3 bg-orange-500/20 rounded-xl">
                  <Calendar className="h-6 w-6 text-orange-400" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/40 border-white/5">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-zinc-400 text-sm">Conversión</p>
                  <div className="text-3xl font-bold mt-1">{stats.conversionRate}%</div>
                </div>
                <div className="p-3 bg-green-500/20 rounded-xl">
                  <Target className="h-6 w-6 text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Features */}
        <div className="mb-8">
          <h2 className="text-2xl font-semibold mb-4 flex items-center gap-2">
            <Bot className="h-6 w-6 text-cyan-400" />
            Módulos del Agente
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {features.map((feature) => (
              <Link key={feature.href} href={feature.href}>
                <Card className="h-full bg-zinc-900/40 border-white/5 hover:border-white/10 transition-all cursor-pointer group">
                  <CardHeader>
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-3 group-hover:scale-110 transition-transform`}>
                      <feature.icon className="h-6 w-6 text-white" />
                    </div>
                    <CardTitle className="text-lg">{feature.title}</CardTitle>
                    <CardDescription className="text-zinc-400">
                      {feature.description}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="bg-green-500/10 text-green-400 border-green-500/20">
                        {feature.status === 'ready' ? 'Listo' : 'Coming Soon'}
                      </Badge>
                      <ArrowRight className="h-4 w-4 text-zinc-500 group-hover:text-cyan-400 group-hover:translate-x-1 transition-all" />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Capabilities */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card className="bg-zinc-900/40 border-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-400" />
                Funcionalidades Activas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {capabilities.map((cap, index) => (
                  <div key={index} className="flex items-center gap-2 text-sm">
                    <CheckCircle className="h-4 w-4 text-green-400 flex-shrink-0" />
                    <span className="text-zinc-300">{cap}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900/40 border-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-cyan-400" />
                Cómo Usar el Agente
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-cyan-500/20 text-cyan-400 flex items-center justify-center flex-shrink-0 font-bold">
                    1
                  </div>
                  <div>
                    <div className="font-medium">Busca Leads</div>
                    <div className="text-sm text-zinc-400">Ve a /scraper y busca trabajos en LinkedIn</div>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-purple-500/20 text-purple-400 flex items-center justify-center flex-shrink-0 font-bold">
                    2
                  </div>
                  <div>
                    <div className="font-medium">Crea Secuencias</div>
                    <div className="text-sm text-zinc-400">Configura emails automáticos en /sequences</div>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center flex-shrink-0 font-bold">
                    3
                  </div>
                  <div>
                    <div className="font-medium">Agenda Reuniones</div>
                    <div className="text-sm text-zinc-400">Crea booking pages en /calendar</div>
                  </div>
                </div>
                <div className="flex gap-4">
                  <div className="w-8 h-8 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center flex-shrink-0 font-bold">
                    4
                  </div>
                  <div>
                    <div className="font-medium">Analiza Resultados</div>
                    <div className="text-sm text-zinc-400">Mira métricas en /analytics</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <div className="mt-8">
          <h2 className="text-2xl font-semibold mb-4">Acciones Rápidas</h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/scraper">
              <Button className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500">
                <Search className="h-4 w-4 mr-2" />
                Buscar Leads
              </Button>
            </Link>
            <Link href="/sequences">
              <Button variant="outline" className="border-purple-500/30 text-purple-400 hover:bg-purple-500/10">
                <Mail className="h-4 w-4 mr-2" />
                Crear Secuencia
              </Button>
            </Link>
            <Link href="/calendar">
              <Button variant="outline" className="border-orange-500/30 text-orange-400 hover:bg-orange-500/10">
                <Calendar className="h-4 w-4 mr-2" />
                Nueva Reunión
              </Button>
            </Link>
            <Link href="/analytics">
              <Button variant="outline" className="border-green-500/30 text-green-400 hover:bg-green-500/10">
                <BarChart3 className="h-4 w-4 mr-2" />
                Ver Analytics
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}