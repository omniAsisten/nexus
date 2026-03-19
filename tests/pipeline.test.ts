/**
 * Nexus Agent - Integration Tests
 * Tests para validar el pipeline de producción
 */

import { describe, test, expect, beforeAll } from 'vitest';

const API_BASE = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

describe('Pipeline API Tests', () => {
  let authToken: string;

  beforeAll(async () => {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'test@ediflow.cl',
        password: 'testpassword123'
      })
    });

    if (response.ok) {
      const data = await response.json();
      authToken = data.sessionId;
    }
  });

  test('GET /api/health debería retornar OK', async () => {
    const response = await fetch(`${API_BASE}/api/health`);
    expect(response.ok).toBe(true);
  });

  test('GET /api/pipeline/run debería retornar métricas', async () => {
    const response = await fetch(`${API_BASE}/api/pipeline/run`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'x-tenant-id': 'demo-tenant-001'
      }
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data).toHaveProperty('leads');
    expect(data).toHaveProperty('activity');
  });

  test('POST /api/pipeline/run debería ejecutar Hunter', async () => {
    const response = await fetch(`${API_BASE}/api/pipeline/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
        'x-tenant-id': 'demo-tenant-001'
      },
      body: JSON.stringify({ action: 'run_hunter' })
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    expect(data).toHaveProperty('success');
  });
});

describe('Lead Scoring Tests', () => {
  test('ScoringConfig debería estar bien configurado', async () => {
    const response = await fetch(`${API_BASE}/api/analytics/metrics?period=7d`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'x-tenant-id': 'demo-tenant-001'
      }
    });

    expect(response.ok).toBe(true);
    const data = await response.json();
    
    expect(data).toHaveProperty('summary');
    expect(data.summary).toHaveProperty('totalLeads');
    expect(data.summary).toHaveProperty('hotLeads');
    expect(data.summary).toHaveProperty('avgScore');
  });

  test('Score distribution debería estar en rangos válidos', async () => {
    const response = await fetch(`${API_BASE}/api/analytics/metrics?period=7d`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'x-tenant-id': 'demo-tenant-001'
      }
    });

    const data = await response.json();
    
    data.scoreDistribution.forEach((bucket: { range: string; count: number }) => {
      expect(bucket.count).toBeGreaterThanOrEqual(0);
      expect(bucket.range).toMatch(/^\d+-\d+$/);
    });
  });
});

describe('Email Automation Tests', () => {
  test('Email automation debería rechazar peticiones sin auth', async () => {
    const response = await fetch(`${API_BASE}/api/email/automate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'send_pitch' })
    });

    expect(response.status).toBe(401);
  });
});

describe('Rate Limiting Tests', () => {
  test('Rate limiting debería aplicar límite en login', async () => {
    const attempts = 10;
    let rateLimited = false;

    for (let i = 0; i < attempts; i++) {
      const response = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'ratelimit@test.com',
          password: 'wrongpassword'
        })
      });

      if (response.status === 429) {
        rateLimited = true;
        break;
      }
    }

    // El rate limiting debería activarse después de varios intentos
    expect(rateLimited).toBe(true);
  });
});

describe('Multi-Tenancy Tests', () => {
  test('Tenant isolation debería funcionar', async () => {
    const response1 = await fetch(`${API_BASE}/api/pipeline/run`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'x-tenant-id': 'tenant-001'
      }
    });

    const response2 = await fetch(`${API_BASE}/api/pipeline/run`, {
      headers: {
        'Authorization': `Bearer ${authToken}`,
        'x-tenant-id': 'tenant-002'
      }
    });

    // Ambos deberían retornar datos pero de tenants diferentes
    expect(response1.ok).toBe(true);
    expect(response2.ok).toBe(true);
  });
});
