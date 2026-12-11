/**
 * Single-flight OAuth token refresh.
 *
 * Concurrent callers share one in-flight refresh so a burst of 401s can never
 * stampede the token endpoint or race two different refresh tokens into the
 * store. Failures are re-thrown with every credential redacted.
 */
import { GuardError, redactSecrets } from "./guards";

export interface OAuthTokenSet {
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: number;
}

export type RefreshFn = (refreshToken: string) => Promise<OAuthTokenSet>;

export class TokenRefresher {
  private current: OAuthTokenSet;
  private inFlight: Promise<OAuthTokenSet> | null = null;
  private refreshCount = 0;
  private readonly refreshFn: RefreshFn;

  constructor(initial: OAuthTokenSet, refreshFn: RefreshFn) {
    this.current = initial;
    this.refreshFn = refreshFn;
  }

  get token(): OAuthTokenSet {
    return this.current;
  }

  get refreshes(): number {
    return this.refreshCount;
  }

  async getAccessToken(now: number = Date.now()): Promise<string> {
    if (this.current.expiresAt > now) return this.current.accessToken;
    if (this.inFlight === null) {
      const pending = this.runRefresh();
      this.inFlight = pending;
      pending
        .catch(() => undefined)
        .finally(() => {
          if (this.inFlight === pending) this.inFlight = null;
        });
    }
    const next = await this.inFlight;
    return next.accessToken;
  }

  private async runRefresh(): Promise<OAuthTokenSet> {
    this.refreshCount += 1;
    const attempted = this.current.refreshToken;
    try {
      const next = await this.refreshFn(attempted);
      if (typeof next.accessToken !== "string" || next.accessToken.length === 0) {
        throw new GuardError("OAuth refresh rejected: empty access token");
      }
      this.current = next;
      return next;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown failure";
      throw new GuardError(redactSecrets(`OAuth refresh failed: ${message}`, attempted));
    }
  }
}
