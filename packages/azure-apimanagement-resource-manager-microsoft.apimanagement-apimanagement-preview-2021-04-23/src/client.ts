/**
 * Zero-dependency TypeScript SDK for the Azure API Management `Certificate`
 * resource (API version `2021-04-01-preview`).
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
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${SERVICE_PATH}/{certificateId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "Certificate_ListByService" },
  { method: "HEAD", path: CERTIFICATE_PATH, operationId: "Certificate_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_PATH, operationId: "Certificate_Get" },
  { method: "PUT", path: CERTIFICATE_PATH, operationId: "Certificate_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_PATH, operationId: "Certificate_Delete" },
  { method: "POST", path: `${CERTIFICATE_PATH}/refreshSecret`, operationId: "Certificate_RefreshSecret" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Key Vault reference of a certificate stored in Azure Key Vault. */
export interface KeyVaultContractProperties {
  readonly secretIdentifier?: string;
  readonly identityClientId?: string;
  readonly lastStatus?: {
    readonly code?: string;
    readonly message?: string;
    readonly timeStampUtc?: string;
  };
}

/** Properties of a certificate entity. */
export interface CertificateContractProperties {
  readonly subject?: string;
  readonly thumbprint?: string;
  readonly expirationDate?: string;
  readonly keyVault?: KeyVaultContractProperties;
}

/** A certificate entity as returned by the API Management service. */
export interface CertificateContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CertificateContractProperties;
}

/** Paged collection of certificates. */
export interface CertificateCollection {
  readonly value?: readonly CertificateContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Request body accepted by `PUT .../certificates/{certificateId}`. */
export interface CertificateCreateOrUpdateParameters {
  readonly properties: {
    readonly data: string;
    readonly password?: string;
    readonly keyVault?: KeyVaultContractProperties;
  };
}

/** Error envelope returned by the service on failure. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Resource-group scoped addressing shared by every operation. */
export interface ServiceScope {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Query parameters accepted by `GET .../certificates`. */
export interface CertificateListQuery {
  readonly $filter?: string;
  readonly $top?: number;
  readonly $skip?: number;
  readonly isKeyVaultRefreshFailed?: boolean;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Default subscription id used when a scope omits it. */
  subscriptionId?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

interface RawResponse {
  readonly body: unknown;
  readonly etag: string | null;
  readonly status: number;
}

interface RequestInit_ {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Azure API Management certificate API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listCertificates({
 *   subscriptionId: "0000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(path.startsWith("/") ? path : `/${path}`, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../certificates` — lists every certificate of the service instance. */
  async listCertificates(
    scope: ServiceScope,
    query: CertificateListQuery = {},
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    const result = await this.request("GET", SERVICE_PATH, {
      pathParams: this.scopePath(scope),
      query: {
        $filter: query.$filter,
        $top: query.$top,
        $skip: query.$skip,
        isKeyVaultRefreshFailed: query.isKeyVaultRefreshFailed,
      },
      signal: options.signal,
    });
    return (result.body ?? {}) as CertificateCollection;
  }

  /** `HEAD .../certificates/{certificateId}` — returns the current ETag. */
  async getCertificateEntityTag(
    scope: ServiceScope,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<string> {
    const result = await this.request("HEAD", CERTIFICATE_PATH, {
      pathParams: this.certificatePath(scope, certificateId),
      signal: options.signal,
    });
    return result.etag ?? "";
  }

  /** `GET .../certificates/{certificateId}` — returns one certificate entity. */
  async getCertificate(
    scope: ServiceScope,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    const result = await this.request("GET", CERTIFICATE_PATH, {
      pathParams: this.certificatePath(scope, certificateId),
      signal: options.signal,
    });
    return (result.body ?? {}) as CertificateContract;
  }

  /** `PUT .../certificates/{certificateId}` — creates or updates a certificate. */
  async createOrUpdateCertificate(
    scope: ServiceScope,
    certificateId: string,
    parameters: CertificateCreateOrUpdateParameters,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (ifMatch !== undefined && ifMatch.length > 0) {
      headers["If-Match"] = ifMatch;
    }
    const result = await this.request("PUT", CERTIFICATE_PATH, {
      pathParams: this.certificatePath(scope, certificateId),
      body: parameters,
      headers,
      signal: options.signal,
    });
    return (result.body ?? {}) as CertificateContract;
  }

  /** `DELETE .../certificates/{certificateId}` — deletes a certificate. */
  async deleteCertificate(
    scope: ServiceScope,
    certificateId: string,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request("DELETE", CERTIFICATE_PATH, {
      pathParams: this.certificatePath(scope, certificateId),
      headers: { "If-Match": ifMatch },
      signal: options.signal,
    });
  }

  /** `POST .../certificates/{certificateId}/refreshSecret` — refreshes from Key Vault. */
  async refreshCertificateSecret(
    scope: ServiceScope,
    certificateId: string,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    const result = await this.request("POST", `${CERTIFICATE_PATH}/refreshSecret`, {
      pathParams: this.certificatePath(scope, certificateId),
      signal: options.signal,
    });
    return (result.body ?? {}) as CertificateContract;
  }

  private scopePath(scope: ServiceScope): Record<string, string> {
    return {
      subscriptionId: this.resolveSubscription(scope),
      resourceGroupName: scope.resourceGroupName,
      serviceName: scope.serviceName,
    };
  }

  private certificatePath(scope: ServiceScope, certificateId: string): Record<string, string> {
    return { ...this.scopePath(scope), certificateId };
  }

  private resolveSubscription(scope: ServiceScope): string {
    const subscriptionId = scope.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return subscriptionId;
  }

  private async request(method: string, path: string, init: RequestInit_): Promise<RawResponse> {
    const url = this.buildUrl(path, init.pathParams ?? {}, init.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          requestInit.body = JSON.stringify(init.body);
        }
        const response = await this.fetchFn(url, requestInit);
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { body: parsed, etag: response.headers.get("ETag"), status: response.status };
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
