import { NextRequest, NextResponse } from 'next/server';
// Force rebuild: switched to ingforge client
import { ingforge, getTenantId } from '@/lib/ingforge';

export async function POST(request: NextRequest) {
  try {
    const { leads } = await request.json();

    if (!leads || !Array.isArray(leads)) {
      return NextResponse.json(
        { error: 'Invalid leads data' },
        { status: 400 }
      );
    }

    const tenantId = getTenantId();
    
    // Process leads for upsert
    const upsertData = leads.map((lead: any) => ({
      email: lead.email,
      name: lead.name,
      company: lead.company || null,
      title: lead.title || null,
      region: lead.region || null,
      phone: lead.phone || null,
      source: lead.source || 'manual',
      status: lead.status || 'new',
      custom_fields: lead.customFields || {},
      tenant_id: tenantId
    })).filter(l => l.email); // Only upsert leads with email

    if (upsertData.length === 0) {
       return NextResponse.json({ success: true, count: 0, message: 'No valid leads with email to sync.' });
    }

    const { data, error } = await ingforge.database
      .from('leads')
      .upsert(upsertData, { 
        onConflict: 'email',
        ignoreDuplicates: false 
      })
      .select();

    if (error) {
      console.error('Error upserting leads:', error);
      return NextResponse.json(
        { error: 'Database sync failed: ' + error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ 
      success: true, 
      count: data?.length || 0,
      leads: data 
    });

  } catch (error) {
    console.error('Sync API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
