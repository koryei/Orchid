/**
 * OAuth credential holder shared by the Flickr SDK. Concurrent callers share
 * one in-flight refresh, and a stale refresh cannot clobber newer credentials.
 */

/** OAuth credential pair held by {@link CredentialStore}. */
export interface OAuthCredentials {
  readonly token: string;
  readonly secret: string;
}

const REDACTED = "[redacted]";

/**
 * Single-flight OAuth credential holder.
 */
export class CredentialStore {
  private current: OAuthCredentials | null = null;
  private inFlight: Promise<OAuthCredentials> | null = null;
  private generation = 0;
  private readonly refreshFn: () => Promise<OAuthCredentials>;

  constructor(refreshFn: () => Promise<OAuthCredentials>) {
    this.refreshFn = refreshFn;
  }

  /** Currently installed credentials, if any. */
  get(): OAuthCredentials | null {
    return this.current;
  }

  /** Install credentials (invalidates any refresh started before this call). */
  set(credentials: OAuthCredentials): void {
    this.generation += 1;
    this.current = credentials;
  }

  /** Drop credentials and invalidate in-flight refreshes. */
  clear(): void {
    this.generation += 1;
    this.current = null;
  }

  /** Refresh once, sharing the pending promise with every concurrent caller. */
  refresh(): Promise<OAuthCredentials> {
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    const startedAt = this.generation;
    const started: Promise<OAuthCredentials> = this.refreshFn()
      .then((credentials) => {
        if (this.generation === startedAt) {
          this.current = credentials;
        }
        return this.current ?? credentials;
      })
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = started;
    return started;
  }

  /** Never render secrets through string interpolation. */
  toString(): string {
    return `CredentialStore(${this.current === null ? "empty" : "configured"})`;
  }

  /** Never serialise secrets through `JSON.stringify`. */
  toJSON(): Record<string, string> {
    return { token: REDACTED, secret: REDACTED };
  }
}
