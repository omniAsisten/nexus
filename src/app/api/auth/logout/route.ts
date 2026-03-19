import { NextRequest, NextResponse } from 'next/server';
import { logoutUser } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ success: true });
    }

    const token = authHeader.substring(7);
    await logoutUser(token);

    const response = NextResponse.json({ success: true });
    response.cookies.delete('nexus_token');
    
    return response;
  } catch (error) {
    console.error('[Auth/Logout] Error:', error);
    return NextResponse.json({ success: true });
  }
}
