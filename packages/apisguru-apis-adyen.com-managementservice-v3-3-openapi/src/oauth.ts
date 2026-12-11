/**
 * OAuth-style bearer token provider with single-flight refresh.
 *
 * Concurrent callers share one in-flight refresh, so a burst of parallel
 * requests can never mint several tokens (or race each other's writes).
 */
import { createSingleFlight } from "./security";

export class TokenProvider {
  private token: string | null = null;
  private generation = 0;
  private readonly refreshTask: () => Promise<string>;
  private readonly headerName: string;

  constructor(refresh: () => Promise<string>, headerName = "Authorization") {
    this.refreshTask = createSingleFlight(refresh);
    this.headerName = headerName;
  }

  /** Header name the token is sent under. */
  get header(): string {
    return this.headerName;
  }

  /** Returns the cached token, refreshing it at most once concurrently. */
  async getToken(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    const generation = this.generation;
    const fresh = await this.refreshTask();
    // An invalidate() issued while this refresh was in flight invalidated the
    // token it produced, so it is handed to the caller but never cached.
    if (this.generation === generation) {
      this.token = fresh;
    }
    return fresh;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.generation += 1;
    this.token = null;
  }
}
