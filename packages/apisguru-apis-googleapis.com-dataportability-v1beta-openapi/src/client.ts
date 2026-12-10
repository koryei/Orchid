/**
 * Zero-dependency TypeScript SDK for the Google Data Portability API v1beta.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-dataportability-v1beta-openapi.json`.
 */
import type {
  CommonQuery,
  Empty,
  InitiatePortabilityArchiveRequest,
  InitiatePortabilityArchiveResponse,
  PortabilityArchiveState,
  QueryParams,
  RequestOptions,
  ResetAuthorizationRequest,
  RetryPortabilityArchiveRequest,
  RetryPortabilityArchiveResponse,
  SdkEndpoint,
} from "./types";

export type {
  AltFormat,
  ArchiveState,
  CommonQuery,
  Empty,
  ErrorFormat,
  InitiatePortabilityArchiveRequest,
  InitiatePortabilityArchiveResponse,
  PortabilityArchiveState,
  QueryParams,
  RequestOptions,
  ResetAuthorizationRequest,
  RetryPortabilityArchiveRequest,
  RetryPortabilityArchiveResponse,
  SdkEndpoint,
} from "./types";

/** Configuration for {@link DataPortabilityClient}. */
export interface DataPortabilityClientOptions {
  /** API root, defaults to `https://dataportability.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link DataPortabilityClientOptions.getToken} for refreshable credentials. */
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
export class DataPortabilityApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataPortabilityApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://dataportability.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Maps the typed {@link CommonQuery} object onto the flat wire-name record
 * expected on the query string (`$.xgafv`, `access_token`, `upload_protocol`, ...).
 * Undefined members are dropped so they never reach the URL.
 */
export function toQueryParams(query?: CommonQuery): QueryParams | undefined {
  if (!query) {
    return undefined;
  }
  const params: QueryParams = {};
  const assign = (key: string, value: string | number | boolean | undefined): void => {
    if (value !== undefined) {
      params[key] = value;
    }
  };
  assign("$.xgafv", query.xgafv);
  assign("access_token", query.accessToken);
  assign("alt", query.alt);
  assign("callback", query.callback);
  assign("fields", query.fields);
  assign("key", query.key);
  assign("oauth_token", query.oauthToken);
  assign("prettyPrint", query.prettyPrint);
  assign("quotaUser", query.quotaUser);
  assign("upload_protocol", query.uploadProtocol);
  assign("uploadType", query.uploadType);
  return params;
}

/**
 * Encodes one path parameter. Resource names (such as `archiveJobs/{job}/portabilityArchiveState`)
 * legitimately contain `/`, so slashes are kept as separators while every segment is
 * validated against traversal, CR/LF and double-encoding tricks.
 */
export function encodePathValue(raw: string, allowSlashes = false): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\") || raw.includes("%") || raw.includes("?") || raw.includes("#")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (!allowSlashes) {
    if (raw.includes("..") || raw.includes("/")) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    return encodeURIComponent(raw);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: QueryParams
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
    return encodePathValue(String(value), name === "name");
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
  if (err instanceof DataPortabilityApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Data Portability API v1beta. */
export class DataPortabilityClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DataPortabilityClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof DataPortabilityApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: string | undefined;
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
      const error = new DataPortabilityApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `POST /v1beta/authorization:reset` - Revokes OAuth tokens and resets exhausted scopes. */
  resetAuthorization(body: ResetAuthorizationRequest = {}, query?: CommonQuery): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta/authorization:reset", { body, query: toQueryParams(query) });
  }

  /** `POST /v1beta/portabilityArchive:initiate` - Initiates a new Archive job. */
  initiatePortabilityArchive(
    body: InitiatePortabilityArchiveRequest,
    query?: CommonQuery
  ): Promise<InitiatePortabilityArchiveResponse> {
    return this.request<InitiatePortabilityArchiveResponse>("POST", "/v1beta/portabilityArchive:initiate", {
      body,
      query: toQueryParams(query),
    });
  }

  /** `GET /v1beta/{name}` - Retrieves the state of an Archive job. */
  getPortabilityArchiveState(name: string, query?: CommonQuery): Promise<PortabilityArchiveState> {
    return this.request<PortabilityArchiveState>("GET", "/v1beta/{name}", {
      pathParams: { name },
      query: toQueryParams(query),
    });
  }

  /** `POST /v1beta/{name}:retry` - Retries a failed Portability Archive job. */
  retryPortabilityArchive(
    name: string,
    body: RetryPortabilityArchiveRequest = {},
    query?: CommonQuery
  ): Promise<RetryPortabilityArchiveResponse> {
    return this.request<RetryPortabilityArchiveResponse>("POST", "/v1beta/{name}:retry", {
      pathParams: { name },
      body,
      query: toQueryParams(query),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1beta/authorization:reset", operationId: "dataportability.authorization.reset" },
  {
    method: "POST",
    path: "/v1beta/portabilityArchive:initiate",
    operationId: "dataportability.portabilityArchive.initiate",
  },
  {
    method: "GET",
    path: "/v1beta/{name}",
    operationId: "dataportability.archiveJobs.getPortabilityArchiveState",
  },
  { method: "POST", path: "/v1beta/{name}:retry", operationId: "dataportability.archiveJobs.retry" },
];
