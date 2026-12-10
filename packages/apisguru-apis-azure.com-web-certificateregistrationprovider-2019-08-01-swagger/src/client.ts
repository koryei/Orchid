/**
 * Zero-dependency TypeScript SDK for the Azure Certificate Registration
 * Provider API (2019-08-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-azure.com-web-certificateregistrationprovider-2019-08-01-swagger.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Display metadata for a resource provider operation. */
export interface CsmOperationDisplay {
  /** Short description of the operation. */
  description?: string;
  /** Human readable operation name. */
  operation?: string;
  /** Resource provider that owns the operation. */
  provider?: string;
  /** Resource the operation acts on. */
  resource?: string;
}

/** Log definition of a single resource metric. */
export interface LogSpecification {
  /** Duration of the log blob. */
  blobDuration?: string;
  /** Display name of the log. */
  displayName?: string;
  /** Name of the log. */
  name?: string;
}

/** Retention policy of a resource metric. */
export interface MetricAvailability {
  /** Duration of the metric blob. */
  blobDuration?: string;
  /** Granularity of the metric. */
  timeGrain?: string;
}

/** Dimension of a resource metric. */
export interface MetricDimension {
  /** Display name of the dimension. */
  displayName?: string;
  /** Internal name of the dimension. */
  internalName?: string;
  /** Name of the dimension. */
  name?: string;
  /** Whether the dimension is exported for the shoebox. */
  toBeExportedForShoebox?: boolean;
}

/** Definition of a single resource metric. */
export interface MetricSpecification {
  /** Aggregation type of the metric. */
  aggregationType?: string;
  /** Supported availabilities. */
  availabilities?: MetricAvailability[];
  /** Category of the metric. */
  category?: string;
  /** Supported dimensions. */
  dimensions?: MetricDimension[];
  /** Description shown to users. */
  displayDescription?: string;
  /** Display name of the metric. */
  displayName?: string;
  /** Whether regional MDM account is enabled. */
  enableRegionalMdmAccount?: boolean;
  /** Whether gaps are filled with zero. */
  fillGapWithZero?: boolean;
  /** Whether the metric is internal. */
  isInternal?: boolean;
  /** Filter pattern applied to the metric. */
  metricFilterPattern?: string;
  /** Name of the metric. */
  name?: string;
  /** Source MDM account. */
  sourceMdmAccount?: string;
  /** Source MDM namespace. */
  sourceMdmNamespace?: string;
  /** Supported time grain types. */
  supportedTimeGrainTypes?: string[];
  /** Whether instance level aggregation is supported. */
  supportsInstanceLevelAggregation?: boolean;
  /** Unit of the metric. */
  unit?: string;
}

/** Resource metrics service provided by Microsoft.Insights. */
export interface ServiceSpecification {
  /** Log definitions. */
  logSpecifications?: LogSpecification[];
  /** Metric definitions. */
  metricSpecifications?: MetricSpecification[];
}

/** Properties available for a Microsoft.Web resource provider operation. */
export interface CsmOperationProperties {
  /** Service specification describing metrics and logs. */
  serviceSpecification?: ServiceSpecification;
}

/** Description of an operation available for the Microsoft.Web resource provider. */
export interface CsmOperationDescription {
  /** Display metadata. */
  display?: CsmOperationDisplay;
  /** Name of the operation. */
  name?: string;
  /** Origin of the operation. */
  origin?: string;
  /** Operation properties. */
  properties?: CsmOperationProperties;
}

/** Collection of Azure resource manager operation metadata. */
export interface CsmOperationCollection {
  /** Link to the next page of resources. */
  nextLink?: string;
  /** Collection of operations. */
  value: CsmOperationDescription[];
}

/** Detailed error information. */
export interface ErrorEntity {
  /** Standardized string identifying the error. */
  code?: string;
  /** Detailed errors. */
  details?: ErrorEntity[];
  /** More information to debug the error. */
  innererror?: string;
  /** Detailed error description and debugging information. */
  message?: string;
  /** Target of the error. */
  target?: string;
}

/** App Service error response envelope. */
export interface DefaultErrorResponse {
  /** Error model. */
  error?: ErrorEntity;
}

/** Query options accepted by the operations listing operation. */
export interface ListOperationsQuery {
  /** The API version to use for this operation, e.g. `2019-08-01`. */
  apiVersion?: string;
}

/** Configuration for {@link CertificateRegistrationProviderClient}. */
export interface CertificateRegistrationProviderClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Static Azure AD access token. Prefer {@link CertificateRegistrationProviderClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async access token supplier, invoked before every request. */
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class CertificateRegistrationApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CertificateRegistrationApiError";
    this.status = status;
    this.body = body;
  }
}

/** The API version pinned by the 2019-08-01 OpenAPI document. */
export const API_VERSION = "2019-08-01";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://management.azure.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
    return encodePathValue(String(value));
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
  if (err instanceof CertificateRegistrationApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Azure Certificate Registration Provider API. */
export class CertificateRegistrationProviderClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: CertificateRegistrationProviderClientOptions = {}) {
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
        const hinted =
          err instanceof CertificateRegistrationApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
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
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (opts.body instanceof FormData || typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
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
      const error = new CertificateRegistrationApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `GET /providers/Microsoft.CertificateRegistration/operations` -
   * Implements Csm operations Api to exposes the list of available Csm Apis
   * under the resource provider.
   */
  listOperations(query: ListOperationsQuery = {}): Promise<CsmOperationCollection> {
    return this.request<CsmOperationCollection>(
      "GET",
      "/providers/Microsoft.CertificateRegistration/operations",
      { query: { "api-version": query.apiVersion ?? API_VERSION } }
    );
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/providers/Microsoft.CertificateRegistration/operations",
    operationId: "CertificateRegistrationProvider_ListOperations",
  },
];
