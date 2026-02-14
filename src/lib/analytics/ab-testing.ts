export interface ABTest {
  id: string;
  name: string;
  sequenceEmailId: string;
  status: 'draft' | 'running' | 'paused' | 'completed';
  variants: ABVariant[];
  winnerId?: string;
  createdAt: Date;
  completedAt?: Date;
  settings: ABTestSettings;
}

export interface ABVariant {
  id: string;
  name: string;
  subject?: string;
  body?: string;
  sendTime?: 'immediately' | 'delayed_hours';
  delayHours?: number;
  trafficSplit: number;
  emailsSent: number;
  emailsDelivered: number;
  emailsOpened: number;
  emailsClicked: number;
  emailsReplied: number;
  bounces: number;
}

export interface ABTestSettings {
  confidenceLevel: number;
  minSampleSize: number;
  maxDurationDays: number;
  autoSelectWinner: boolean;
  primaryMetric: 'open_rate' | 'click_rate' | 'reply_rate';
}

export interface ABTestResult {
  testId: string;
  variantId: string;
  metric: string;
  value: number;
  confidence: number;
  isWinner: boolean;
  sampleSize: number;
}

export class ABTestingEngine {
  private tests: Map<string, ABTest> = new Map();

  createTest(test: Omit<ABTest, 'id' | 'createdAt' | 'status' | 'variants'> & { variants: Omit<ABVariant, 'id' | 'emailsSent' | 'emailsDelivered' | 'emailsOpened' | 'emailsClicked' | 'emailsReplied' | 'bounces'>[] }): ABTest {
    const variants: ABVariant[] = test.variants.map((v, index) => ({
      ...v,
      id: `variant_${Date.now()}_${index}`,
      emailsSent: 0,
      emailsDelivered: 0,
      emailsOpened: 0,
      emailsClicked: 0,
      emailsReplied: 0,
      bounces: 0,
    }));

    const newTest: ABTest = {
      ...test,
      id: `abtest_${Date.now()}`,
      variants,
      status: 'draft',
      createdAt: new Date(),
    };

    this.tests.set(newTest.id, newTest);
    return newTest;
  }

  startTest(testId: string): ABTest | undefined {
    const test = this.tests.get(testId);
    if (!test || test.status === 'running') return undefined;

    test.status = 'running';
    this.tests.set(testId, test);
    return test;
  }

  pauseTest(testId: string): ABTest | undefined {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'running') return undefined;

    test.status = 'paused';
    this.tests.set(testId, test);
    return test;
  }

  getTest(id: string): ABTest | undefined {
    return this.tests.get(id);
  }

  getAllTests(): ABTest[] {
    return Array.from(this.tests.values());
  }

  trackEmailEvent(testId: string, variantId: string, event: 'delivered' | 'opened' | 'clicked' | 'replied' | 'bounced'): void {
    const test = this.tests.get(testId);
    if (!test || test.status !== 'running') return;

    const variant = test.variants.find(v => v.id === variantId);
    if (!variant) return;

    variant.emailsSent++;

    switch (event) {
      case 'delivered':
        variant.emailsDelivered++;
        break;
      case 'opened':
        variant.emailsOpened++;
        break;
      case 'clicked':
        variant.emailsClicked++;
        break;
      case 'replied':
        variant.emailsReplied++;
        break;
      case 'bounced':
        variant.bounces++;
        break;
    }

    if (this.shouldEvaluateTest(test)) {
      this.evaluateTest(test.id);
    }
  }

  private shouldEvaluateTest(test: ABTest): boolean {
    const totalSent = test.variants.reduce((sum, v) => sum + v.emailsSent, 0);
    return totalSent >= test.settings.minSampleSize;
  }

  evaluateTest(testId: string): ABTest | undefined {
    const test = this.tests.get(testId);
    if (!test) return undefined;

    const results = this.calculateResults(test);

    if (test.settings.autoSelectWinner) {
      const winner = results.find(r => r.isWinner);
      if (winner) {
        test.winnerId = winner.variantId;
        test.status = 'completed';
        test.completedAt = new Date();
      }
    }

    this.tests.set(testId, test);
    return test;
  }

  private calculateResults(test: ABTest): ABTestResult[] {
    const results: ABTestResult[] = [];

    test.variants.forEach(variant => {
      const metrics = this.calculateVariantMetrics(variant);
      const controlVariant = test.variants[0];
      const controlMetrics = this.calculateVariantMetrics(controlVariant);

      const resultsForVariant = Object.keys(metrics).map(metric => {
        const value = metrics[metric as keyof typeof metrics];
        const controlValue = controlMetrics[metric as keyof typeof controlMetrics];
        
        const improvement = controlValue > 0 
          ? ((value - controlValue) / controlValue) * 100 
          : 0;

        const confidence = this.calculateConfidence(
          value, 
          controlValue, 
          variant.emailsSent,
          controlVariant.emailsSent
        );

        return {
          testId: test.id,
          variantId: variant.id,
          metric,
          value,
          confidence,
          isWinner: confidence >= test.settings.confidenceLevel && improvement > 0,
          sampleSize: variant.emailsSent,
        };
      });

      results.push(...resultsForVariant);
    });

    return results;
  }

  private calculateVariantMetrics(variant: ABVariant) {
    const delivered = variant.emailsDelivered || 1;
    const opened = variant.emailsOpened || 0;
    const clicked = variant.emailsClicked || 0;
    const replied = variant.emailsReplied || 0;

    return {
      open_rate: (opened / delivered) * 100,
      click_rate: (clicked / delivered) * 100,
      reply_rate: (replied / delivered) * 100,
    };
  }

  private calculateConfidence(treatment: number, control: number, treatmentN: number, controlN: number): number {
    if (treatmentN === 0 || controlN === 0) return 0;

    const pooledP = (treatment * treatmentN + control * controlN) / (treatmentN + controlN);
    const se = Math.sqrt(pooledP * (1 - pooledP) * (1 / treatmentN + 1 / controlN));
    
    if (se === 0) return 0;
    
    const z = Math.abs(treatment - control) / se;
    
    const zScores: Record<number, number> = {
      1.645: 90,
      1.96: 95,
      2.576: 99,
    };

    for (const [zScore, conf] of Object.entries(zScores)) {
      if (z >= parseFloat(zScore)) return conf;
    }
    
    return Math.min(z * 40, 85);
  }

  deleteTest(testId: string): boolean {
    return this.tests.delete(testId);
  }

  getTestAnalytics(testId: string) {
    const test = this.tests.get(testId);
    if (!test) return null;

    return {
      test,
      results: this.calculateResults(test),
      totalSent: test.variants.reduce((sum, v) => sum + v.emailsSent, 0),
      totalDelivered: test.variants.reduce((sum, v) => sum + v.emailsDelivered, 0),
      totalOpens: test.variants.reduce((sum, v) => sum + v.emailsOpened, 0),
      totalClicks: test.variants.reduce((sum, v) => sum + v.emailsClicked, 0),
      totalReplies: test.variants.reduce((sum, v) => sum + v.emailsReplied, 0),
    };
  }
}

export const abTestingEngine = new ABTestingEngine();