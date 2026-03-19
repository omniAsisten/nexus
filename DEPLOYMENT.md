# 🚀 Guía de Deployment - Nexus Agent

## Tabla de Contenidos
1. [Preparación del Entorno](#preparación-del-entorno)
2. [Configuración de Variables](#configuración-de-variables)
3. [Base de Datos](#base-de-datos)
4. [Integraciones](#integraciones)
5. [Deploy en Vercel](#deploy-en-vercel)
6. [Automatización](#automatización)
7. [Monitoreo](#monitoreo)

---

## Preparación del Entorno

### Requisitos
- Node.js 18+
- npm/yarn/pnpm
- Cuenta en Vercel
- Cuenta en INGFORGE
- Cuenta en Resend
- Cuenta en Google Cloud Console

### Clonar y Instalar

```bash
cd nexus-agent
npm install
```

---

## Configuración de Variables

### 1. Variables Obligatorias

Crea `.env.local` basado en `.env.example`:

```bash
# INGFORGE (Solicitar credenciales)
NEXT_PUBLIC_INGFORGE_URL=https://tu-proyecto.us-west.insforge.app
NEXT_PUBLIC_INGFORGE_ANON_KEY=tu_anon_key

# Resend (https://resend.com)
RESEND_API_KEY=re_tu_api_key
EMAIL_FROM_DOMAIN=tu-dominio.com

# Tenant (Desarrollo)
DEFAULT_TENANT_ID=ediflow-001
```

### 2. Variables de Tenant (Ediflow)

```bash
# Scoring
TENANT_MIN_BUILDINGS=5
TENANT_MIN_UNITS=50
TENANT_ALERT_THRESHOLD=80
TENANT_TARGET_ZONES=Santiago Centro,Las Condes,Ñuñoa,Providencia,Vitacura

# Pitch
TENANT_PRODUCT_NAME=Ediflow
TENANT_PAIN_POINT=riesgo de multas por la Ley 21.442
TENANT_OFFER=Primer mes gratis — Plan Fundadores
TENANT_PITCH_TECHNIQUE=loss_aversion
```

### 3. Google Calendar OAuth

```bash
# Google Cloud Console (https://console.cloud.google.com)
GOOGLE_CLIENT_ID=tu_client_id
GOOGLE_CLIENT_SECRET=tu_client_secret
GOOGLE_REDIRECT_URI=https://tu-dominio.com/api/calendar/callback
```

**Pasos para Google OAuth:**
1. Crear proyecto en Google Cloud Console
2. Habilitar Google Calendar API
3. Crear credenciales OAuth 2.0
4. Agregar URIs de redirección

---

## Base de Datos

### Ejecutar Schema

1. Acceder al dashboard de INGFORGE
2. Ejecutar el script `database/init.sql`

```sql
-- O vía API de INGFORGE
-- El schema crea:
-- - nexus.tenants
-- - nexus.agents  
-- - nexus.leads
-- - nexus.actions
-- - nexus.calendars
-- - nexus.meetings
-- - nexus.email_sequences
-- - nexus.email_tracking
```

### Índices y RLS

El schema incluye:
- Índices para queries frecuentes
- Row-Level Security (RLS) para multi-tenancy
- Triggers para updated_at automático

---

## Automatización con Inngest

### Configuración

Inngest proporciona workers robustos para ejecutar tareas en segundo plano.

1. Crear cuenta en https://inngest.com
2. Crear un nuevo proyecto
3. Obtener el Event Key

```bash
# Variable de entorno requerida
INNGEST_EVENT_KEY=your_inngest_event_key
```

### Funciones Disponibles

| Función | Schedule | Descripción |
|---------|----------|-------------|
| `hunter-cycle` | `0 */6 * * *` | Ejecuta Hunter cada 6 horas |
| `farmer-cycle` | `0 */4 * * *` | Ejecuta Farmer cada 4 horas |
| `email-sequence` | `0 9 * * *` | Envía emails a leads calientes |
| `scrape-minvu` | `0 */12 * * *` | Scraping de MINVU |
| `cleanup-sessions` | `0 3 * * *` | Limpia sesiones expiradas |

### Trigger Manual

```bash
# Trigger vía API
curl -X POST https://tu-dominio.com/api/inngest/trigger \
  -H "Content-Type: application/json" \
  -d '{"action": "run_hunter"}'

curl -X POST https://tu-dominio.com/api/inngest/trigger \
  -H "Content-Type: application/json" \
  -d '{"action": "run_farmer"}'
```

### Endpoints Inngest

- `/api/inngest` - Servidor de funciones (no modificar)
- `/api/inngest/trigger` - Trigger manual de funciones

---

## Exportación de Leads

### Exportar desde UI

1. Ir a `/export`
2. Seleccionar filtros (estado, fuente, score, fechas)
3. Elegir formato (CSV o JSON)
4. Hacer clic en "Descargar"

### Exportar desde API

```bash
# CSV básico
curl "https://tu-dominio.com/api/leads/export?format=csv" \
  -o leads.csv

# Con filtros
curl "https://tu-dominio.com/api/leads/export?format=csv&status=QUALIFIED,CONTACTED&minScore=70" \
  -o hot_leads.csv

# JSON
curl "https://tu-dominio.com/api/leads/export?format=json" \
  -o leads.json
```

### Parámetros de Filtro

| Parámetro | Descripción |
|------------|-------------|
| `format` | `csv` o `json` |
| `status` | Estados separados por coma (NEW,QUALIFIED,CONTACTED) |
| `source` | Fuentes separadas por coma (Minvu,LinkedIn) |
| `minScore` | Score mínimo (0-100) |
| `maxScore` | Score máximo (0-100) |
| `dateFrom` | Fecha inicio (YYYY-MM-DD) |
| `dateTo` | Fecha fin (YYYY-MM-DD) |
| `all` | `true` para incluir todos (sin límite de 1000) |

---

## Integraciones

### Resend (Email)

1. Crear cuenta en https://resend.com
2. Agregar dominio verificado
3. Crear API key
4. Configurar DNS (DKIM, SPF, DMARC)

### Google Calendar

1. Configurar OAuth en Google Cloud Console
2. Agregar las siguientes URLs como URIs autorizadas:
   - `http://localhost:3000/api/calendar/callback` (desarrollo)
   - `https://tu-dominio.com/api/calendar/callback` (producción)

### MINVU Scraper

El scraping de MINVU usa Puppeteer. Para producción considerar:
- Usar servicios como ScrapingBee o ScrapingAnt
- Implementar caching de resultados
- Respetar rate limits del sitio

---

## Deploy en Vercel

### 1. Conectar Repo

```bash
vercel
```

### 2. Configurar Variables

En el dashboard de Vercel:
1. Ir a Settings → Environment Variables
2. Agregar todas las variables de `.env.example`
3. Para producción, usar valores reales

### 3. Dominio Personalizado

1. Ir a Settings → Domains
2. Agregar tu dominio
3. Configurar DNS según instrucciones de Vercel

### 4. Redesplegar

```bash
vercel --prod
```

---

## Automatización

### Cron Jobs (Vercel)

Usa Vercel Cron para automatizar el pipeline:

Crear `vercel.json` en la raíz:

```json
{
  "crons": [
    {
      "path": "/api/cron/hunter",
      "schedule": "0 */6 * * *"
    },
    {
      "path": "/api/cron/sdr",
      "schedule": "0 */4 * * *"
    }
  ]
}
```

### Pipeline API

La API `/api/pipeline/run` acepta:

```bash
# Ciclo completo
curl -X POST https://tu-dominio.com/api/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"action": "full_cycle", "minScore": 70}'

# Solo Hunter
curl -X POST https://tu-dominio.com/api/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"action": "run_hunter"}'

# Solo Email a leads calientes
curl -X POST https://tu-dominio.com/api/pipeline/run \
  -H "Content-Type: application/json" \
  -d '{"action": "email_hot_leads", "maxEmails": 20}'
```

### Secuencias de Email

Configura secuencias automáticas en `/api/sequences`:

```json
{
  "name": "Onboarding Ediflow",
  "steps": [
    { "day": 0, "subject": "Introducción", "template": "intro" },
    { "day": 3, "subject": "Caso de éxito", "template": "case_study" },
    { "day": 7, "subject": "Demo gratuita", "template": "demo" }
  ]
}
```

---

## Monitoreo

### Dashboard de Producción

Accede a `/production` para ver:
- Métricas en tiempo real
- Estado del pipeline
- Logs de ejecución
- Leads calientes

### Métricas Clave

| Métrica | Objetivo | Acción si bajo |
|---------|----------|----------------|
| Leads encontrados/día | >50 | Revisar scraping |
| Leads score >80 | >20% | Ajustar scoring |
| Emails abiertos | >25% | Mejorar subject lines |
| Demos agendadas | >5% | Revisar pitch |
| Tasa conversión | >3% | Optimizar follow-up |

### Logs

Los logs se guardan en:
- Vercel: Dashboard → Logs
- INGFORGE: Tabla `actions`
- Aplicación: Consola del navegador

### Alertas

Configurar webhooks para recibir notificaciones:

```bash
# En settings
WEBHOOK_URL=https://tu-sistema.com/webhook
```

---

## Checklist de Producción

- [ ] Variables de entorno configuradas en Vercel
- [ ] Dominio personalizado configurado
- [ ] DNS propagado (verificar con `dig`)
- [ ] SSL activo (automático en Vercel)
- [ ] Credenciales INGFORGE verificadas
- [ ] API key de Resend configurada
- [ ] Google OAuth funcionando
- [ ] Schema de base de datos ejecutado
- [ ] Cron jobs configurados
- [ ] Primer test del pipeline completado

---

## Soporte

Para problemas o dudas:
1. Revisar logs en Vercel
2. Verificar variables de entorno
3. Probar APIs con Postman/curl
4. Consultar documentación de INGFORGE

---

*Última actualización: Marzo 2026*
