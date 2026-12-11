/**
 * Single-flight OAuth token handling: concurrent callers share one refresh,
 * tokens are validated before use and never echoed in error messages.
 */

export interface TokenSource {
  /** Obtains a fresh access token from the identity provider. */
  acquire(): Promise<string>;
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Validates a bearer token before it is placed into a header. */
export function assertUsableToken(token: string): string {
  if (typeof token !== "string" || token.length === 0 || token.length > 8192 || CONTROL_CHARS.test(token)) {
    throw new Error("Invalid access token");
  }
  return token;
}

/** Masks every occurrence of a known secret inside free-form text. */
export function redactToken(text: string, token: string | undefined): string {
  if (!token) {
    return text;
  }
  return text.split(token).join("[REDACTED]");
}

/**
 * Caches an access token and de-duplicates concurrent refreshes so a burst of
 * 401 responses can never start a refresh storm or leak a stale token.
 */
export class TokenManager {
  private readonly source: TokenSource;
  private current: string | undefined;
  private inflight: Promise<string> | undefined;
  private refreshes = 0;

  constructor(source: TokenSource) {
    this.source = source;
  }

  /** Number of completed acquisitions (used to observe refresh de-duplication). */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Returns the cached token, refreshing at most once for concurrent callers. */
  async get(): Promise<string> {
    if (this.current !== undefined) {
      return this.current;
    }
    if (this.inflight === undefined) {
      this.inflight = this.acquireOnce();
    }
    return this.inflight;
  }

  /** Drops the cached token after an authentication failure. */
  invalidate(): void {
    this.current = undefined;
  }

  private async acquireOnce(): Promise<string> {
    try {
      const token = assertUsableToken(await this.source.acquire());
      this.current = token;
      this.refreshes += 1;
      return token;
    } catch {
      throw new Error("Authentication failed");
    } finally {
      this.inflight = undefined;
    }
  }
}
