/**
 * Zero-dependency TypeScript SDK for the Azure API Management Diagnostic API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_PATH = `${SERVICE_PATH}/{diagnosticId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "Diagnostic_ListByService" },
  { method: "HEAD", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_GetEntityTag" },
  { method: "GET", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Get" },
  { method: "PUT", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_CreateOrUpdate" },
  { method: "PATCH", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Update" },
  { method: "DELETE", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verbs used by the Azure API Management Diagnostic operations. */
export type HttpMethod = "GET" | "HEAD" | "PUT" | "PATCH" | "DELETE";

/** Per-request diagnostic pipeline settings. */
export interface PipelineDiagnosticSettings {
  readonly request?: { readonly headers?: readonly string[] };
  readonly response?: { readonly headers?: readonly string[] };
}

/** Sampling configuration of a diagnostic entity. */
export interface SamplingSettings {
  readonly samplingType?: string;
  readonly samplingCounter?: number;
}

/** Editable properties of a diagnostic contract. */
export interface DiagnosticContractProperties {
  readonly alwaysLog?: string;
  readonly loggerId?: string;
  readonly sampling?: SamplingSettings;
  readonly frontend?: PipelineDiagnosticSettings;
  readonly backend?: PipelineDiagnosticSettings;
  readonly enableHttpCorrelationHeaders?: boolean;
}

/** Diagnostic entity as returned by the Azure Resource Manager API. */
export interface DiagnosticContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DiagnosticContractProperties;
}

/** Paged result envelope returned by `Diagnostic_ListByService`. */
export interface DiagnosticCollection {
  readonly value?: readonly DiagnosticContract[];
  readonly nextLink?: string;
}

/** Error envelope returned by Azure Resource Manager on failures. */
export interface ErrorResponse {
  readonly error?: { readonly code?: string; readonly message?: string };
}

/** Path parameters shared by every service-scoped operation. */
export interface ServicePathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters of a single diagnostic entity. */
export interface DiagnosticPathParams extends ServicePathParams {
  readonly diagnosticId: string;
}

/** Parameters accepted by {@link ApiManagementClient.listDiagnostics}. */
export interface ListDiagnosticsParams extends ServicePathParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2019-12-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  token?: string;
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
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const header = response.headers.get("Retry-After");
  const seconds = header === null ? Number.NaN : Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

function pathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (/[/\\]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match: string, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return pathSegment(key, value);
  });
}

function serviceValues(params: ServicePathParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function diagnosticValues(params: DiagnosticPathParams): Record<string, string> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
    diagnosticId: params.diagnosticId,
  };
}

/**
 * Typed client for the Azure API Management Diagnostic API.
 *
 * @example
 * const client = new ApiManagementClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listDiagnostics({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /diagnostics` — lists all diagnostics of an API Management service. */
  async listDiagnostics(
    params: ListDiagnosticsParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCollection> {
    const res = await this.send(
      "GET",
      fillPath(SERVICE_PATH, serviceValues(params)),
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip, "api-version": this.apiVersion },
      undefined,
      options
    );
    return decode<DiagnosticCollection>(res.text);
  }

  /** `HEAD /diagnostics/{diagnosticId}` — returns the ETag of a diagnostic. */
  async getDiagnosticEntityTag(params: DiagnosticPathParams, options: RequestOptions = {}): Promise<string> {
    const res = await this.send(
      "HEAD",
      fillPath(DIAGNOSTIC_PATH, diagnosticValues(params)),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return res.headers.get("ETag") ?? "";
  }

  /** `GET /diagnostics/{diagnosticId}` — fetches a single diagnostic entity. */
  async getDiagnostic(params: DiagnosticPathParams, options: RequestOptions = {}): Promise<DiagnosticContract> {
    const res = await this.send(
      "GET",
      fillPath(DIAGNOSTIC_PATH, diagnosticValues(params)),
      { "api-version": this.apiVersion },
      undefined,
      options
    );
    return decode<DiagnosticContract>(res.text);
  }

  /** `PUT /diagnostics/{diagnosticId}` — creates or replaces a diagnostic. */
  async createOrUpdateDiagnostic(
    params: DiagnosticPathParams & { readonly ifMatch?: string },
    body: DiagnosticContract,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    const res = await this.send(
      "PUT",
      fillPath(DIAGNOSTIC_PATH, diagnosticValues(params)),
      { "api-version": this.apiVersion },
      body,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
    return decode<DiagnosticContract>(res.text);
  }

  /** `PATCH /diagnostics/{diagnosticId}` — updates a diagnostic. */
  async updateDiagnostic(
    params: DiagnosticPathParams & { readonly ifMatch: string },
    body: DiagnosticContract,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "PATCH",
      fillPath(DIAGNOSTIC_PATH, diagnosticValues(params)),
      { "api-version": this.apiVersion },
      body,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE /diagnostics/{diagnosticId}` — deletes a diagnostic. */
  async deleteDiagnostic(
    params: DiagnosticPathParams & { readonly ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      fillPath(DIAGNOSTIC_PATH, diagnosticValues(params)),
      { "api-version": this.apiVersion },
      undefined,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  private async send(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<{ status: number; headers: Headers; text: string }> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          return { status: response.status, headers: response.headers, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseJson(text)
        );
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
}

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
