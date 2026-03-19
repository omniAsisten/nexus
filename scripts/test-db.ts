import { createClient } from "@insforge/sdk";
import * as dotenv from 'dotenv';
import path from 'path';

// Load variables from .env.local
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const INGFORGE_URL = process.env.NEXT_PUBLIC_INGFORGE_URL || "";
const INGFORGE_ANON_KEY = process.env.NEXT_PUBLIC_INGFORGE_ANON_KEY || "";
const TENANT_ID = process.env.DEFAULT_TENANT_ID || "demo-tenant-001";

if (!INGFORGE_URL || !INGFORGE_ANON_KEY) {
  console.error("❌ Múltiples variables de entorno faltan. Asegúrate de configurar .env.local");
  process.exit(1);
}

const ingforge = createClient({
  baseUrl: INGFORGE_URL,
  anonKey: INGFORGE_ANON_KEY
});

async function runTest() {
  console.log(`Intentando conectar a DB en: ${INGFORGE_URL}`);
  console.log(`Usando tenant_id: ${TENANT_ID}`);
  try {
    const { data, error } = await ingforge.database
      .from('leads')
      .select('id')
      .eq('tenant_id', TENANT_ID)
      .limit(1);

    if (error) {
      console.error("❌ Falla en la conexión o se bloqueó por RLS. Detalles:", error.message);
      return;
    }

    console.log("✅ Conexión a INGFORGE exitosa y RLS comprobado. Acceso a datos:", Array.isArray(data));
  } catch (err) {
    console.error("❌ Error excepcional:", err);
  }
}

runTest();
