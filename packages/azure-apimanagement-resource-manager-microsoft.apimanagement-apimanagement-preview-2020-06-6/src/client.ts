/**
 * Zero-dependency TypeScript SDK for the Azure API Management Diagnostics API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-6`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics",
    operationId: "Diagnostic_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
    operationId: "Diagnostic_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
    operationId: "Diagnostic_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
    operationId: "Diagnostic_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
    operationId: "Diagnostic_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
    operationId: "Diagnostic_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sampling settings of a diagnostic. */
export interface SamplingSettings {
  readonly samplingType?: string;
  readonly percentage?: number;
  readonly [key: string]: unknown;
}

/** Pipeline diagnostic settings payload. */
export interface DiagnosticContractProperties {
  readonly alwaysLog?: string;
  readonly loggerId?: string;
  readonly sampling?: SamplingSettings;
  readonly verbosity?: string;
  readonly httpCorrelationProtocol?: string;
  readonly frontend?: Record<string, unknown>;
  readonly backend?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** A diagnostic entity as returned by the Azure Resource Manager API. */
export interface DiagnosticContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: DiagnosticContractProperties;
  readonly [key: string]: unknown;
}

/** Paged collection of diagnostics. */
export interface DiagnosticCollection {
  readonly value?: readonly DiagnosticContract[];
  readonly nextLink?: string;
  readonly count?: number;
  readonly [key: string]: unknown;
}

/** Path parameters shared by every diagnostic operation. */
export interface ServiceScope {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
}

/** Parameters for `Diagnostic_ListByService`. */
export interface ListDiagnosticsParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters for the single-diagnostic operations. */
export interface DiagnosticParams extends ServiceScope {
  diagnosticId: string;
}

/** Parameters for `Diagnostic_CreateOrUpdate`. */
export interface CreateOrUpdateDiagnosticParams extends DiagnosticParams {
  body: DiagnosticContract;
  ifMatch?: string;
}

/** Parameters for `Diagnostic_Update`. */
export interface UpdateDiagnosticParams extends DiagnosticParams {
  body: DiagnosticContract;
  ifMatch: string;
}

/** Parameters for `Diagnostic_Delete`. */
export interface DeleteDiagnosticParams extends DiagnosticParams {
  ifMatch: string;
}

/** Response envelope carrying the `ETag` header plus the decoded body. */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly body: DiagnosticContract | undefined;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default resource group used when a call omits it. */
  resourceGroupName?: string;
  /** Default API Management service name used when a call omits it. */
  serviceName?: string;
  /** `api-version` query value (default `2020-06-01-preview`). */
  apiVersion?: string;
  /** Azure AD bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const DIAGNOSTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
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

interface RawResponse {
  readonly status: number;
  readonly etag: string | null;
  readonly body: unknown;
}

/**
 * Typed client for the Azure API Management Diagnostics API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId, resourceGroupName, serviceName });
 * const diagnostics = await client.listDiagnostics();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly serviceName: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET /.../diagnostics` — lists all diagnostics of the service instance. */
  async listDiagnostics(
    params: ListDiagnosticsParams = {},
    options: RequestOptions = {}
  ): Promise<DiagnosticCollection> {
    const raw = await this.request("GET", DIAGNOSTICS_PATH, this.scope(params), {
      $filter: params.filter,
      $top: params.top,
      $skip: params.skip,
    }, options);
    return (raw.body ?? {}) as DiagnosticCollection;
  }

  /** `HEAD /.../diagnostics/{diagnosticId}` — reads the entity tag of a diagnostic. */
  async getDiagnosticEntityTag(
    params: DiagnosticParams,
    options: RequestOptions = {}
  ): Promise<string | null> {
    const raw = await this.request("HEAD", DIAGNOSTIC_PATH, this.diagnosticScope(params), {}, options);
    return raw.etag;
  }

  /** `GET /.../diagnostics/{diagnosticId}` — reads one diagnostic. */
  async getDiagnostic(
    params: DiagnosticParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const raw = await this.request("GET", DIAGNOSTIC_PATH, this.diagnosticScope(params), {}, options);
    return { etag: raw.etag, body: raw.body as DiagnosticContract | undefined };
  }

  /** `PUT /.../diagnostics/{diagnosticId}` — creates or updates a diagnostic. */
  async createOrUpdateDiagnostic(
    params: CreateOrUpdateDiagnosticParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const raw = await this.request(
      "PUT",
      DIAGNOSTIC_PATH,
      this.diagnosticScope(params),
      {},
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
    return { etag: raw.etag, body: raw.body as DiagnosticContract | undefined };
  }

  /** `PATCH /.../diagnostics/{diagnosticId}` — updates a diagnostic. */
  async updateDiagnostic(
    params: UpdateDiagnosticParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const raw = await this.request(
      "PATCH",
      DIAGNOSTIC_PATH,
      this.diagnosticScope(params),
      {},
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
    return { etag: raw.etag, body: raw.body as DiagnosticContract | undefined };
  }

  /** `DELETE /.../diagnostics/{diagnosticId}` — deletes a diagnostic. */
  async deleteDiagnostic(params: DeleteDiagnosticParams, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", DIAGNOSTIC_PATH, this.diagnosticScope(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  private scope(params: ServiceScope): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId ?? this.subscriptionId ?? "",
      resourceGroupName: params.resourceGroupName ?? this.resourceGroupName ?? "",
      serviceName: params.serviceName ?? this.serviceName ?? "",
    };
  }

  private diagnosticScope(params: DiagnosticParams): Record<string, string> {
    return { ...this.scope(params), diagnosticId: params.diagnosticId };
  }

  private async request(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResponse> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, etag: response.headers.get("ETag"), body: parsed };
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
