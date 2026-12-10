/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-20`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates",
    operationId: "Certificate_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}/refreshSecret",
    operationId: "Certificate_RefreshSecret",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Convenience alias for path/query values of an OpenAPI path template. */
export type PathParams = Record<string, QueryValue>;

/** Key Vault contract describing where a certificate secret lives. */
export interface KeyVaultContractProperties {
  readonly secretIdentifier?: string;
  readonly identityClientId?: string;
  readonly lastStatus?: {
    readonly code?: string;
    readonly message?: string;
    readonly timeStampUtc?: string;
  };
}

/** Certificate entity returned by the API. */
export interface CertificateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly subject?: string;
    readonly thumbprint?: string;
    readonly expirationDate?: string;
    readonly keyVault?: KeyVaultContractProperties;
  };
}

/** Paged certificate collection (`GET .../certificates`). */
export interface CertificateCollection {
  readonly value?: readonly CertificateContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Body accepted by `Certificate_CreateOrUpdate`. */
export interface CertificateCreateOrUpdateParameters {
  readonly properties: {
    readonly data?: string;
    readonly password?: string;
    readonly keyVault?: KeyVaultContractProperties;
  };
}

/** Azure error envelope returned on failures. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: readonly ErrorResponse[];
  };
}

/** Parameters for `GET .../certificates`. */
export interface ListCertificatesParams {
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly subscriptionId: string;
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly isKeyVaultRefreshFailed?: boolean;
  readonly apiVersion?: string;
}

/** Parameters for the single-certificate operations. */
export interface CertificateParams {
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly certificateId: string;
  readonly subscriptionId: string;
  readonly apiVersion?: string;
}

/** Parameters for `PUT .../certificates/{certificateId}`. */
export interface CreateOrUpdateCertificateParams extends CertificateParams {
  readonly body: CertificateCreateOrUpdateParameters;
  readonly ifMatch?: string;
}

/** Parameters for `DELETE .../certificates/{certificateId}`. */
export interface DeleteCertificateParams extends CertificateParams {
  readonly ifMatch: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization`. */
  accessToken?: string;
  /** OAuth scope requested by `authorizeUrl` (default user_impersonation). */
  scope?: string;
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

/** Raw response of a `HEAD` request (entity tag of the resource). */
export interface EntityTagResult {
  readonly etag: string | null;
  readonly status: number;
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
const DEFAULT_SCOPE = "user_impersonation";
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

function pathValue(params: object, name: string): unknown {
  return (params as Record<string, unknown>)[name];
}

function fillPath(template: string, params: object): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathValue(params, name);
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function toQuery(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    out[key] = value;
  }
  return out;
}

/**
 * Typed client for the Azure API Management resource manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const certificates = await client.certificateListByService({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly scope: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.scope = options.scope ?? DEFAULT_SCOPE;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(template: string, pathParams: object = {}, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(template, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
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

  /** OAuth2 implicit-flow authorization URL for the configured scope. */
  authorizeUrl(clientId: string, redirectUri: string): string {
    const url = new URL("https://login.microsoftonline.com/common/oauth2/authorize");
    url.searchParams.set("response_type", "token");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", this.scope);
    return url.toString();
  }

  /** `GET .../certificates` — list every certificate of the service instance. */
  async certificateListByService(
    params: ListCertificatesParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      SDK_ENDPOINTS[0]!.path,
      params,
      toQuery({
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
        "api-version": params.apiVersion ?? DEFAULT_API_VERSION,
      }),
      undefined,
      options
    );
  }

  /** `HEAD .../certificates/{certificateId}` — entity tag of a certificate. */
  async certificateGetEntityTag(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.requestHead(
      SDK_ENDPOINTS[1]!.path,
      params,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      options
    );
  }

  /** `GET .../certificates/{certificateId}` — certificate details. */
  async certificateGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>(
      "GET",
      SDK_ENDPOINTS[2]!.path,
      params,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  /** `PUT .../certificates/{certificateId}` — create or update a certificate. */
  async certificateCreateOrUpdate(
    params: CreateOrUpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>(
      "PUT",
      SDK_ENDPOINTS[3]!.path,
      params,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      params.body,
      options,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `DELETE .../certificates/{certificateId}` — delete a certificate. */
  async certificateDelete(params: DeleteCertificateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      SDK_ENDPOINTS[4]!.path,
      params,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options,
      { "If-Match": params.ifMatch }
    );
  }

  /** `POST .../certificates/{certificateId}/refreshSecret` — refresh from Key Vault. */
  async certificateRefreshSecret(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>(
      "POST",
      SDK_ENDPOINTS[5]!.path,
      params,
      { "api-version": params.apiVersion ?? DEFAULT_API_VERSION },
      undefined,
      options
    );
  }

  private async requestHead(
    template: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<EntityTagResult> {
    const url = this.buildUrl(template, pathParams, query);
    const response = await this.send("HEAD", url, undefined, options, {});
    return { etag: response.headers.get("ETag"), status: response.status };
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
    const response = await this.send(method, url, body, options, extraHeaders);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (response.status === 204 || text.length === 0) {
      return undefined as T;
    }
    return parsed as T;
  }

  private async send(
    method: string,
    url: URL,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string>
  ): Promise<Response> {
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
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

        if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          if (!response.ok) {
            const text = await response.text();
            throw new ApiError(
              `HTTP ${response.status} for ${method} ${url.pathname}`,
              response.status,
              parseBody(text, false)
            );
          }
          return response;
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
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
