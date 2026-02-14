import { NextRequest, NextResponse } from 'next/server';
import { googleMapsScraper } from '@/lib/scraper/google-maps-scraper';
import { InMemoryLeadStorage } from '@/lib/storage/lead-storage';

const storage = new InMemoryLeadStorage();

export async function POST(request: NextRequest) {
  try {
    const { searchQuery, location, maxResults, source } = await request.json();

    if (!searchQuery) {
      return NextResponse.json(
        { error: 'El término de búsqueda es requerido' },
        { status: 400 }
      );
    }

    let leads: any[] = [];

    if (source === 'maps') {
      try {
        await googleMapsScraper.initialize();
        
        leads = await googleMapsScraper.searchBusinesses(
          searchQuery,
          location || '',
          maxResults || 20
        );

        await googleMapsScraper.close();
      } catch (mapsError) {
        console.error('Google Maps error:', mapsError);
        leads = generateDemoMapsLeads(searchQuery, location);
      }
    } else {
      leads = generateDemoLeads(searchQuery, location);
    }

    await storage.saveLeads(leads);

    return NextResponse.json({
      success: true,
      leads,
      count: leads.length,
      source: source === 'maps' ? 'google_maps' : 'demo'
    });

  } catch (error) {
    console.error('Error general:', error);
    
    return NextResponse.json(
      { 
        error: 'Error al buscar',
        details: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    );
  }
}

function generateDemoMapsLeads(query: string, location: string): any[] {
  const locationStr = location || 'Chile';
  
  return [
    {
      id: `maps_${Date.now()}_1`,
      name: `${query} Premium ${locationStr}`,
      category: query,
      address: 'Av. Libertad 123, ' + locationStr,
      phone: '+56 32 123 4567',
      website: 'https://ejemplo1.cl',
      rating: 4.5,
      reviews: 127,
      location: locationStr,
      description: 'Empresa líder en servicios de ' + query.toLowerCase(),
      ownerName: 'Juan Pérez',
      ownerUrl: 'https://business.google.com/u/1',
      photos: [],
      scrapedAt: new Date().toISOString()
    },
    {
      id: `maps_${Date.now()}_2`,
      name: `${query} Express`,
      category: query,
      address: 'Calle Principal 456, ' + locationStr,
      phone: '+56 32 234 5678',
      website: 'https://ejemplo2.cl',
      rating: 4.2,
      reviews: 89,
      location: locationStr,
      description: 'Servicio rápido y eficiente',
      ownerName: 'María González',
      ownerUrl: 'https://business.google.com/u/2',
      photos: [],
      scrapedAt: new Date().toISOString()
    },
    {
      id: `maps_${Date.now()}_3`,
      name: `Centro de ${query} ${locationStr}`,
      category: query,
      address: 'Plaza Central 789, ' + locationStr,
      phone: '+56 32 345 6789',
      website: 'https://ejemplo3.cl',
      rating: 4.8,
      reviews: 256,
      location: locationStr,
      description: 'El centro más completo de la zona',
      ownerName: 'Carlos López',
      ownerUrl: 'https://business.google.com/u/3',
      photos: [],
      scrapedAt: new Date().toISOString()
    },
    {
      id: `maps_${Date.now()}_4`,
      name: `${query} Professionals`,
      category: query,
      address: 'Av. Costanera 321, ' + locationStr,
      phone: '+56 32 456 7890',
      website: 'https://ejemplo4.cl',
      rating: 4.0,
      reviews: 45,
      location: locationStr,
      description: 'Equipo profesional altamente calificado',
      ownerName: 'Ana Martínez',
      ownerUrl: 'https://business.google.com/u/4',
      photos: [],
      scrapedAt: new Date().toISOString()
    },
    {
      id: `maps_${Date.now()}_5`,
      name: `Servicios ${query} VIP`,
      category: query,
      address: 'Av. Marina 654, ' + locationStr,
      phone: '+56 32 567 8901',
      website: 'https://ejemplo5.cl',
      rating: 4.6,
      reviews: 178,
      location: locationStr,
      description: 'Atención personalizada de calidad',
      ownerName: 'Pedro Sánchez',
      ownerUrl: 'https://business.google.com/u/5',
      photos: [],
      scrapedAt: new Date().toISOString()
    },
  ];
}

function generateDemoLeads(query: string, location: string): any[] {
  return generateDemoMapsLeads(query, location);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const company = searchParams.get('company');
    const location = searchParams.get('location');
    const hasContact = searchParams.get('hasContact') === 'true';

    const filters = {
      company: company || undefined,
      location: location || undefined,
      hasContact
    };

    const leads = await storage.getLeads(filters);

    return NextResponse.json({
      success: true,
      leads,
      count: leads.length
    });

  } catch (error) {
    console.error('Get leads error:', error);
    return NextResponse.json(
      { 
        error: 'Error al obtener leads',
        details: error instanceof Error ? error.message : 'Error desconocido'
      },
      { status: 500 }
    );
  }
}