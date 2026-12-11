/**
 * Single-flight guard for credential refreshes.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * never mint (or leak) more than one token at a time.
 */
export class SingleFlight<T> {
  private inFlight: Promise<T> | null = null;

  /** Runs `task` once while a call is in flight; later callers join it. */
  run(task: () => Promise<T>): Promise<T> {
    const existing = this.inFlight;
    if (existing) return existing;
    const started = Promise.resolve()
      .then(task)
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = started;
    return started;
  }
}
