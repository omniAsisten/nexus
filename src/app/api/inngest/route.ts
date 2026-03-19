import { serve } from 'inngest/next';
import { inngest } from '@/lib/workers/client';
import { hunterCycle, farmerCycle, emailHotLeads, scrapeMinvu, cleanupSessions, scoreLead } from '@/lib/workers/functions';

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    hunterCycle,
    farmerCycle,
    emailHotLeads,
    scrapeMinvu,
    cleanupSessions,
    scoreLead,
  ],
});
