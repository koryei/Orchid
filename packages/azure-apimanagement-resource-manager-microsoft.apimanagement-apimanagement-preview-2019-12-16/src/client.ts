/**
 * Zero-dependency TypeScript SDK for the Azure API Management Certificate API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-16`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates`;
const CERTIFICATE_ITEM_PATH = `${CERTIFICATE_PATH}/{certificateId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CERTIFICATE_PATH, operationId: "Certificate_ListByService" },
  { method: "HEAD", path: CERTIFICATE_ITEM_PATH, operationId: "Certificate_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_ITEM_PATH, operationId: "Certificate_Get" },
  { method: "PUT", path: CERTIFICATE_ITEM_PATH, operationId: "Certificate_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_ITEM_PATH, operationId: "Certificate_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource coordinates shared by every operation. */
export interface ResourceScope {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Paging / filtering parameters accepted by the list operation. */
export interface ListCertificatesParams extends ResourceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters accepted by the single-certificate operations. */
export interface CertificateParams extends ResourceScope {
  certificateId: string;
}

/** Base64-encoded certificate payload. */
export interface CertificateCreateOrUpdateParameters {
  readonly data: string;
  readonly password?: string;
}

/** Body accepted by {@link OrchidClient.createOrUpdateCertificate}. */
export interface CreateOrUpdateCertificateParams extends CertificateParams {
  body: CertificateCreateOrUpdateParameters;
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id applied to every call that omits one. */
  subscriptionId?: string;
  /** API version query parameter (default `2019-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** A certificate entity returned by the API. */
export interface CertificateContract {
  readonly id?: string;
  readonly type?: string;
  readonly name?: string;
  readonly properties?: {
    readonly subject?: string;
    readonly thumbprint?: string;
    readonly expirationDate?: string;
  };
}

/** Paged collection of certificates. */
export interface CertificateCollection {
  readonly value?: readonly CertificateContract[];
  readonly nextLink?: string;
  readonly count?: number;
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management Certificate API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId });
 * const certificates = await client.listCertificates({ resourceGroupName: "rg", serviceName: "apim" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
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
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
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

  /** `GET /certificates` — lists every certificate of the service instance. */
  async listCertificates(
    params: ListCertificatesParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      CERTIFICATE_PATH,
      this.pathValues(params, undefined),
      { $filter: params.filter, $top: params.top, $skip: params.skip, "api-version": this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `HEAD /certificates/{certificateId}` — reads the entity tag of a certificate. */
  async getCertificateEntityTag(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<{ readonly etag: string | null }> {
    const response = await this.requestRaw(
      "HEAD",
      CERTIFICATE_ITEM_PATH,
      this.pathValues(params, params.certificateId),
      { "api-version": this.apiVersion },
      undefined,
      {},
      options
    );
    return { etag: response.headers.get("ETag") };
  }

  /** `GET /certificates/{certificateId}` — reads one certificate. */
  async getCertificate(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>(
      "GET",
      CERTIFICATE_ITEM_PATH,
      this.pathValues(params, params.certificateId),
      { "api-version": this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `PUT /certificates/{certificateId}` — creates or updates a certificate. */
  async createOrUpdateCertificate(
    params: CreateOrUpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch) {
      headers["If-Match"] = params.ifMatch;
    }
    return this.request<CertificateContract>(
      "PUT",
      CERTIFICATE_ITEM_PATH,
      this.pathValues(params, params.certificateId),
      { "api-version": this.apiVersion },
      params.body,
      headers,
      options
    );
  }

  /** `DELETE /certificates/{certificateId}` — deletes a certificate. */
  async deleteCertificate(params: CertificateParams, options: RequestOptions = {}): Promise<void> {
    await this.requestRaw(
      "DELETE",
      CERTIFICATE_ITEM_PATH,
      this.pathValues(params, params.certificateId),
      { "api-version": this.apiVersion },
      undefined,
      {},
      options
    );
  }

  private pathValues(scope: ResourceScope, certificateId: string | undefined): Record<string, string> {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    if (!scope.resourceGroupName) {
      throw new Error("resourceGroupName is required");
    }
    if (!scope.serviceName) {
      throw new Error("serviceName is required");
    }
    const values: Record<string, string> = {
      subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
    if (certificateId !== undefined) {
      if (!certificateId) {
        throw new Error("certificateId is required");
      }
      values["certificateId"] = certificateId;
    }
    return values;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.requestRaw(
      method,
      pathTemplate,
      pathValues,
      query,
      body,
      extraHeaders,
      options
    );
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async requestRaw(
    method: string,
    pathTemplate: string,
    pathValues: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<Response> {
    const path = fillPath(pathTemplate, pathValues);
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${this.accessToken}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
