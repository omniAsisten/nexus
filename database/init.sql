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

-- Índices para optimización
CREATE INDEX IF NOT EXISTS idx_agents_tenant_id ON nexus.agents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_agents_type ON nexus.agents(type);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_id ON nexus.leads(tenant_id);
CREATE INDEX IF NOT EXISTS idx_leads_score ON nexus.leads(score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status ON nexus.leads(status);
CREATE INDEX IF NOT EXISTS idx_actions_tenant_id ON nexus.actions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_actions_agent_id ON nexus.actions(agent_id);
CREATE INDEX IF NOT EXISTS idx_actions_timestamp ON nexus.actions(timestamp DESC);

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