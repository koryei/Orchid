/**
 * Credential handling for the SDK: a bearer-token provider that is resolved
 * once per client and can be refreshed concurrently without letting two
 * callers race on the same refresh or leak the token into error messages.
 */

/** Supplies the bearer token sent with each request. */
export type TokenProvider = () => string | Promise<string>;

/** Resolves and caches one credential, coalescing concurrent refreshes. */
export class TokenSource {
  private readonly provider: TokenProvider | undefined;
  private token: string | null = null;
  private inflight: Promise<string> | null = null;
  private generation = 0;

  constructor(provider?: TokenProvider) {
    this.provider = provider;
  }

  /** True when a provider was configured. */
  get configured(): boolean {
    return this.provider !== undefined;
  }

  /** Returns the cached token, refreshing it at most once at a time. */
  async get(): Promise<string | null> {
    if (this.token !== null) {
      return this.token;
    }
    if (this.provider === undefined) {
      return null;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const generation = this.generation;
    const pending = (async (): Promise<string> => {
      try {
        const provider = this.provider;
        if (provider === undefined) {
          return "";
        }
        const value = await provider();
        if (typeof value !== "string" || value.length === 0) {
          throw new Error("Token provider returned an empty credential");
        }
        if (/[\r\n\u0000]/.test(value)) {
          throw new Error("Token provider returned a credential with control characters");
        }
        if (generation === this.generation) {
          this.token = value;
        }
        return value;
      } finally {
        if (generation === this.generation) {
          this.inflight = null;
        }
      }
    })();
    this.inflight = pending;
    return pending;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.generation += 1;
    this.token = null;
    this.inflight = null;
  }
}

/**
 * Masks a credential for diagnostics: never more than the last four
 * characters survive, and short tokens are fully hidden.
 */
export function maskToken(token: string): string {
  if (token.length <= 8) {
    return "[REDACTED]";
  }
  return `[REDACTED:${token.slice(-4)}]`;
}
