import { APP_COST_ESTIMATE } from "./config.ts";

export type Spend = { runnerUsd: number; appEstimateUsd: number; appBuilds: number; appEdits: number };

/**
 * Money for one run: the runner's own model calls (exact, from token usage) plus an
 * estimate of the app's AI requests the AI users set off (counted from the browser).
 */
export class Budget {
  readonly limitUsd: number;
  private readonly byUser = new Map<string, Spend>();

  constructor(limitUsd: number) {
    this.limitUsd = limitUsd;
  }

  private user(id: string): Spend {
    let spend = this.byUser.get(id);
    if (!spend) {
      spend = { runnerUsd: 0, appEstimateUsd: 0, appBuilds: 0, appEdits: 0 };
      this.byUser.set(id, spend);
    }
    return spend;
  }

  addRunner(userKey: string, usd: number): void {
    this.user(userKey).runnerUsd += usd;
  }

  addAppRequest(userKey: string, kind: "build" | "edit"): void {
    const spend = this.user(userKey);
    spend.appEstimateUsd += APP_COST_ESTIMATE[kind];
    if (kind === "build") spend.appBuilds += 1;
    else spend.appEdits += 1;
  }

  spentUsd(): number {
    let total = 0;
    for (const spend of this.byUser.values()) total += spend.runnerUsd + spend.appEstimateUsd;
    return total;
  }

  /** True once the run has spent its budget: sessions stop at their next step. */
  exhausted(): boolean {
    return this.spentUsd() >= this.limitUsd;
  }

  /** Whether another user fits: the average user so far (or $0.50 before the first one) must fit in what's left. */
  canStartUser(): boolean {
    const users = [...this.byUser.values()].filter((s) => s.runnerUsd > 0);
    const perUser = users.length ? this.spentUsd() / users.length : 0.5;
    return this.spentUsd() + perUser <= this.limitUsd;
  }

  forUser(userKey: string): Spend {
    return { ...this.user(userKey) };
  }
}
