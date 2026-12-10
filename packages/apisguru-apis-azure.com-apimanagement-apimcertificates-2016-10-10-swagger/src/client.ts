/**
 * Zero-dependency TypeScript SDK for the Azure API Management certificates
 * service (`apisguru-apis-azure.com-apimanagement-apimcertificates-2016-10-10-swagger`).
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

const CERTIFICATES_BASE = `${SERVICE_BASE}/certificates`;

const CERTIFICATE_BASE = `${CERTIFICATES_BASE}/{certificateId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: CERTIFICATES_BASE,
    operationId: "Certificates_ListByService",
  },
  {
    method: "DELETE",
    path: CERTIFICATE_BASE,
    operationId: "Certificates_Delete",
  },
  {
    method: "GET",
    path: CERTIFICATE_BASE,
    operationId: "Certificates_Get",
  },
  {
    method: "PUT",
    path: CERTIFICATE_BASE,
    operationId: "Certificates_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Certificate details returned by the service. */
export interface CertificateContract {
  /** Certificate identifier path: /certificates/{certificateId} */
  readonly id?: string;
  /** Subject attribute of the certificate. */
  readonly subject: string;
  /** Thumbprint of the certificate. */
  readonly thumbprint: string;
  /** Expiration date of the certificate (ISO 8601). */
  readonly expirationDate: string;
}

/** Paged certificates list representation. */
export interface CertificateCollection {
  /** Total record count number across all pages. */
  readonly count?: number;
  /** Next page link if any. */
  readonly nextLink?: string;
  /** Page values. */
  readonly value?: readonly CertificateContract[];
}

/** Parameters supplied to the create or update certificate operation. */
export interface CertificateCreateOrUpdateParameters {
  /** Base 64 encoded certificate using the application/x-pkcs12 representation. */
  readonly data: string;
  /** Password for the certificate. */
  readonly password: string;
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
}

/** Parameters shared by every service-scoped route. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters for routes addressing a single certificate. */
export interface CertificateParams extends ServiceParams {
  certificateId: string;
}

/** Parameters for the certificates listing. */
export interface CertificateListParams extends ServiceParams {
  /** OData filter, e.g. `subject eq 'CN=orchid'`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Parameters for {@link OrchidClient.certificatesDelete}. */
export interface CertificateDeleteParams extends CertificateParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  ifMatch: string;
}

/** Parameters for {@link OrchidClient.certificatesCreateOrUpdate}. */
export interface CertificateCreateOrUpdateParams extends CertificateParams {
  /** Entity state (Etag) version; `*` applies the operation unconditionally. */
  ifMatch?: string;
  /** Create parameters. */
  body: CertificateCreateOrUpdateParameters;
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
const DEFAULT_API_VERSION = "2016-10-10";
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

/**
 * Typed client for the Azure API Management certificates service.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const certificates = await client.certificatesListByService({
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

  /** `GET .../service/{serviceName}/certificates` — lists all certificates of the service. */
  async certificatesListByService(
    params: CertificateListParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      CERTIFICATES_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      options
    );
  }

  /** `DELETE .../certificates/{certificateId}` — deletes a specific certificate. */
  async certificatesDelete(
    params: CertificateDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      CERTIFICATE_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        certificateId: params.certificateId,
      },
      {},
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `GET .../certificates/{certificateId}` — gets the details of one certificate. */
  async certificatesGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>(
      "GET",
      CERTIFICATE_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        certificateId: params.certificateId,
      },
      {},
      options
    );
  }

  /** `PUT .../certificates/{certificateId}` — creates or updates a certificate. */
  async certificatesCreateOrUpdate(
    params: CertificateCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const extraHeaders: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    return this.request<void>(
      "PUT",
      CERTIFICATE_BASE,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        certificateId: params.certificateId,
      },
      {},
      options,
      extraHeaders,
      params.body
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {},
    body?: unknown
  ): Promise<T> {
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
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
          signal: controller.signal,
          body: payload,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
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
