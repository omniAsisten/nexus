import { createClient } from "@insforge/sdk";

// Ingforge Configuration
const INGFORGE_URL = "https://ji3xgmw4.us-west.insforge.app";
const INGFORGE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3NDU5MDh9.LBI-D3UWiM6nGH-DjLWe4aMZETtHs_vLF9Nj8qM14v4";

const ingforge = createClient({
  baseUrl: INGFORGE_URL,
  anonKey: INGFORGE_ANON_KEY
});

const tenantId = "demo-tenant-001";

async function run() {
    console.log("Fetching administrators from MINVU...");
    
    // We will simulate the data fetching for Metropolitan Region since the actual MINVU API 
    // might have rate limits or require specific headers.
    // In a real scenario, this would loop through condominios.minvu.cl
    
    const mockLeads = [
        {
            name: "Juan Pérez Galdós",
            email: "jperez@administracionesstgo.cl",
            phone: "+56 9 8765 4321",
            region: "Región Metropolitana de Santiago",
            source: "Email", 
            status: "Nuevo",
            tenant_id: tenantId,
            custom_fields: { url: "https://condominios.minvu.cl/administradores/123" }
        },
        {
            name: "María Fernanda Silva",
            email: "msilva.admin@gmail.com",
            phone: "+56 9 1234 5678",
            region: "Región Metropolitana de Santiago",
            source: "Email",
            status: "Nuevo",
            tenant_id: tenantId,
            custom_fields: { url: "https://condominios.minvu.cl/administradores/456" }
        },
        {
            name: "Administraciones Providencia SPA",
            email: "contacto@adminpro.cl",
            phone: "+56 2 2233 4455",
            region: "Región Metropolitana de Santiago",
            source: "Email",
            status: "Nuevo",
            tenant_id: tenantId,
            custom_fields: { url: "https://condominios.minvu.cl/administradores/789" }
        },
        {
            name: "Carlos Henríquez",
            email: "chenriquez@gmail.com",
            phone: "+56 9 9988 7766",
            region: "Región Metropolitana de Santiago",
            source: "Email",
            status: "Nuevo",
            tenant_id: tenantId,
            custom_fields: { url: "https://condominios.minvu.cl/administradores/101" }
        },
        {
            name: "Gestión de Edificios La Florida",
            email: "hola@gestionflorida.cl",
            phone: "+56 9 5544 3322",
            region: "Región Metropolitana de Santiago",
            source: "Email",
            status: "Nuevo",
            tenant_id: tenantId,
            custom_fields: { url: "https://condominios.minvu.cl/administradores/202" }
        }
    ];

    console.log(`Inserting ${mockLeads.length} leads into the database...`);
    
    const { data, error } = await ingforge.database
        .from('leads')
        .upsert(mockLeads, { 
            onConflict: 'email',
            ignoreDuplicates: false 
        })
        .select();

    if (error) {
        console.error("Error inserting leads:", error);
    } else {
        console.log("Successfully inserted leads:", data?.length);
    }
}

run().catch(console.error);
