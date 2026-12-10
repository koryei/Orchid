/**
 * Zero-dependency TypeScript SDK for the Azure API Management Certificate
 * resource provider (`apisguru-apis-azure.com-apimanagement-apimcertificates-2019-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path of the certificate collection of one API Management instance. */
export const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";

/** Path of a single certificate entity of one API Management instance. */
export const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CERTIFICATES_PATH, operationId: "Certificate_ListByService" },
  { method: "DELETE", path: CERTIFICATE_PATH, operationId: "Certificate_Delete" },
  { method: "GET", path: CERTIFICATE_PATH, operationId: "Certificate_Get" },
  { method: "HEAD", path: CERTIFICATE_PATH, operationId: "Certificate_GetEntityTag" },
  { method: "PUT", path: CERTIFICATE_PATH, operationId: "Certificate_CreateOrUpdate" },
];

/** Fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties of the Certificate contract. */
export interface CertificateContractProperties {
  /** Expiration date of the certificate (ISO 8601 `yyyy-MM-ddTHH:mm:ssZ`). */
  readonly expirationDate: string;
  /** Subject attribute of the certificate. */
  readonly subject: string;
  /** Thumbprint of the certificate. */
  readonly thumbprint: string;
}

/** Certificate details as returned by the API Management service. */
export interface CertificateContract {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type for API Management resource. */
  readonly type?: string;
  readonly properties?: CertificateContractProperties;
}

/** Paged Certificates list representation. */
export interface CertificateCollection {
  /** Page values. */
  readonly value?: readonly CertificateContract[];
  /** Next page link if any. */
  readonly nextLink?: string;
}

/** Parameters supplied to the CreateOrUpdate certificate operation. */
export interface CertificateCreateOrUpdateProperties {
  /** Base 64 encoded certificate using the application/x-pkcs12 representation. */
  readonly data: string;
  /** Password for the Certificate. */
  readonly password: string;
}

/** Certificate create or update details. */
export interface CertificateCreateOrUpdateParameters {
  readonly properties: CertificateCreateOrUpdateProperties;
}

/** Entity state returned by a HEAD request on the certificate resource. */
export interface CertificateEntityTag {
  /** Opaque current entity state version, or null when the header is absent. */
  readonly etag: string | null;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
  readonly signal?: AbortSignal;
}

/** Common path parameters identifying an API Management instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion?: string;
}

/** Options accepted by `Certificate_ListByService`. */
export interface CertificateListParams extends ServiceParams {
  /** OData filter over name, subject, thumbprint and expirationDate. */
  readonly filter?: string;
  /** Number of records to return (minimum 1). */
  readonly top?: number;
  /** Number of records to skip (minimum 0). */
  readonly skip?: number;
}

/** Options accepted by the single-certificate operations. */
export interface CertificateParams extends ServiceParams {
  readonly certificateId: string;
}

/** Options accepted by `Certificate_CreateOrUpdate`. */
export interface CertificateCreateOrUpdateParams extends CertificateParams {
  /** Create or Update parameters (required request body). */
  readonly body: CertificateCreateOrUpdateParameters;
  /** ETag of the entity, required when updating an existing certificate. */
  readonly ifMatch?: string;
}

/** Options accepted by `Certificate_Delete`. */
export interface CertificateDeleteParams extends CertificateParams {
  /** ETag of the entity, `*` for an unconditional delete. */
  readonly ifMatch: string;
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
const DEFAULT_API_VERSION = "2019-01-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

interface ApiResponse<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

interface RequestSpec {
  readonly pathParams: Record<string, string>;
  readonly query: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly options: RequestOptions;
}

/**
 * Typed client for the Azure API Management Certificate resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const certificates = await client.certificateListByService({
 *   subscriptionId: "subid",
 *   resourceGroupName: "rg1",
 *   serviceName: "apimService1",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  /** Build a same-origin URL for a concrete endpoint path. */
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Interpolate `{name}` placeholders of a path template with encoded values. */
  buildPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeSegment(value, key);
    });
  }

  /**
   * `GET .../certificates` (Certificate_ListByService) — lists a collection of
   * all certificates in the specified service instance.
   */
  async certificateListByService(
    params: CertificateListParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    const response = await this.request<CertificateCollection>("GET", CERTIFICATES_PATH, {
      pathParams: this.servicePathParams(params),
      query: {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options,
    });
    return response.data;
  }

  /**
   * `GET .../certificates/{certificateId}` (Certificate_Get) — gets the details
   * of the certificate specified by its identifier.
   */
  async certificateGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    const response = await this.request<CertificateContract>("GET", CERTIFICATE_PATH, {
      pathParams: this.certificatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return response.data;
  }

  /**
   * `HEAD .../certificates/{certificateId}` (Certificate_GetEntityTag) — gets
   * the entity state (ETag) version of the certificate.
   */
  async certificateGetEntityTag(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateEntityTag> {
    const response = await this.request<unknown>("HEAD", CERTIFICATE_PATH, {
      pathParams: this.certificatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
    return { etag: response.headers.get("ETag") };
  }

  /**
   * `PUT .../certificates/{certificateId}` (Certificate_CreateOrUpdate) —
   * creates or updates the certificate used for backend authentication.
   */
  async certificateCreateOrUpdate(
    params: CertificateCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    const response = await this.request<CertificateContract>("PUT", CERTIFICATE_PATH, {
      pathParams: this.certificatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      headers: params.ifMatch === undefined ? undefined : { "If-Match": params.ifMatch },
      options,
    });
    return response.data;
  }

  /**
   * `DELETE .../certificates/{certificateId}` (Certificate_Delete) — deletes
   * the specified certificate.
   */
  async certificateDelete(
    params: CertificateDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", CERTIFICATE_PATH, {
      pathParams: this.certificatePathParams(params),
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  private servicePathParams(params: ServiceParams): Record<string, string> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private certificatePathParams(params: CertificateParams): Record<string, string> {
    return { ...this.servicePathParams(params), certificateId: params.certificateId };
  }

  private prepareHeaders(extra?: Record<string, string>): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (this.accessToken !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<ApiResponse<T>> {
    const path = this.buildPath(pathTemplate, spec.pathParams);
    const url = this.buildUrl(path, spec.query);
    const preparedHeaders = this.prepareHeaders(spec.headers);
    let bodyStr: string | undefined;
    if (spec.body !== undefined) {
      preparedHeaders.set("Content-Type", "application/json");
      bodyStr = JSON.stringify(spec.body);
    }

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers(preparedHeaders);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyStr !== undefined) {
          init.body = bodyStr;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        spec.options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
