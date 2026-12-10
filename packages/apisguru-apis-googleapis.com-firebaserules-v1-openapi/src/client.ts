/**
 * Zero-dependency TypeScript SDK for the Firebase Rules API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-firebaserules-v1-openapi.json`.
 */
import type {
  Empty,
  GetReleaseExecutableResponse,
  GoogleCommonParams,
  ListReleasesResponse,
  ListRulesetsResponse,
  Release,
  Ruleset,
  TestRulesetRequest,
  TestRulesetResponse,
  UpdateReleaseRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options accepted by the transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Configuration for {@link FirebaseRulesClient}. */
export interface FirebaseRulesClientOptions {
  /** API root, defaults to `https://firebaserules.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link FirebaseRulesClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class FirebaseRulesError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FirebaseRulesError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://firebaserules.googleapis.com";

function assertNoControlChars(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`${what} must not contain CR or LF`);
  }
  return value;
}

/**
 * Encodes a Google resource name (`projects/p/rulesets/id`) segment by
 * segment, rejecting traversal and control characters.
 */
export function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  assertNoControlChars(raw, "Path parameter");
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourceName(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof FirebaseRulesError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Translates the document's Google common query parameters
 * (`$.xgafv`, `access_token`, ...) into their wire names.
 */
function toWireQuery(params: GoogleCommonParams): Record<string, string | boolean | undefined> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.access_token,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauth_token,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.upload_protocol,
    uploadType: params.uploadType,
  };
}

/** Typed client for the Firebase Rules API v1. */
export class FirebaseRulesClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: FirebaseRulesClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof FirebaseRulesError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertNoControlChars(value, "Header value"));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertNoControlChars(value, "Header value"));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertNoControlChars(`Bearer ${bearer}`, "Bearer token"));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new FirebaseRulesError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- rulesets -----------------------------------------------------------

  /**
   * `DELETE /v1/{name}` - Deletes a `Ruleset` by resource name.
   * If the `Ruleset` is referenced by a `Release` the operation fails.
   */
  deleteRuleset(name: string, params: GoogleCommonParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: toWireQuery(params),
    });
  }

  /**
   * `GET /v1/{name}` - Gets a `Ruleset` by name including the full `Source` contents.
   */
  getRuleset(name: string, params: GoogleCommonParams = {}): Promise<Ruleset> {
    return this.request<Ruleset>("GET", "/v1/{name}", {
      pathParams: { name },
      query: toWireQuery(params),
    });
  }

  /**
   * `PATCH /v1/{name}` - Updates a `Release`. Only `ruleset_name` updates are honored.
   */
  patchRelease(name: string, body: UpdateReleaseRequest, params: GoogleCommonParams = {}): Promise<Release> {
    return this.request<Release>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: toWireQuery(params),
      body,
    });
  }

  // ---- releases -----------------------------------------------------------

  /** `GET /v1/{name}/releases` - Lists `Release` values for a project. */
  listReleases(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {},
    params: GoogleCommonParams = {}
  ): Promise<ListReleasesResponse> {
    return this.request<ListReleasesResponse>("GET", "/v1/{name}/releases", {
      pathParams: { name },
      query: { ...toWireQuery(params), ...query },
    });
  }

  /** `POST /v1/{name}/releases` - Creates a `Release`. */
  createRelease(name: string, body: Release, params: GoogleCommonParams = {}): Promise<Release> {
    return this.request<Release>("POST", "/v1/{name}/releases", {
      pathParams: { name },
      query: toWireQuery(params),
      body,
    });
  }

  // ---- rulesets collection -----------------------------------------------

  /** `GET /v1/{name}/rulesets` - Lists `Ruleset` metadata, optionally filtered. */
  listRulesets(
    name: string,
    query: { filter?: string; pageSize?: number; pageToken?: string } = {},
    params: GoogleCommonParams = {}
  ): Promise<ListRulesetsResponse> {
    return this.request<ListRulesetsResponse>("GET", "/v1/{name}/rulesets", {
      pathParams: { name },
      query: { ...toWireQuery(params), ...query },
    });
  }

  /** `POST /v1/{name}/rulesets` - Creates a `Ruleset` from `Source`. */
  createRuleset(name: string, body: Ruleset, params: GoogleCommonParams = {}): Promise<Ruleset> {
    return this.request<Ruleset>("POST", "/v1/{name}/rulesets", {
      pathParams: { name },
      query: toWireQuery(params),
      body,
    });
  }

  // ---- executables and testing -------------------------------------------

  /** `GET /v1/{name}:getExecutable` - Gets the `Release` executable used when enforcing rules. */
  getReleaseExecutable(
    name: string,
    query: { executableVersion?: string } = {},
    params: GoogleCommonParams = {}
  ): Promise<GetReleaseExecutableResponse> {
    return this.request<GetReleaseExecutableResponse>("GET", "/v1/{name}:getExecutable", {
      pathParams: { name },
      query: { ...toWireQuery(params), ...query },
    });
  }

  /** `POST /v1/{name}:test` - Tests `Source` for syntactic and semantic correctness. */
  testRuleset(name: string, body: TestRulesetRequest, params: GoogleCommonParams = {}): Promise<TestRulesetResponse> {
    return this.request<TestRulesetResponse>("POST", "/v1/{name}:test", {
      pathParams: { name },
      query: toWireQuery(params),
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "firebaserules.projects.rulesets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "firebaserules.projects.rulesets.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "firebaserules.projects.releases.patch" },
  { method: "GET", path: "/v1/{name}/releases", operationId: "firebaserules.projects.releases.list" },
  { method: "POST", path: "/v1/{name}/releases", operationId: "firebaserules.projects.releases.create" },
  { method: "GET", path: "/v1/{name}/rulesets", operationId: "firebaserules.projects.rulesets.list" },
  { method: "POST", path: "/v1/{name}/rulesets", operationId: "firebaserules.projects.rulesets.create" },
  { method: "GET", path: "/v1/{name}:getExecutable", operationId: "firebaserules.projects.releases.getExecutable" },
  { method: "POST", path: "/v1/{name}:test", operationId: "firebaserules.projects.test" },
];
