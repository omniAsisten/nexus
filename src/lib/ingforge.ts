import { createClient } from "@insforge/sdk";

// Ingforge Configuration via Environment Variables
const INGFORGE_URL = process.env.NEXT_PUBLIC_INGFORGE_URL || "";
const INGFORGE_ANON_KEY = process.env.NEXT_PUBLIC_INGFORGE_ANON_KEY || "";

if (!INGFORGE_URL || !INGFORGE_ANON_KEY) {
  console.warn("⚠️ INGFORGE credentials are not fully set in environment variables.");
}

export const ingforge = createClient({
  baseUrl: INGFORGE_URL,
  anonKey: INGFORGE_ANON_KEY
});

// Helper to ensure tenant isolation (for future auth implementation)
export const getTenantId = () => {
    // For prototype (Fase 1-3), we use a fixed tenant from env variable. 
    // In production (Fase 4), this will come from Auth context.
    return process.env.DEFAULT_TENANT_ID || "demo-tenant-001";
};
