/**
 * Zero-dependency TypeScript SDK for the Azure API Management Diagnostic
 * resource provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-9`,
 * API version `2022-09-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const DIAGNOSTICS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics";
const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/{diagnosticId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DIAGNOSTICS_PATH, operationId: "Diagnostic_ListByService" },
  { method: "DELETE", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Delete" },
  { method: "GET", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Get" },
  { method: "HEAD", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_GetEntityTag" },
  { method: "PATCH", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_Update" },
  { method: "PUT", path: DIAGNOSTIC_PATH, operationId: "Diagnostic_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Resource metadata shared by every Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Body logging settings for one HTTP message direction. */
export interface BodyDiagnosticSettings {
  /** Number of request body bytes to log (maximum 8192). */
  bytes?: number;
}

/** Header and body settings for one HTTP message direction. */
export interface HttpMessageDiagnostic {
  body?: BodyDiagnosticSettings;
  /** Array of HTTP Headers to log. */
  headers?: readonly string[];
}

/** Diagnostic settings for incoming/outgoing HTTP messages to the Gateway. */
export interface PipelineDiagnosticSettings {
  request?: HttpMessageDiagnostic;
  response?: HttpMessageDiagnostic;
}

/** Sampling settings for a Diagnostic. */
export interface SamplingSettings {
  /** Rate of sampling for fixed-rate sampling (0-100). */
  percentage?: number;
  samplingType?: "fixed";
}

/** Diagnostic Entity Properties. */
export interface DiagnosticContractProperties {
  alwaysLog?: "allErrors";
  backend?: PipelineDiagnosticSettings;
  frontend?: PipelineDiagnosticSettings;
  httpCorrelationProtocol?: "None" | "Legacy" | "W3C";
  logClientIp?: boolean;
  /** Resource Id of a target logger. */
  loggerId: string;
  sampling?: SamplingSettings;
  verbosity?: "verbose" | "information" | "error";
}

/** Diagnostic details contract. */
export interface DiagnosticContract extends Resource {
  readonly properties?: DiagnosticContractProperties;
}

/** Paged Diagnostic list representation. */
export interface DiagnosticCollection {
  nextLink?: string;
  value?: readonly DiagnosticContract[];
}

/** Diagnostic payload supplied to the create and update operations. */
export interface DiagnosticParameters {
  readonly properties?: DiagnosticContractProperties;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Common path parameters of every operation in this provider. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Parameters for the `Diagnostic_ListByService` operation. */
export interface ListByServiceParams extends ServiceScopeParams {
  /** OData filter over the `name` field. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
}

/** Parameters for operations addressing one diagnostic entity. */
export interface DiagnosticParams extends ServiceScopeParams {
  /** Diagnostic identifier, unique in the service instance. */
  diagnosticId: string;
}

/** Parameters for `Diagnostic_Delete`. */
export interface DeleteDiagnosticParams extends DiagnosticParams {
  /** ETag of the entity; must match the current state or be `*`. */
  ifMatch: string;
}

/** Parameters for `Diagnostic_Update`. */
export interface UpdateDiagnosticParams extends DeleteDiagnosticParams {
  /** Update parameters. */
  parameters: DiagnosticParameters;
}

/** Parameters for `Diagnostic_CreateOrUpdate`. */
export interface CreateOrUpdateDiagnosticParams extends DiagnosticParams {
  /** ETag of the entity; not required when creating. */
  ifMatch?: string;
  /** Create or Update parameters. */
  parameters: DiagnosticParameters;
}

/** Entity state (ETag) header of a diagnostic resource. */
export interface EntityTagResult {
  /** Value of the `ETag` response header, when present. */
  readonly etag?: string;
  readonly status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  apiVersion?: string;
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

interface RequestInput {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly options: RequestOptions;
  /** Treat any 2xx as success and return the response metadata instead of parsed JSON. */
  readonly raw?: boolean;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function toPathParams(params: DiagnosticParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
    diagnosticId: params.diagnosticId,
  };
}

/**
 * Typed client for the Azure API Management Diagnostic provider.
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../diagnostics` — lists all diagnostics of the service instance. */
  async diagnosticListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCollection> {
    return this.request<DiagnosticCollection>({
      method: "GET",
      pathTemplate: DIAGNOSTICS_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      options,
    });
  }

  /** `GET .../diagnostics/{diagnosticId}` — gets one diagnostic. */
  async diagnosticGet(
    params: DiagnosticParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    return this.request<DiagnosticContract>({
      method: "GET",
      pathTemplate: DIAGNOSTIC_PATH,
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../diagnostics/{diagnosticId}` — gets the entity state (ETag). */
  async diagnosticGetEntityTag(
    params: DiagnosticParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.request<EntityTagResult>({
      method: "HEAD",
      pathTemplate: DIAGNOSTIC_PATH,
      pathParams: toPathParams(params),
      options,
      raw: true,
    });
  }

  /** `PUT .../diagnostics/{diagnosticId}` — creates or updates a diagnostic. */
  async diagnosticCreateOrUpdate(
    params: CreateOrUpdateDiagnosticParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    return this.request<DiagnosticContract>({
      method: "PUT",
      pathTemplate: DIAGNOSTIC_PATH,
      pathParams: toPathParams(params),
      headers: { "If-Match": params.ifMatch },
      body: params.parameters,
      options,
    });
  }

  /** `PATCH .../diagnostics/{diagnosticId}` — updates one diagnostic. */
  async diagnosticUpdate(params: UpdateDiagnosticParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "PATCH",
      pathTemplate: DIAGNOSTIC_PATH,
      pathParams: toPathParams(params),
      headers: { "If-Match": params.ifMatch },
      body: params.parameters,
      options,
    });
  }

  /** `DELETE .../diagnostics/{diagnosticId}` — deletes one diagnostic. */
  async diagnosticDelete(params: DeleteDiagnosticParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "DELETE",
      pathTemplate: DIAGNOSTIC_PATH,
      pathParams: toPathParams(params),
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(input: RequestInput): Promise<T> {
    const { method, pathTemplate, pathParams, query, headers: extraHeaders, body, options, raw } = input;
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();

        if (response.ok) {
          if (raw) {
            const etag = response.headers.get("ETag");
            return (etag === null ? { status: response.status } : { etag, status: response.status }) as T;
          }
          return parseBody(text, true, response.status) as T;
        }

        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
