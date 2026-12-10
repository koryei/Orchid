/**
 * Zero-dependency TypeScript SDK for the Azure API Management Diagnostic service
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-8`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const DIAGNOSTICS = `${SERVICE_BASE}/diagnostics`;

const DIAGNOSTIC = `${DIAGNOSTICS}/{diagnosticId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: DIAGNOSTICS, operationId: "Diagnostic_ListByService" },
  { method: "HEAD", path: DIAGNOSTIC, operationId: "Diagnostic_GetEntityTag" },
  { method: "GET", path: DIAGNOSTIC, operationId: "Diagnostic_Get" },
  { method: "PUT", path: DIAGNOSTIC, operationId: "Diagnostic_CreateOrUpdate" },
  { method: "PATCH", path: DIAGNOSTIC, operationId: "Diagnostic_Update" },
  { method: "DELETE", path: DIAGNOSTIC, operationId: "Diagnostic_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Log format for the diagnostic pipeline. */
export type HttpCorrelationProtocol = "None" | "Legacy" | "W3C";

/** Verbosity level applied to the diagnostic traces. */
export type Verbosity = "verbose" | "information" | "error";

/** Operation name format used in telemetry. */
export type OperationNameFormat = "Name" | "Url";

/** Sampling settings of the diagnostic. */
export interface SamplingSettings {
  readonly samplingType?: "fixed";
  readonly percentage?: number;
}

/** Body logging settings. */
export interface BodyDiagnosticSettings {
  readonly bytes?: number;
}

/** One masking entity. */
export interface DataMaskingEntity {
  readonly mode?: "Mask" | "Hide";
  readonly value?: string;
}

/** Data masking rules applied to logged payloads. */
export interface DataMasking {
  readonly headers?: readonly DataMaskingEntity[];
  readonly queryParams?: readonly DataMaskingEntity[];
}

/** HTTP message diagnostic settings. */
export interface HttpMessageDiagnostic {
  readonly body?: BodyDiagnosticSettings;
  readonly dataMasking?: DataMasking;
  readonly headers?: readonly string[];
}

/** Diagnostic settings for a single pipeline direction. */
export interface PipelineDiagnosticSettings {
  readonly request?: HttpMessageDiagnostic;
  readonly response?: HttpMessageDiagnostic;
}

/** Body of the `Diagnostic` entity. */
export interface DiagnosticContract {
  readonly alwaysLog?: "allErrors";
  readonly backend?: PipelineDiagnosticSettings;
  readonly frontend?: PipelineDiagnosticSettings;
  readonly httpCorrelationProtocol?: HttpCorrelationProtocol;
  readonly logClientIp?: boolean;
  readonly loggerId: string;
  readonly metrics?: boolean;
  readonly operationNameFormat?: OperationNameFormat;
  readonly sampling?: SamplingSettings;
  readonly verbosity?: Verbosity;
  readonly workspaceId?: string;
}

/** Paged collection of diagnostics. */
export interface DiagnosticCollection {
  readonly count?: number;
  readonly nextLink?: string;
  readonly value?: readonly DiagnosticContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  /** `If-Match` entity tag for conditional operations. */
  etag?: string;
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for the diagnostic entity routes. */
export interface DiagnosticParams extends ServiceParams {
  diagnosticId: string;
}

/** Parameters for the diagnostic listing. */
export interface DiagnosticListParams extends ServiceParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Response of the entity-tag probe. */
export interface EntityTagResult {
  readonly etag: string | undefined;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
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

interface RequestSpec {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly ifMatch?: string;
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Azure API Management Diagnostic service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const diagnostics = await client.diagnosticListByService({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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

  /** `GET .../service/{serviceName}/diagnostics` — lists all diagnostics of the service. */
  async diagnosticListByService(
    params: DiagnosticListParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCollection> {
    const response = await this.send({
      method: "GET",
      pathTemplate: DIAGNOSTICS,
      pathParams: servicePathParams(params),
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      apiVersion: options.apiVersion,
      signal: options.signal,
    });
    return (await readJson(response)) as DiagnosticCollection;
  }

  /** `HEAD .../diagnostics/{diagnosticId}` — gets the entity state (Etag) version. */
  async diagnosticGetEntityTag(params: DiagnosticParams, options: RequestOptions = {}): Promise<EntityTagResult> {
    const response = await this.send({
      method: "HEAD",
      pathTemplate: DIAGNOSTIC,
      pathParams: diagnosticPathParams(params),
      apiVersion: options.apiVersion,
      signal: options.signal,
    });
    return { etag: response.headers.get("ETag") ?? undefined };
  }

  /** `GET .../diagnostics/{diagnosticId}` — gets the details of one diagnostic. */
  async diagnosticGet(params: DiagnosticParams, options: RequestOptions = {}): Promise<DiagnosticContract> {
    const response = await this.send({
      method: "GET",
      pathTemplate: DIAGNOSTIC,
      pathParams: diagnosticPathParams(params),
      apiVersion: options.apiVersion,
      signal: options.signal,
    });
    return (await readJson(response)) as DiagnosticContract;
  }

  /** `PUT .../diagnostics/{diagnosticId}` — creates or updates a diagnostic. */
  async diagnosticCreateOrUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    const response = await this.send({
      method: "PUT",
      pathTemplate: DIAGNOSTIC,
      pathParams: diagnosticPathParams(params),
      body,
      ifMatch: options.etag,
      apiVersion: options.apiVersion,
      signal: options.signal,
    });
    return (await readJson(response)) as DiagnosticContract;
  }

  /** `PATCH .../diagnostics/{diagnosticId}` — updates an existing diagnostic. */
  async diagnosticUpdate(
    params: DiagnosticParams,
    body: DiagnosticContract,
    options: RequestOptions = {}
  ): Promise<DiagnosticContract> {
    const response = await this.send({
      method: "PATCH",
      pathTemplate: DIAGNOSTIC,
      pathParams: diagnosticPathParams(params),
      body,
      ifMatch: requireEtag(options.etag),
      apiVersion: options.apiVersion,
      signal: options.signal,
    });
    return (await readJson(response)) as DiagnosticContract;
  }

  /** `DELETE .../diagnostics/{diagnosticId}` — deletes the diagnostic. */
  async diagnosticDelete(params: DiagnosticParams, options: RequestOptions = {}): Promise<void> {
    const response = await this.send({
      method: "DELETE",
      pathTemplate: DIAGNOSTIC,
      pathParams: diagnosticPathParams(params),
      ifMatch: requireEtag(options.etag),
      apiVersion: options.apiVersion,
      signal: options.signal,
    });
    await response.text();
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private buildHeaders(ifMatch: string | undefined, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    if (ifMatch !== undefined) {
      headers.set("If-Match", sanitizeHeaderValue(ifMatch));
    }
    return headers;
  }

  private async send(spec: RequestSpec): Promise<Response> {
    const url = this.buildUrl(spec.pathTemplate, spec.pathParams, {
      ...spec.query,
      "api-version": spec.apiVersion ?? this.apiVersion,
    });
    const body = spec.body === undefined ? undefined : JSON.stringify(spec.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(spec.ifMatch, body !== undefined);
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }

        const text = await response.text();
        const parsed = parseBody(text, false, response.status);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${spec.pathTemplate}`, response.status, parsed);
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
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  return parseBody(text, true, response.status);
}

function servicePathParams(params: ServiceParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
}

function diagnosticPathParams(params: DiagnosticParams): Record<string, PathValue> {
  return { ...servicePathParams(params), diagnosticId: params.diagnosticId };
}

function requireEtag(etag: string | undefined): string {
  if (etag === undefined || etag.length === 0) {
    throw new Error("Missing required If-Match entity tag");
  }
  return etag;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
