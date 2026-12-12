/** Credential sources for HTTP Basic authentication with single-flight refresh. */

/** Resolved HTTP Basic credentials. */
export interface AuthCredentials {
  readonly accountSid: string;
  readonly authToken: string;
}

/** Async credential source used for rotating tokens. */
export type AuthProvider = () => Promise<AuthCredentials>;

/**
 * Credential cache with single-flight refresh.
 *
 * Concurrent callers share one in-flight provider call; a failure clears the
 * in-flight slot so the next caller retries, and {@link invalidate} bumps the
 * generation so a refresh that started before a 401 cannot repopulate the
 * cache with the stale token.
 */
export class TokenStore {
  private readonly p: AuthProvider;
  private c: AuthCredentials | null = null;
  private f: Promise<AuthCredentials> | null = null;
  private g = 0;

  constructor(provider: AuthProvider) {
    this.p = provider;
  }

  /** Credentials currently cached, if any. */
  get cached(): AuthCredentials | null {
    return this.c;
  }

  /** Resolve credentials, coalescing concurrent refreshes into one call. */
  async get(): Promise<AuthCredentials> {
    if (this.c !== null) {
      return this.c;
    }
    if (this.f === null) {
      const g = this.g;
      this.f = Promise.resolve()
        .then(() => this.p())
        .then((fresh) => {
          if (g === this.g) {
            this.c = fresh;
          }
          return fresh;
        })
        .finally(() => {
          this.f = null;
        });
    }
    return this.f;
  }

  /** Force the next request to fetch fresh credentials. */
  invalidate(): void {
    this.g += 1;
    this.c = null;
  }
}
