import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_PATHS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/health',
  '/api/scraper/minvu',
  '/api/scraper/extract',
  '/api/scraper/analyze',
];

const PROTECTED_PATHS_PREFIX = [
  '/api/leads',
  '/api/agents',
  '/api/calendar',
  '/api/email',
  '/api/demo',
  '/api/minvu',
  '/api/pipeline',
  '/api/cron',
  '/api/campaign',
  '/api/sequences',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith('/api/auth/')) {
    return NextResponse.next();
  }

  if (PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/')) {
    const isProtected = PROTECTED_PATHS_PREFIX.some(p => pathname.startsWith(p));
    
    if (isProtected) {
      const authHeader = request.headers.get('Authorization');
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return NextResponse.json(
          { error: 'Token de autenticación requerido' },
          { status: 401 }
        );
      }

      const response = NextResponse.next();
      response.headers.set('x-auth-status', 'authenticated');
      response.headers.set('x-tenant-id', process.env.DEFAULT_TENANT_ID || 'demo-tenant-001');
      
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/:path*',
  ],
};
