import { Inngest } from 'inngest';

export const inngest = new Inngest({
  id: 'nexus-agent',
  eventKey: process.env.INNGEST_EVENT_KEY,
});

export const FUNCTION_IDS = {
  HUNTER_CYCLE: 'nexus/hunter-cycle',
  FARMER_CYCLE: 'nexus/farmer-cycle',
  EMAIL_SEQUENCE: 'nexus/email-sequence',
  SCRAPE_MINVU: 'nexus/scrape-minvu',
  SCORE_LEADS: 'nexus/score-leads',
  CLEANUP_SESSIONS: 'nexus/cleanup-sessions',
} as const;

export type FunctionId = typeof FUNCTION_IDS[keyof typeof FUNCTION_IDS];

export { inngest as client };
