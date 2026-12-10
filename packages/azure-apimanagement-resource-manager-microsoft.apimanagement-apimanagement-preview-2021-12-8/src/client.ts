/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`2021-12-01-preview`).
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
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics", operationId: "Diagnostic_ListByService" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}", operationId: "Diagnostic_GetEntityTag" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}", operationId: "Diagnostic_Get" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}", operationId: "Diagnostic_CreateOrUpdate" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}", operationId: "Diagnostic_Update" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}", operationId: "Diagnostic_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON document returned by Azure Resource Manager. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Path parameters shared by every Azure API Management operation. */
export interface Scope {
  /** Azure subscription identifier. */
  subscriptionId: string;
  /** Resource group containing the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Parameters accepted by {@link OrchidClient.diagnosticListByService}. */
export interface DiagnosticListParams extends Scope {
  /** OData filter, e.g. `name eq 'applicationinsights'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters accepted by {@link OrchidClient.diagnosticGetEntityTag} and {@link OrchidClient.diagnosticGet}. */
export interface DiagnosticIdParams extends Scope {
  /** Diagnostic identifier. */
  diagnosticId: string;
}

/** Parameters accepted by {@link OrchidClient.diagnosticCreateOrUpdate}. */
export interface DiagnosticCreateParams extends DiagnosticIdParams {
  /** Diagnostic payload. */
  body: JsonValue;
  /** Entity tag for optimistic concurrency (`If-Match`). */
  ifMatch?: string;
}

/** Parameters accepted by {@link OrchidClient.diagnosticUpdate}. */
export interface DiagnosticUpdateParams extends DiagnosticIdParams {
  /** Diagnostic payload. */
  body: JsonValue;
  /** Entity tag for optimistic concurrency (`If-Match`, required). */
  ifMatch: string;
}

/** Parameters accepted by {@link OrchidClient.diagnosticDelete}. */
export interface DiagnosticDeleteParams extends DiagnosticIdParams {
  /** Entity tag for optimistic concurrency (`If-Match`, required). */
  ifMatch: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value, defaults to `2021-12-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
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
}

/** Decoded response: parsed JSON body plus the raw `Response`. */
export interface ApiResult<T> {
  readonly data: T;
  readonly status: number;
  readonly etag: string | null;
  readonly response: Response;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const SERVICE_PREFIX = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const DIAGNOSTICS_PATH = `${SERVICE_PREFIX}/diagnostics`;
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(value);
  });
}

function requireSegment(value: string, name: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Path parameter "${name}" must be a non-empty string`);
  }
  if (/[/\\?#]/.test(value) || value.includes("..")) {
    throw new Error(`Path parameter "${name}" contains a forbidden character`);
  }
  return value;
}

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

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.diagnosticListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Path template of `Diagnostic_ListByService`. */
  static readonly LIST_PATH = DIAGNOSTICS_PATH;
  /** Path template shared by every single-diagnostic operation. */
  static readonly ITEM_PATH = DIAGNOSTIC_PATH;

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Shared path substitution for every diagnostic operation. */
  private itemPath(params: DiagnosticIdParams): string {
    return fillPath(DIAGNOSTIC_PATH, {
      subscriptionId: requireSegment(params.subscriptionId, "subscriptionId"),
      resourceGroupName: requireSegment(params.resourceGroupName, "resourceGroupName"),
      serviceName: requireSegment(params.serviceName, "serviceName"),
      diagnosticId: requireSegment(params.diagnosticId, "diagnosticId"),
    });
  }

  /** `GET /diagnostics` — lists all diagnostics of the service instance. */
  async diagnosticListByService(
    params: DiagnosticListParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<JsonValue>> {
    const path = fillPath(DIAGNOSTICS_PATH, {
      subscriptionId: requireSegment(params.subscriptionId, "subscriptionId"),
      resourceGroupName: requireSegment(params.resourceGroupName, "resourceGroupName"),
      serviceName: requireSegment(params.serviceName, "serviceName"),
    });
    return this.request<JsonValue>(
      "GET",
      path,
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, "api-version": this.apiVersion },
      options
    );
  }

  /** `HEAD /diagnostics/{diagnosticId}` — returns the entity tag of a diagnostic. */
  async diagnosticGetEntityTag(
    params: DiagnosticIdParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<undefined>> {
    return this.request<undefined>(
      "HEAD",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `GET /diagnostics/{diagnosticId}` — returns a single diagnostic. */
  async diagnosticGet(params: DiagnosticIdParams, options: RequestOptions = {}): Promise<ApiResult<JsonValue>> {
    return this.request<JsonValue>(
      "GET",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options
    );
  }

  /** `PUT /diagnostics/{diagnosticId}` — creates or replaces a diagnostic. */
  async diagnosticCreateOrUpdate(
    params: DiagnosticCreateParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<JsonValue>> {
    return this.request<JsonValue>(
      "PUT",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options,
      params.body,
      params.ifMatch
    );
  }

  /** `PATCH /diagnostics/{diagnosticId}` — updates an existing diagnostic. */
  async diagnosticUpdate(
    params: DiagnosticUpdateParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<JsonValue>> {
    return this.request<JsonValue>(
      "PATCH",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options,
      params.body,
      params.ifMatch
    );
  }

  /** `DELETE /diagnostics/{diagnosticId}` — deletes a diagnostic. */
  async diagnosticDelete(
    params: DiagnosticDeleteParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<undefined>> {
    return this.request<undefined>(
      "DELETE",
      this.itemPath(params),
      { "api-version": this.apiVersion },
      options,
      undefined,
      params.ifMatch
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: JsonValue,
    ifMatch?: string
  ): Promise<ApiResult<T>> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ifMatch));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return {
            data: parsed as T,
            status: response.status,
            etag: response.headers.get("ETag"),
            response,
          };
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
