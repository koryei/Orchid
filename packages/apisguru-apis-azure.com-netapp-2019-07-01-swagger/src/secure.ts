/**
 * Hardened wrappers around the NetApp SDK.
 *
 * {@link SecureClient} keeps the generated client's surface but validates every
 * outbound request (SSRF origin, path traversal, CRLF headers, prototype
 * pollution, payload size/depth) and every inbound response (size/depth), and
 * redacts credentials from surfaced errors. {@link TokenProvider} coalesces
 * concurrent OAuth refreshes into a single flight so parallel requests can never
 * race a token refresh or observe a leaked token.
 */

import { OrchidClient, type ClientOptions, type FetchLike, type QueryValue } from "./client";
import {
  DEFAULT_LIMITS,
  SingleFlight,
  assertSafeHeaderValue,
  assertSafePath,
  assertSafeUrl,
  guardResponse,
  redactSecrets,
  sanitizeJson,
  type GuardLimits,
} from "./security";

/** Options for {@link SecureClient}. */
export interface SecureClientOptions extends ClientOptions {
  /** Overrides for the payload limits. */
  limits?: Partial<GuardLimits>;
}

function secretsOf(options: ClientOptions): readonly string[] {
  const secrets: string[] = [];
  if (options.accessToken !== undefined && options.accessToken.length > 0) {
    secrets.push(options.accessToken);
  }
  return secrets;
}

/**
 * Wrap a fetch implementation with request sanitisation, response guarding and
 * secret redaction. All SDK traffic passes through this single chokepoint.
 */
function createGuardedFetch(inner: FetchLike, limits: GuardLimits, secrets: readonly string[]): FetchLike {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    assertSafeUrl(url);
    assertSafePath(url.pathname);

    const headers = new Headers(init?.headers);
    headers.forEach((value, name) => {
      assertSafeHeaderValue(name, value);
    });

    let body: BodyInit | null | undefined = init?.body;
    if (typeof body === "string" && body.length > 0) {
      const parsed: unknown = JSON.parse(body);
      body = JSON.stringify(sanitizeJson(parsed, limits));
    }

    try {
      const response = await inner(input, { ...init, body });
      return await guardResponse(response, limits);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      throw new Error(redactSecrets(message, secrets));
    }
  };
}

/**
 * Hardened {@link OrchidClient}: rejects header injection at construction,
 * refuses SSRF/path-traversal URLs, strips prototype-polluting keys from JSON
 * bodies, enforces payload limits on both directions and never echoes the
 * bearer token in an error.
 */
export class SecureClient extends OrchidClient {
  private readonly limits: GuardLimits;
  private readonly secrets: readonly string[];

  constructor(options: SecureClientOptions = {}) {
    const { limits: limitOverrides, fetch: fetchOverride, ...rest } = options;
    const limits: GuardLimits = { ...DEFAULT_LIMITS, ...limitOverrides };
    if (rest.accessToken !== undefined) {
      assertSafeHeaderValue("Authorization", rest.accessToken);
    }
    for (const [name, value] of Object.entries(rest.headers ?? {})) {
      assertSafeHeaderValue(name, value);
    }
    const secrets = secretsOf(rest);
    super({
      ...rest,
      fetch: createGuardedFetch(fetchOverride ?? globalThis.fetch, limits, secrets),
    });
    this.limits = limits;
    this.secrets = secrets;
  }

  /** Same-origin URL builder that refuses traversal and credential injection. */
  override buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const url = super.buildUrl(path, query);
    assertSafeUrl(url);
    return url;
  }

  /** Sanitize an outbound JSON payload against prototype pollution and limits. */
  sanitizePayload(value: unknown): unknown {
    return sanitizeJson(value, this.limits);
  }

  /** Redact the configured bearer token from arbitrary diagnostic text. */
  scrub(text: string): string {
    return redactSecrets(text, this.secrets);
  }
}

/** Convenience factory mirroring `new SecureClient(options)`. */
export function createSecureClient(options: SecureClientOptions = {}): SecureClient {
  return new SecureClient(options);
}

/** Options for {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** Performs the OAuth refresh and resolves the new access token. */
  refresh: () => Promise<string>;
  /** Lifetime of a fetched token in milliseconds (default 60 000). */
  ttlMs?: number;
  /** Clock injection for deterministic tests (default `Date.now`). */
  now?: () => number;
}

/**
 * Single-flight OAuth token cache: N concurrent callers trigger exactly one
 * refresh, and refresh failures neither cache a token nor leak one.
 */
export class TokenProvider {
  private readonly refreshFn: () => Promise<string>;
  private readonly ttlMs: number;
  private readonly now: () => number;
  private readonly flight: SingleFlight<string>;
  private token: string | null = null;
  private expiresAt = 0;
  /** Number of refreshes actually executed (useful for assertions/metrics). */
  refreshes = 0;

  constructor(options: TokenProviderOptions) {
    this.refreshFn = options.refresh;
    this.ttlMs = options.ttlMs ?? 60_000;
    this.now = options.now ?? ((): number => Date.now());
    this.flight = new SingleFlight(async (): Promise<string> => {
      this.refreshes += 1;
      let token: string;
      try {
        token = await this.refreshFn();
      } catch (error) {
        const message = error instanceof Error ? error.message : "Token refresh failed";
        const known = this.token === null ? [] : [this.token];
        throw new Error(redactSecrets(message, known));
      }
      if (token.length === 0) {
        throw new Error("Token refresh returned an empty token");
      }
      this.token = token;
      this.expiresAt = this.now() + this.ttlMs;
      return token;
    });
  }

  /** Return a cached token or join the single in-flight refresh. */
  getToken(): Promise<string> {
    if (this.token !== null && this.now() < this.expiresAt) {
      return Promise.resolve(this.token);
    }
    return this.flight.run();
  }

  /** Drop the cached token (e.g. after a 401). */
  invalidate(): void {
    this.token = null;
    this.expiresAt = 0;
  }
}
