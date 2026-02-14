export type ScoreAction = 
  | 'email_opened'
  | 'email_clicked'
  | 'email_replied'
  | 'page_visited'
  | 'form_submitted'
  | 'meeting_scheduled'
  | 'demo_requested'
  | 'proposal_viewed'
  | 'deal_won'
  | 'social_engaged'
  | 'content_downloaded';

export interface LeadScoreRule {
  id: string;
  name: string;
  action: ScoreAction;
  points: number;
  recencyDays: number;
  maxPoints: number;
  enabled: boolean;
}

export interface LeadScore {
  leadId: string;
  totalScore: number;
  breakdown: ScoreBreakdown[];
  currentStage: string;
  predictedConversion: number;
  lastUpdated: Date;
}

export interface ScoreBreakdown {
  action: ScoreAction;
  points: number;
  count: number;
  lastOccurrence: Date;
}

export interface LeadScoreThresholds {
  stage: string;
  minScore: number;
  maxScore: number;
  color: string;
}

export const DEFAULT_SCORE_RULES: LeadScoreRule[] = [
  { id: 'rule_1', name: 'Email Opened', action: 'email_opened', points: 5, recencyDays: 30, maxPoints: 25, enabled: true },
  { id: 'rule_2', name: 'Email Clicked', action: 'email_clicked', points: 15, recencyDays: 60, maxPoints: 60, enabled: true },
  { id: 'rule_3', name: 'Email Replied', action: 'email_replied', points: 25, recencyDays: 90, maxPoints: 75, enabled: true },
  { id: 'rule_4', name: 'Page Visited', action: 'page_visited', points: 3, recencyDays: 30, maxPoints: 15, enabled: true },
  { id: 'rule_5', name: 'Form Submitted', action: 'form_submitted', points: 20, recencyDays: 90, maxPoints: 40, enabled: true },
  { id: 'rule_6', name: 'Meeting Scheduled', action: 'meeting_scheduled', points: 50, recencyDays: 180, maxPoints: 50, enabled: true },
  { id: 'rule_7', name: 'Demo Requested', action: 'demo_requested', points: 75, recencyDays: 180, maxPoints: 75, enabled: true },
  { id: 'rule_8', name: 'Proposal Viewed', action: 'proposal_viewed', points: 40, recencyDays: 90, maxPoints: 40, enabled: true },
  { id: 'rule_9', name: 'Deal Won', action: 'deal_won', points: 100, recencyDays: 365, maxPoints: 100, enabled: true },
  { id: 'rule_10', name: 'Social Engaged', action: 'social_engaged', points: 10, recencyDays: 30, maxPoints: 30, enabled: true },
  { id: 'rule_11', name: 'Content Downloaded', action: 'content_downloaded', points: 15, recencyDays: 60, maxPoints: 45, enabled: true },
];

export const SCORE_THRESHOLDS: LeadScoreThresholds[] = [
  { stage: 'cold', minScore: 0, maxScore: 25, color: '#94a3b8' },
  { stage: 'warm', minScore: 26, maxScore: 50, color: '#fbbf24' },
  { stage: 'hot', minScore: 51, maxScore: 100, color: '#f97316' },
  { stage: 'qualified', minScore: 101, maxScore: 175, color: '#22c55e' },
  { stage: 'opportunity', minScore: 176, maxScore: 250, color: '#3b82f6' },
  { stage: 'customer', minScore: 251, maxScore: Infinity, color: '#a855f7' },
];

export const STAGE_LABELS: Record<string, string> = {
  cold: 'Frío',
  warm: 'Cálido',
  hot: 'Caliente',
  qualified: 'Cualificado',
  opportunity: 'Oportunidad',
  customer: 'Cliente',
};

export class LeadScoringEngine {
  private scores: Map<string, LeadScore> = new Map();
  private rules: LeadScoreRule[] = DEFAULT_SCORE_RULES;

  constructor() {
    this.rules = [...DEFAULT_SCORE_RULES];
  }

  getRules(): LeadScoreRule[] {
    return this.rules;
  }

  updateRule(id: string, updates: Partial<LeadScoreRule>): LeadScoreRule | undefined {
    const index = this.rules.findIndex(r => r.id === id);
    if (index === -1) return undefined;

    this.rules[index] = { ...this.rules[index], ...updates };
    return this.rules[index];
  }

  getScore(leadId: string): LeadScore | undefined {
    return this.scores.get(leadId);
  }

  getAllScores(): LeadScore[] {
    return Array.from(this.scores.values());
  }

  getScoresByStage(stage: string): LeadScore[] {
    return this.getAllScores().filter(s => this.getStageFromScore(s.totalScore) === stage);
  }

  trackAction(leadId: string, action: ScoreAction): LeadScore {
    const rule = this.rules.find(r => r.action === action && r.enabled);
    if (!rule) {
      return this.getScore(leadId) || this.createInitialScore(leadId);
    }

    let score = this.scores.get(leadId);
    if (!score) {
      score = this.createInitialScore(leadId);
    }

    const existingBreakdown = score.breakdown.find(b => b.action === action);
    const now = new Date();

    if (existingBreakdown) {
      if (existingBreakdown.lastOccurrence) {
        const daysSinceLastAction = Math.floor(
          (now.getTime() - new Date(existingBreakdown.lastOccurrence).getTime()) / (1000 * 60 * 60 * 24)
        );
        
        if (daysSinceLastAction <= rule.recencyDays) {
          const newCount = existingBreakdown.count + 1;
          const potentialPoints = rule.points * newCount;
          
          if (potentialPoints <= rule.maxPoints) {
            existingBreakdown.points = potentialPoints;
            existingBreakdown.count = newCount;
            existingBreakdown.lastOccurrence = now;
          }
        } else {
          existingBreakdown.points = rule.points;
          existingBreakdown.count = 1;
          existingBreakdown.lastOccurrence = now;
        }
      }
    } else {
      score.breakdown.push({
        action,
        points: rule.points,
        count: 1,
        lastOccurrence: now,
      });
    }

    score.totalScore = score.breakdown.reduce((sum, b) => sum + b.points, 0);
    score.currentStage = this.getStageFromScore(score.totalScore);
    score.predictedConversion = this.calculatePredictedConversion(score.totalScore);
    score.lastUpdated = now;

    this.scores.set(leadId, score);
    return score;
  }

  private createInitialScore(leadId: string): LeadScore {
    return {
      leadId,
      totalScore: 0,
      breakdown: [],
      currentStage: 'cold',
      predictedConversion: 0.05,
      lastUpdated: new Date(),
    };
  }

  getStageFromScore(score: number): string {
    for (const threshold of SCORE_THRESHOLDS) {
      if (score >= threshold.minScore && score <= threshold.maxScore) {
        return threshold.stage;
      }
    }
    return 'cold';
  }

  private calculatePredictedConversion(score: number): number {
    if (score <= 25) return 0.05;
    if (score <= 50) return 0.15;
    if (score <= 100) return 0.30;
    if (score <= 175) return 0.50;
    if (score <= 250) return 0.70;
    return 0.90;
  }

  getLeaderboard(limit: number = 10): LeadScore[] {
    return this.getAllScores()
      .sort((a, b) => b.totalScore - a.totalScore)
      .slice(0, limit);
  }

  getScoreDistribution(): Record<string, number> {
    const distribution: Record<string, number> = {
      cold: 0,
      warm: 0,
      hot: 0,
      qualified: 0,
      opportunity: 0,
      customer: 0,
    };

    this.getAllScores().forEach(score => {
      distribution[score.currentStage]++;
    });

    return distribution;
  }

  getAverageScore(): number {
    const scores = this.getAllScores();
    if (scores.length === 0) return 0;
    return scores.reduce((sum, s) => sum + s.totalScore, 0) / scores.length;
  }
}

export const leadScoringEngine = new LeadScoringEngine();