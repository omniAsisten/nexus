import { NextRequest, NextResponse } from 'next/server';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

const RATE_LIMITS: Record<string, { limit: number; windowMs: number }> = {
  '/api/auth/login': { limit: 5, windowMs: 15 * 60 * 1000 },
  '/api/auth/register': { limit: 3, windowMs: 60 * 60 * 1000 },
  '/api/pipeline/run': { limit: 10, windowMs: 60 * 1000 },
  '/api/email/automate': { limit: 20, windowMs: 60 * 1000 },
  '/api/scraper/minvu': { limit: 30, windowMs: 60 * 1000 },
  default: { limit: 100, windowMs: 60 * 1000 }
};

function getClientId(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const ip = forwarded ? forwarded.split(',')[0].trim() : 'unknown';
  const userAgent = request.headers.get('user-agent') || 'unknown';
  return `${ip}:${userAgent.substring(0, 50)}`;
}

function checkRateLimit(path: string, clientId: string): { allowed: boolean; remaining: number; resetAt: number } {
  const config = RATE_LIMITS[path] || RATE_LIMITS.default;
  const now = Date.now();
  
  let entry = rateLimitStore.get(clientId);
  
  if (!entry || now > entry.resetAt) {
    entry = {
      count: 0,
      resetAt: now + config.windowMs
    };
  }
  
  entry.count++;
  rateLimitStore.set(clientId, entry);
  
  const remaining = Math.max(0, config.limit - entry.count);
  const allowed = entry.count <= config.limit;
  
  return { allowed, remaining, resetAt: entry.resetAt };
}

function cleanupExpiredEntries(): void {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetAt) {
      rateLimitStore.delete(key);
    }
  }
}

setInterval(cleanupExpiredEntries, 5 * 60 * 1000);

export function rateLimit(path: string) {
  return function (request: NextRequest): NextResponse | null {
    const clientId = getClientId(request);
    const { allowed, remaining, resetAt } = checkRateLimit(path, clientId);
    
    const response = allowed ? NextResponse.next() : NextResponse.json(
      { error: 'Demasiadas solicitudes. Intenta más tarde.' },
      { status: 429 }
    );
    
    response.headers.set('X-RateLimit-Limit', String(RATE_LIMITS[path]?.limit || RATE_LIMITS.default.limit));
    response.headers.set('X-RateLimit-Remaining', String(remaining));
    response.headers.set('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
    
    return response;
  };
}

export function securityHeaders(): void {
  // Headers already configured in vercel.json
}

export function validateTenantAccess(
  request: NextRequest,
  tenantId: string
): boolean {
  const authTenantId = request.headers.get('x-tenant-id');
  return authTenantId === tenantId;
}

export function corsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': process.env.NODE_ENV === 'production' 
      ? process.env.NEXT_PUBLIC_APP_URL || '' 
      : '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-tenant-id',
    'Access-Control-Allow-Credentials': 'true'
  };
}

export function optionsResponse(request: NextRequest): NextResponse {
  const cors = corsHeaders();
  const response = new NextResponse(null, { status: 204 });
  
  Object.entries(cors).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  
  return response;
}
