import type { FetchLike } from "./client";

const BEARER = /^Bearer\s+(.+)$/i;

/**
 * Single-flight OAuth access-token holder.
 *
 * Concurrent callers that were rejected with the *same* stale token share one
 * refresh promise, so a burst of 401 responses triggers exactly one refresh.
 */
export class SingleFlightTokenRefresher {
  private token: string | undefined;
  private inFlight: Promise<string> | null = null;
  private failedFor: string | null = null;
  private refreshCount = 0;
  private readonly refresh: () => Promise<string>;

  constructor(initialToken: string | undefined, refresh: () => Promise<string>) {
    this.token = initialToken;
    this.refresh = refresh;
  }

  /** Currently held access token. */
  get current(): string | undefined {
    return this.token;
  }

  /** Number of refresh invocations actually started. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Read the bearer token out of request headers. */
  static tokenFrom(headers: Headers): string | undefined {
    const match = BEARER.exec(headers.get("Authorization") ?? "");
    return match?.[1];
  }

  /**
   * Refresh once for a token that was rejected upstream.
   *
   * Returns `true` when a usable token is available, `false` when the refresh
   * for this token already failed (so callers stop retrying it).
   */
  async refreshFor(sent: string | undefined): Promise<boolean> {
    if (this.token !== sent) {
      return true;
    }
    const key = sent ?? "";
    if (this.failedFor === key) {
      return false;
    }
    if (this.inFlight === null) {
      this.refreshCount += 1;
      this.inFlight = (async (): Promise<string> => {
        try {
          const next = await this.refresh();
          this.token = next;
          return next;
        } catch (error) {
          this.failedFor = key;
          throw error;
        } finally {
          this.inFlight = null;
        }
      })();
    }
    await this.inFlight;
    return true;
  }
}

/**
 * Wrap a fetch implementation so a `401` response refreshes the token once and
 * replays the request with the new bearer credentials.
 */
export function withTokenRefresh(
  base: FetchLike,
  refresher: SingleFlightTokenRefresher
): FetchLike {
  return async (input, init) => {
    const response = await base(input, init);
    if (response.status !== 401) {
      return response;
    }
    const sent = SingleFlightTokenRefresher.tokenFrom(new Headers(init?.headers));
    let refreshed = false;
    try {
      refreshed = await refresher.refreshFor(sent);
    } catch {
      refreshed = false;
    }
    const current = refresher.current;
    if (!refreshed || current === undefined || current === sent) {
      return response;
    }
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Bearer ${current}`);
    return base(input, { ...init, headers });
  };
}
