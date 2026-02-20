
const { createClient } = require('@insforge/sdk');

const INGFORGE_URL = "https://ji3xgmw4.us-west.insforge.app";
const INGFORGE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3OC0xMjM0LTU2NzgtOTBhYi1jZGVmMTIzNDU2NzgiLCJlbWFpbCI6ImFub25AaW5zZm9yZ2UuY29tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA3NDU5MDh9.LBI-D3UWiM6nGH-DjLWe4aMZETtHs_vLF9Nj8qM14v4";

const ingforge = createClient({
  baseUrl: INGFORGE_URL,
  anonKey: INGFORGE_ANON_KEY
});

async function inspect() {
  try {
    // Try to get check constraints - likely will fail due to permissions but worth a try
    // Or try to error out on a known table to see if it gives more info
    const { data, error } = await ingforge.database
      .from('leads')
      .select('*')
      .limit(1);
    
    if (error) console.error('Error selecting leads:', error);
    else console.log('Leads Sample:', data);

  } catch (err) {
    console.error('Inspection error:', err);
  }
}

inspect();
