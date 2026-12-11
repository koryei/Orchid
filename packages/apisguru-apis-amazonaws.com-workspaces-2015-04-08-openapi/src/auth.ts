/**
 * Single-flight credential refresh for the WorkSpaces SDK.
 *
 * AWS session credentials expire, and a busy client can have dozens of
 * requests in flight when that happens. Without coalescing, every one of them
 * would refresh independently, burning the refresh endpoint and racing each
 * other to overwrite the cache. {@link SingleFlightCredentials} guarantees a
 * single refresh promise shared by every concurrent caller, and
 * {@link createAuthorizedFetch} wires it into the SDK transport so a 401
 * triggers exactly one refresh and one replay per request.
 *
 * Credentials are untrusted input: they arrive from a metadata service or a
 * token endpoint and are placed into HTTP headers. Every value is checked for
 * control characters before it reaches {@link Headers}, and every error is
 * redacted, so a hostile or malformed credential can neither inject a header
 * nor leak the token through an exception message.
 */
import { assertSafeHeader, sanitizeText } from "./sanitize";

/** Temporary credentials attached to every signed request. */
export interface Credentials {
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly sessionToken?: string;
  /** Epoch milliseconds at which the credentials stop being valid. */
  readonly expiration?: number;
}

/** Source of credentials for the transport. */
export interface CredentialsProvider {
  resolve(forceRefresh?: boolean): Promise<Credentials>;
  invalidate(): void;
}

/** Tuning knobs for {@link SingleFlightCredentials}. */
export interface SingleFlightOptions {
  now?: () => number;
  skewMs?: number;
}

/** Refresh this long before the credentials actually expire. */
export const DEFAULT_EXPIRY_SKEW_MS = 30_000;

/**
 * Refuses credentials carrying CR, LF, NUL or other control characters. The
 * message names the offending field only, never the value, so a token can
 * never reach a log line.
 */
export function assertSafeCredentials(credentials: Credentials): void {
  for (const field of ["accessKeyId", "secretAccessKey", "sessionToken"] as const) {
    const value = credentials[field];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== "string" || /[\r\n\0\u0000-\u001f\u007f]/.test(value)) {
      throw new Error(`Refusing credentials with control characters in ${field}`);
    }
  }
  if (credentials.expiration !== undefined && !Number.isFinite(credentials.expiration)) {
    throw new Error("Refusing credentials with a non-finite expiration");
  }
}

/**
 * Caches credentials until they are near expiry and coalesces every
 * concurrent refresh into one in-flight promise.
 */
export class SingleFlightCredentials implements CredentialsProvider {
  private readonly refreshImpl: () => Promise<Credentials>;
  private readonly now: () => number;
  private readonly skewMs: number;
  private cached: Credentials | null = null;
  private inflight: Promise<Credentials> | null = null;
  private refreshCount = 0;

  constructor(refresh: () => Promise<Credentials>, options: SingleFlightOptions = {}) {
    this.refreshImpl = refresh;
    this.now = options.now ?? Date.now;
    this.skewMs = options.skewMs ?? DEFAULT_EXPIRY_SKEW_MS;
  }

  /** How many times the refresh function has actually been invoked. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** Drops the cached credentials so the next resolve refreshes. */
  invalidate(): void {
    this.cached = null;
  }

  /** Credentials for the next request, refreshing at most once at a time. */
  async resolve(forceRefresh = false): Promise<Credentials> {
    if (!forceRefresh && this.cached !== null && !this.isExpired(this.cached)) {
      return this.cached;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    if (forceRefresh) {
      this.cached = null;
    }
    const started = this.refreshImpl();
    this.refreshCount += 1;
    const attempt = started.then(
      (credentials) => {
        assertSafeCredentials(credentials);
        this.cached = credentials;
        this.inflight = null;
        return credentials;
      },
      (error: unknown) => {
        this.inflight = null;
        const message = error instanceof Error ? sanitizeText(error.message) : "credential refresh failed";
        throw new Error(message);
      }
    );
    this.inflight = attempt;
    return attempt;
  }

  private isExpired(credentials: Credentials): boolean {
    if (credentials.expiration === undefined) {
      return false;
    }
    return credentials.expiration - this.skewMs <= this.now();
  }
}

/** Options for {@link createAuthorizedFetch}. */
export interface AuthorizedFetchOptions {
  /** Header carrying the access key id. Defaults to `X-Amz-Credential`. */
  credentialHeader?: string;
  /** Header carrying the session token. Defaults to `X-Amz-Security-Token`. */
  sessionTokenHeader?: string;
  /** Replay the request once after a 401 with fresh credentials. */
  replayOnUnauthorized?: boolean;
}

/**
 * Wraps a fetch implementation so every request carries the current
 * credentials and a 401 forces one coordinated refresh plus one replay.
 */
export function createAuthorizedFetch(
  baseFetch: typeof globalThis.fetch,
  provider: CredentialsProvider,
  options: AuthorizedFetchOptions = {}
): typeof globalThis.fetch {
  const credentialHeader = options.credentialHeader ?? "X-Amz-Credential";
  const sessionTokenHeader = options.sessionTokenHeader ?? "X-Amz-Security-Token";
  const replay = options.replayOnUnauthorized ?? true;

  // Fail fast on a hostile header name instead of letting Headers echo the
  // credential value back inside a TypeError message.
  assertSafeHeader(credentialHeader, "placeholder");
  assertSafeHeader(sessionTokenHeader, "placeholder");

  const send = async (
    input: RequestInfo | URL,
    init: RequestInit | undefined,
    forceRefresh: boolean
  ): Promise<Response> => {
    const credentials = await provider.resolve(forceRefresh);
    assertSafeCredentials(credentials);
    const headers = new Headers(init?.headers);
    headers.set(credentialHeader, credentials.accessKeyId);
    if (credentials.sessionToken === undefined) {
      headers.delete(sessionTokenHeader);
    } else {
      headers.set(sessionTokenHeader, credentials.sessionToken);
    }
    return baseFetch(input, { ...init, headers });
  };

  const authorized = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const first = await send(input, init, false);
    if (!replay || first.status !== 401) {
      return first;
    }
    provider.invalidate();
    return send(input, init, true);
  };

  return authorized as typeof globalThis.fetch;
}
