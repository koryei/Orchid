/**
 * Defence-in-depth client wrapper. Every hostile input class is refused
 * before a request leaves the process: path traversal and encoded separators
 * in path parameters, SSRF origin overrides, prototype-polluting query/body
 * keys, CRLF header injection, oversized or deeply nested payloads, concurrent
 * OAuth refresh races, and credential leakage in error messages.
 */
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PathParams,
  type QueryParams,
  type RequestOptions,
} from "./client";
import { MAX_PATH_PARAM, MAX_TEXT, SecurityError, redact, safePathSegment, sanitize } from "./hardening";
import { assertBounded, findPoisonKey, isPoisonKey, safeHeaderName, safeHeaderValue } from "./safety";

/** Per-call options accepted by {@link HardenedClient.request}. */
export interface HardenedRequestInit {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
  options?: RequestOptions;
}

/** Options accepted by {@link createHardenedClient}. */
export interface HardenedClientOptions extends ClientOptions {
  /** Callback returning a fresh OAuth bearer token. */
  refreshToken?: () => Promise<string>;
}

/** Maximum accepted length of a single query-string value. */
export const MAX_QUERY_VALUE = 8_192;

function assertSafePath(pathParams: PathParams | undefined): void {
  if (pathParams === undefined) {
    return;
  }
  for (const key of Object.keys(pathParams)) {
    const value = pathParams[key];
    if (value === undefined) {
      continue;
    }
    if (typeof value !== "string") {
      throw new SecurityError(`Invalid path parameter ${key}: expected a string`);
    }
    if (value.length > MAX_PATH_PARAM) {
      throw new SecurityError(`Path parameter ${key} exceeds ${MAX_PATH_PARAM} characters`);
    }
    safePathSegment(value, key);
    safeHeaderValue(value, `path parameter ${key}`);
  }
}

function assertSafeQuery(query: QueryParams | undefined): void {
  if (query === undefined) {
    return;
  }
  for (const key of Object.keys(query)) {
    if (isPoisonKey(key)) {
      throw new SecurityError("Prototype-polluting query key rejected");
    }
    safeHeaderValue(key, "query parameter name");
    const value = query[key];
    if (value === undefined || value === null) {
      continue;
    }
    const text = Array.isArray(value) ? value.join(",") : String(value);
    if (text.length > MAX_QUERY_VALUE) {
      throw new SecurityError(`Query parameter ${key} exceeds ${MAX_QUERY_VALUE} characters`);
    }
    safeHeaderValue(text, `query parameter ${key}`);
  }
}

function assertSafeBody(body: unknown): void {
  if (body === undefined || body === null) {
    return;
  }
  if (findPoisonKey(body) !== null) {
    throw new SecurityError("Prototype-polluting key rejected in request body");
  }
  assertBounded(body);
}

function sanitizeError(error: unknown): Error {
  if (error instanceof ApiError) {
    return new ApiError(redact(error.message), error.status, undefined);
  }
  const message = error instanceof Error ? redact(error.message) : "Request failed";
  return new Error(message);
}

/**
 * `OrchidClient` with hardened input validation and a coalescing OAuth
 * refresh so concurrent 401s never stampede the token endpoint.
 *
 * @example
 * const client = createHardenedClient({ accessToken });
 * await client.listApplications("projects/p/locations/us-east1");
 */
export class HardenedClient extends OrchidClient {
  private readonly refreshFn: (() => Promise<string>) | undefined;
  private token: string | undefined;
  private pendingRefresh: Promise<string> | null = null;
  private refreshCount = 0;

  constructor(options: HardenedClientOptions = {}) {
    super(options);
    this.refreshFn = options.refreshToken;
    this.token = options.accessToken;
    if (options.accessToken !== undefined) {
      safeHeaderValue(options.accessToken, "access token");
    }
    if (options.apiKey !== undefined) {
      safeHeaderValue(options.apiKey, "api key");
    }
    const headers = options.headers ?? {};
    for (const name of Object.keys(headers)) {
      safeHeaderName(name);
      const value = headers[name];
      if (value !== undefined) {
        safeHeaderValue(value, "header value");
      }
    }
  }

  /** Number of refreshes actually performed (one per race, never one per caller). */
  get refreshCountValue(): number {
    return this.refreshCount;
  }

  /** Current bearer token, if any. */
  get accessTokenValue(): string | undefined {
    return this.token;
  }

  /**
   * Refresh the OAuth token at most once for any number of concurrent callers:
   * the first caller starts the refresh, the rest await the same promise.
   */
  async refreshTokenOnce(): Promise<string> {
    if (this.pendingRefresh !== null) {
      return this.pendingRefresh;
    }
    const refresh = this.refreshFn;
    if (refresh === undefined) {
      throw new SecurityError("No refresh callback configured");
    }
    const pending = refresh()
      .then((token) => {
        safeHeaderValue(token, "access token");
        this.token = token;
        this.refreshCount += 1;
        return token;
      })
      .finally(() => {
        this.pendingRefresh = null;
      });
    this.pendingRefresh = pending;
    return pending;
  }

  /** Build a URL, refusing traversal, encoded separators and origin overrides. */
  override buildUrl(path: string, pathParams: PathParams = {}, query?: QueryParams): URL {
    assertSafePath(pathParams);
    assertSafeQuery(query);
    const base = new URL(this.baseUrl);
    if (base.username !== "" || base.password !== "") {
      throw new SecurityError("SSRF blocked: credentials in base URL");
    }
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${base.protocol}`);
    }
    const url = super.buildUrl(path, pathParams, query);
    if (url.username !== "" || url.password !== "") {
      throw new SecurityError("SSRF blocked: credentials in URL");
    }
    if (url.host !== base.host) {
      throw new SecurityError("URL host mismatch (SSRF blocked)");
    }
    if (url.origin !== base.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** Execute a request after validating every attacker-controlled input. */
  override async request<T>(method: string, path: string, init: HardenedRequestInit = {}): Promise<T> {
    assertSafePath(init.pathParams);
    assertSafeQuery(init.query);
    assertSafeBody(init.body);
    if (typeof path !== "string" || path.length > MAX_TEXT) {
      throw new SecurityError("Invalid request path");
    }
    try {
      return await super.request<T>(method, path, init);
    } catch (error) {
      throw sanitizeError(error);
    }
  }
}

/** Convenience factory mirroring `new HardenedClient(options)`. */
export function createHardenedClient(options: HardenedClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}

export { MAX_TEXT, SecurityError, redact, sanitize };
