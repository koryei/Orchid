import { redact } from "./guards";

/**
 * Single-flight OAuth-style token refresher: concurrent callers share exactly
 * one in-flight refresh, and a failed refresh never leaks the token.
 */
export class TokenRefresher {
  private token: string | null = null;
  private pending: Promise<string> | null = null;
  private started = 0;
  private readonly refresh: () => Promise<string>;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Current token, if one has been obtained. */
  peek(): string | null {
    return this.token;
  }

  /** Number of refresh operations started so far. */
  get refreshes(): number {
    return this.started;
  }

  /** True while a refresh is in flight. */
  get pendingRefresh(): boolean {
    return this.pending !== null;
  }

  /** Get a token, joining any in-flight refresh instead of starting another. */
  async get(): Promise<string> {
    if (this.token !== null) return this.token;
    if (this.pending !== null) return this.pending;
    this.started += 1;
    const pending: Promise<string> = this.refresh().then(
      (token) => {
        if (typeof token !== "string" || token.length === 0 || !/^[A-Za-z0-9._~+/=-]+$/.test(token)) {
          this.pending = null;
          throw new Error("Invalid token format received from refresh endpoint");
        }
        this.token = token;
        this.pending = null;
        return token;
      },
      (error: unknown) => {
        this.pending = null;
        throw new Error(`Token refresh failed: ${redact(error instanceof Error ? error.message : error)}`);
      }
    );
    this.pending = pending;
    return pending;
  }

  /** Drop the cached token, forcing the next caller to refresh. */
  invalidate(): void {
    this.token = null;
  }
}
