-- Inicialización de base de datos INGFORGE para Nexus Agent
-- Ejecutar este script en INGFORGE para configurar las tablas principales

-- Habilitar extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Crear schema principal
CREATE SCHEMA IF NOT EXISTS nexus;

-- Tabla de tenants para multi-tenancy
CREATE TABLE IF NOT EXISTS nexus.tenants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    plan VARCHAR(50) DEFAULT 'starter',
    settings JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de agentes (Hunter, Farmer)
CREATE TABLE IF NOT EXISTS nexus.agents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type VARCHAR(20) NOT NULL CHECK (type IN ('HUNTER', 'FARMER')),
    status VARCHAR(20) NOT NULL DEFAULT 'INACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'TRAINING')),
    config_json JSONB DEFAULT '{}',
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de leads/prospectos
CREATE TABLE IF NOT EXISTS nexus.leads (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    score INTEGER NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
    source VARCHAR(100) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'QUALIFIED', 'CONTACTED', 'CONVERTED', 'REJECTED')),
    metadata JSONB DEFAULT '{}',
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de acciones de agentes
CREATE TABLE IF NOT EXISTS nexus.actions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    agent_id UUID NOT NULL REFERENCES nexus.agents(id) ON DELETE CASCADE,
    action_type VARCHAR(20) NOT NULL CHECK (action_type IN ('SEARCH', 'QUALIFY', 'CONTACT', 'FOLLOWUP')),
    payload JSONB DEFAULT '{}',
    timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE
);

-- Tabla de calendarios conectados (Google Calendar, Outlook, etc.)
CREATE TABLE IF NOT EXISTS nexus.calendars (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider VARCHAR(20) NOT NULL CHECK (provider IN ('google', 'outlook', 'calcom', 'calendly')),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    timezone VARCHAR(50) DEFAULT 'America/Santiago',
    access_token TEXT,
    refresh_token TEXT,
    expires_at TIMESTAMP WITH TIME ZONE,
    is_primary BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de reuniones/demos
CREATE TABLE IF NOT EXISTS nexus.meetings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    booking_page_id UUID,
    lead_id UUID REFERENCES nexus.leads(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    start_time TIMESTAMP WITH TIME ZONE NOT NULL,
    end_time TIMESTAMP WITH TIME ZONE NOT NULL,
    timezone VARCHAR(50) DEFAULT 'America/Santiago',
    host_email VARCHAR(255) NOT NULL,
    host_name VARCHAR(255),
    attendee_email VARCHAR(255) NOT NULL,
    attendee_name VARCHAR(255),
    attendee_notes TEXT,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed')),
    meeting_link VARCHAR(500),
    calendar_event_id VARCHAR(255),
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de secuencias de email
CREATE TABLE IF NOT EXISTS nexus.email_sequences (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    steps JSONB NOT NULL DEFAULT '[]',
    is_active BOOLEAN DEFAULT true,
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de emails enviados (tracking)
CREATE TABLE IF NOT EXISTS nexus.email_tracking (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    lead_id UUID REFERENCES nexus.leads(id) ON DELETE SET NULL,
    sequence_id UUID REFERENCES nexus.email_sequences(id) ON DELETE SET NULL,
    message_id VARCHAR(255),
    subject VARCHAR(500) NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    delivered_at TIMESTAMP WITH TIME ZONE,
    opened_at TIMESTAMP WITH TIME ZONE,
    clicked_at TIMESTAMP WITH TIME ZONE,
    bounced_at TIMESTAMP WITH TIME ZONE,
    status VARCHAR(20) DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'opened', 'clicked', 'bounced', 'failed')),
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE
);

-- Tabla de usuarios por tenant
CREATE TABLE IF NOT EXISTS nexus.users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    name VARCHAR(255),
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('admin', 'user', 'viewer')),
    tenant_id UUID NOT NULL REFERENCES nexus.tenants(id) ON DELETE CASCADE,
    is_active BOOLEAN DEFAULT true,
    last_login_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Tabla de sesiones
CREATE TABLE IF NOT EXISTS nexus.sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES nexus.users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para users y sessions
CREATE INDEX IF NOT EXISTS idx_users_email ON nexus.users(email);
CREATE INDEX IF NOT EXISTS idx_users_tenant_id ON nexus.users(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON nexus.sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token ON nexus.sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON nexus.sessions(expires_at);

-- Índices para optimización
CREATE INDEX IF NOT EXISTS idx_agents_tenant_id ON nexus.agents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_agents_type ON nexus.agents(type);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_id ON nexus.leads(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leads_score ON nexus.leads(score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON nexus.leads(status);
CREATE INDEX IF NOT EXISTS idx_actions_tenant_id ON nexus.actions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_actions_agent_id ON nexus.actions(agent_id);
CREATE INDEX IF NOT EXISTS idx_actions_timestamp ON nexus.actions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_calendars_tenant_id ON nexus.calendars(tenant_id);
CREATE INDEX IF NOT EXISTS idx_calendars_primary ON nexus.calendars(tenant_id, is_primary) WHERE is_primary = true;
CREATE INDEX IF NOT EXISTS idx_meetings_tenant_id ON nexus.meetings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_meetings_lead_id ON nexus.meetings(lead_id);
CREATE INDEX IF NOT EXISTS idx_meetings_start_time ON nexus.meetings(start_time DESC);
CREATE INDEX IF NOT EXISTS idx_email_tracking_lead_id ON nexus.email_tracking(lead_id);
CREATE INDEX IF NOT EXISTS idx_email_tracking_status ON nexus.email_tracking(status);

-- Row Level Security (RLS)
ALTER TABLE nexus.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexus.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE nexus.actions ENABLE ROW LEVEL SECURITY;

-- Políticas RLS para agents
CREATE POLICY agents_tenant_policy ON nexus.agents
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Políticas RLS para leads
CREATE POLICY leads_tenant_policy ON nexus.leads
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Políticas RLS para actions
CREATE POLICY actions_tenant_policy ON nexus.actions
    USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- Trigger para actualizar timestamps
CREATE OR REPLACE FUNCTION nexus.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_agents_updated_at BEFORE UPDATE ON nexus.agents
    FOR EACH ROW EXECUTE FUNCTION nexus.update_updated_at_column();

CREATE TRIGGER update_leads_updated_at BEFORE UPDATE ON nexus.leads
    FOR EACH ROW EXECUTE FUNCTION nexus.update_updated_at_column();

-- Insertar tenant de demostración
INSERT INTO nexus.tenants (name, slug, plan, settings) 
VALUES 
    ('Demo Organization', 'demo', 'pro', '{"max_agents": 10, "max_leads": 1000}'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- Insertar agentes de demostración
INSERT INTO nexus.agents (type, status, config_json, tenant_id)
SELECT 
    'HUNTER', 
    'ACTIVE', 
    '{"search_keywords": ["SaaS", "startup"], "max_results": 50}'::jsonb,
    id 
FROM nexus.tenants 
WHERE slug = 'demo'
ON CONFLICT DO NOTHING;

INSERT INTO nexus.agents (type, status, config_json, tenant_id)
SELECT 
    'FARMER', 
    'ACTIVE', 
    '{"qualification_threshold": 70, "followup_days": 3}'::jsonb,
    id 
FROM nexus.tenants 
WHERE slug = 'demo'
ON CONFLICT DO NOTHING;

-- Vistas convenientes
CREATE OR REPLACE VIEW nexus.agent_summary AS
SELECT 
    a.id,
    a.type,
    a.status,
    COUNT(l.id) as leads_processed,
    COUNT(ac.id) as actions_performed,
    t.name as tenant_name,
    a.created_at
FROM nexus.agents a
LEFT JOIN nexus.leads l ON a.tenant_id = l.tenant_id
LEFT JOIN nexus.actions ac ON a.id = ac.agent_id
JOIN nexus.tenants t ON a.tenant_id = t.id
GROUP BY a.id, t.name;

CREATE OR REPLACE VIEW nexus.lead_metrics AS
SELECT 
    tenant_id,
    COUNT(*) as total_leads,
    AVG(score) as avg_score,
    COUNT(CASE WHEN status = 'QUALIFIED' THEN 1 END) as qualified_leads,
    COUNT(CASE WHEN status = 'CONVERTED' THEN 1 END) as converted_leads
FROM nexus.leads
GROUP BY tenant_id;

-- Crear función para obtener tenant_id actual
CREATE OR REPLACE FUNCTION nexus.set_current_tenant(tenant_uuid UUID)
RETURNS void AS $$
BEGIN
    PERFORM set_config('app.current_tenant_id', tenant_uuid::text, true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;