import { createClient } from "@insforge/sdk";

// Ingforge Configuration
const INGFORGE_URL = "https://ji3xgmw4.us-west.insforge.app";
const INGFORGE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3NDU5MDh9.LBI-D3UWiM6nGH-DjLWe4aMZETtHs_vLF9Nj8qM14v4";

export const ingforge = createClient({
  baseUrl: INGFORGE_URL,
  anonKey: INGFORGE_ANON_KEY
});

// Helper to ensure tenant isolation (for future auth implementation)
export const getTenantId = () => {
    // For prototype, we use a fixed tenant. In production, this comes from Auth context.
    return "demo-tenant-001";
};
