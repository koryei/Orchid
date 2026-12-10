/**
 * Zero-dependency TypeScript SDK for the Cloud Datastore API (v1beta3).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1beta3/projects/{projectId}:allocateIds", operationId: "datastore.projects.allocateIds" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:beginTransaction", operationId: "datastore.projects.beginTransaction" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:commit", operationId: "datastore.projects.commit" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:lookup", operationId: "datastore.projects.lookup" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:reserveIds", operationId: "datastore.projects.reserveIds" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:rollback", operationId: "datastore.projects.rollback" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:runAggregationQuery", operationId: "datastore.projects.runAggregationQuery" },
  { method: "POST", path: "/v1beta3/projects/{projectId}:runQuery", operationId: "datastore.projects.runQuery" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON object payload accepted and returned by the Datastore REST API. */
export type JsonObject = Record<string, unknown>;

/** System query parameters shared by every Datastore operation. */
export interface SystemParams {
  /** V1 error format: "1" or "2". */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: "json", "media" or "proto". */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** System query parameters applied to every request. */
  systemParams?: SystemParams;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** Extra query parameters for this call only. */
  systemParams?: SystemParams;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://datastore.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SYSTEM_PARAM_NAMES: Readonly<Record<keyof SystemParams, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  key: "key",
  oauthToken: "oauth_token",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadProtocol: "upload_protocol",
  uploadType: "uploadType",
};

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toQueryValue(value: unknown): QueryValue {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return String(value);
}

/**
 * Typed client for the Cloud Datastore API (v1beta3).
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const tx = await client.beginTransaction("my-project", {});
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly systemParams: Readonly<SystemParams>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.systemParams = options.systemParams ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /** `POST /v1beta3/projects/{projectId}:allocateIds` */
  async allocateIds(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "allocateIds"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:beginTransaction` */
  async beginTransaction(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "beginTransaction"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:commit` */
  async commit(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "commit"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:lookup` */
  async lookup(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "lookup"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:reserveIds` */
  async reserveIds(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "reserveIds"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:rollback` */
  async rollback(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "rollback"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:runAggregationQuery` */
  async runAggregationQuery(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "runAggregationQuery"), body, options);
  }

  /** `POST /v1beta3/projects/{projectId}:runQuery` */
  async runQuery(projectId: string, body: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", this.projectPath(projectId, "runQuery"), body, options);
  }

  /** Build the concrete operation path for a project. */
  projectPath(projectId: string, action: string): string {
    if (projectId.length === 0) {
      throw new Error("projectId must be a non-empty string");
    }
    return `/v1beta3/projects/${encodeURIComponent(projectId)}:${action}`;
  }

  private collectSystemParams(extra: SystemParams | undefined): Record<string, QueryValue> {
    const merged: SystemParams = { ...this.systemParams, ...extra };
    const query: Record<string, QueryValue> = {};
    for (const [field, name] of Object.entries(SYSTEM_PARAM_NAMES) as [keyof SystemParams, string][]) {
      query[name] = merged[field];
    }
    if (merged.key === undefined) {
      query.key = this.apiKey;
    }
    return query;
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, this.collectSystemParams(options.systemParams));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Convert a {@link SystemParams} object into Datastore wire query names. */
export function toSystemQuery(params: SystemParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [field, name] of Object.entries(SYSTEM_PARAM_NAMES) as [keyof SystemParams, string][]) {
    query[name] = toQueryValue(params[field]);
  }
  return query;
}
