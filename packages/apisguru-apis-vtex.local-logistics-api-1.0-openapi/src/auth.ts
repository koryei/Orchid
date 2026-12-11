/**
 * Single-flight credential cache used by callers that rotate OAuth tokens.
 *
 * Concurrent refreshes of the same slot share one promise, so a token is
 * fetched exactly once per rotation even when dozens of requests race for it.
 */
export class TokenCache {
  private readonly slots: Map<string, Promise<string>> = new Map();
  private readonly values: Map<string, string> = new Map();
  private readonly refreshes: Map<string, number> = new Map();

  /** Number of refreshes actually started for a slot. */
  refreshCount(slot: string): number {
    return this.refreshes.get(slot) ?? 0;
  }

  /** Current cached value, if any. */
  peek(slot: string): string | undefined {
    return this.values.get(slot);
  }

  /** Drop a cached value so the next read refreshes it. */
  invalidate(slot: string): void {
    this.values.delete(slot);
  }

  /** Read a slot, refreshing at most once for concurrent callers. */
  read(slot: string, refresh: () => Promise<string>): Promise<string> {
    const cached = this.values.get(slot);
    if (cached !== undefined) return Promise.resolve(cached);
    const inFlight = this.slots.get(slot);
    if (inFlight !== undefined) return inFlight;
    this.refreshes.set(slot, (this.refreshes.get(slot) ?? 0) + 1);
    const started = refresh()
      .then((value) => {
        this.values.set(slot, value);
        return value;
      })
      .finally(() => this.slots.delete(slot));
    this.slots.set(slot, started);
    return started;
  }
}
