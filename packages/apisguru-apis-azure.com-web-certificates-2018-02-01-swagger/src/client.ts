/**
 * Zero-dependency TypeScript SDK for the Azure Web Certificates resource
 * provider (`apisguru-apis-azure.com-web-certificates-2018-02-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates",
    operationId: "Certificates_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates",
    operationId: "Certificates_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
    operationId: "Certificates_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
    operationId: "Certificates_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
    operationId: "Certificates_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
    operationId: "Certificates_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of the Key Vault secret backing a certificate. */
export type KeyVaultSecretStatus =
  | "Initialized"
  | "WaitingOnCertificateOrder"
  | "Succeeded"
  | "CertificateOrderFailed"
  | "OperationNotPermittedOnKeyVault"
  | "AzureServiceUnauthorizedToAccessKeyVault"
  | "KeyVaultDoesNotExist"
  | "KeyVaultSecretDoesNotExist"
  | "UnknownError"
  | "ExternalPrivateKey"
  | "Unknown";

/** Specification for an App Service Environment. */
export interface HostingEnvironmentProfile {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Certificate resource specific properties. */
export interface CertificateProperties {
  readonly cerBlob?: string;
  readonly expirationDate?: string;
  readonly friendlyName?: string;
  readonly hostNames?: readonly string[];
  readonly hostingEnvironmentProfile?: HostingEnvironmentProfile;
  readonly issueDate?: string;
  readonly issuer?: string;
  readonly keyVaultId?: string;
  readonly keyVaultSecretName?: string;
  readonly keyVaultSecretStatus?: KeyVaultSecretStatus;
  readonly password?: string;
  readonly pfxBlob?: string;
  readonly publicKeyHash?: string;
  readonly selfLink?: string;
  readonly serverFarmId?: string;
  readonly siteName?: string;
  readonly subjectName?: string;
  readonly thumbprint?: string;
  readonly valid?: boolean;
}

/** SSL certificate for an app (Azure resource). */
export interface Certificate {
  readonly id?: string;
  readonly kind?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly properties?: CertificateProperties;
}

/** ARM patch resource for a certificate. */
export interface CertificatePatchResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CertificateProperties;
}

/** Collection of certificates. */
export interface CertificateCollection {
  readonly nextLink?: string;
  readonly value: readonly Certificate[];
}

/** Detailed error information. */
export interface ErrorEntity {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error model returned by App Service. */
export interface ErrorModel {
  readonly code?: string;
  readonly details?: readonly ErrorEntity[];
  readonly innererror?: string;
  readonly message?: string;
  readonly target?: string;
}

/** App Service error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorModel;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  signal?: AbortSignal;
}

/** Options accepted by subscription-wide listing. */
export interface ListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by resource-group scoped listing. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-certificate operations. */
export interface CertificateParams {
  subscriptionId: string;
  resourceGroupName: string;
  name: string;
  apiVersion?: string;
}

/** Options accepted by `Certificates_Update`. */
export interface UpdateCertificateParams extends CertificateParams {
  body: CertificatePatchResource;
}

/** Options accepted by `Certificates_CreateOrUpdate`. */
export interface CreateOrUpdateCertificateParams extends CertificateParams {
  body: Certificate;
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
const DEFAULT_API_VERSION = "2018-02-01";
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

/**
 * Typed client for the Azure Web Certificates resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const certificates = await client.certificatesList({ subscriptionId });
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

  /** Build a same-origin URL for a known endpoint path. */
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

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates`
   * — get all certificates for a subscription.
   */
  async certificatesList(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Web/certificates";
    return this.request<CertificateCollection>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates`
   * — get all certificates in a resource group.
   */
  async certificatesListByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      `${this.groupPath(params.subscriptionId, params.resourceGroupName)}/providers/Microsoft.Web/certificates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../certificates/{name}` — get a certificate. */
  async certificatesGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "GET",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../certificates/{name}` — create or update a certificate. */
  async certificatesCreateOrUpdate(
    params: CreateOrUpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PUT",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../certificates/{name}` — create or update a certificate. */
  async certificatesUpdate(
    params: UpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PATCH",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../certificates/{name}` — delete a certificate. */
  async certificatesDelete(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private groupPath(subscriptionId: string, resourceGroupName: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}`
    );
  }

  private certificatePath(params: CertificateParams): string {
    return `${this.groupPath(params.subscriptionId, params.resourceGroupName)}` +
      `/providers/Microsoft.Web/certificates/${encodeSegment(params.name, "name")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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
