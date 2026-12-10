/**
 * Zero-dependency TypeScript SDK for the Azure App Service Certificates API
 * (`apisguru-apis-azure.com-web-certificates-2019-08-01-swagger`).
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

/** App Service Environment reference. */
export interface HostingEnvironmentProfile {
  id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Certificate resource specific properties. */
export interface CertificateProperties {
  canonicalName?: string;
  readonly cerBlob?: string;
  readonly expirationDate?: string;
  readonly friendlyName?: string;
  hostNames?: string[];
  hostingEnvironmentProfile?: HostingEnvironmentProfile;
  readonly issueDate?: string;
  readonly issuer?: string;
  keyVaultId?: string;
  keyVaultSecretName?: string;
  readonly keyVaultSecretStatus?: KeyVaultSecretStatus;
  password?: string;
  pfxBlob?: string;
  readonly publicKeyHash?: string;
  readonly selfLink?: string;
  serverFarmId?: string;
  readonly siteName?: string;
  readonly subjectName?: string;
  readonly thumbprint?: string;
  readonly valid?: boolean;
}

/** SSL certificate for an app (tracked Azure Resource Manager resource). */
export interface Certificate {
  readonly id?: string;
  kind?: string;
  location: string;
  readonly name?: string;
  tags?: Record<string, string>;
  readonly type?: string;
  properties?: CertificateProperties;
}

/** ARM proxy-only certificate resource used by the PATCH operation. */
export interface CertificatePatchResource {
  readonly id?: string;
  kind?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: CertificateProperties;
}

/** Paged collection of certificates. */
export interface CertificateCollection {
  readonly nextLink?: string;
  value: Certificate[];
}

/** Standard App Service error payload. */
export interface AppServiceErrorResponse {
  error?: {
    readonly code?: string;
    readonly details?: { readonly code?: string; readonly message?: string; readonly target?: string }[];
    readonly innererror?: string;
    readonly message?: string;
    readonly target?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  bearerToken?: string;
  /** Default `api-version` query value (default `2019-08-01`). */
  apiVersion?: string;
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

/** Path parameters shared by the resource-group scoped operations. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Path parameters shared by the single-certificate operations. */
export interface CertificateNameParams extends ResourceGroupParams {
  name: string;
}

/** Parameters for `Certificates_List`. */
export interface ListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters for `Certificates_Update` (PATCH). */
export interface UpdateCertificateParams extends CertificateNameParams {
  body: CertificatePatchResource;
}

/** Parameters for `Certificates_CreateOrUpdate` (PUT). */
export interface CreateOrUpdateCertificateParams extends CertificateNameParams {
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
const DEFAULT_API_VERSION = "2019-08-01";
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

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestInitOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

/**
 * Typed client for the Azure App Service Certificates API.
 *
 * @example
 * const client = new OrchidClient({ bearerToken: process.env.AZURE_TOKEN });
 * const collection = await client.listCertificates({ subscriptionId: "00000000-0000-0000-0000-000000000000" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly bearerToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.bearerToken = options.bearerToken;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates` — all certificates for a subscription. */
  async listCertificates(params: ListParams, options: RequestOptions = {}): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates",
      {
        pathParams: { subscriptionId: params.subscriptionId },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates` — all certificates in a resource group. */
  async listCertificatesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** `DELETE /.../certificates/{name}` — delete a certificate. */
  async deleteCertificate(params: CertificateNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          name: params.name,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** `GET /.../certificates/{name}` — get a certificate. */
  async getCertificate(params: CertificateNameParams, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          name: params.name,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
      },
      options
    );
  }

  /** `PATCH /.../certificates/{name}` — create or update a certificate. */
  async updateCertificate(params: UpdateCertificateParams, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          name: params.name,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body: params.body,
      },
      options
    );
  }

  /** `PUT /.../certificates/{name}` — create or update a certificate. */
  async createOrUpdateCertificate(
    params: CreateOrUpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}",
      {
        pathParams: {
          subscriptionId: params.subscriptionId,
          resourceGroupName: params.resourceGroupName,
          name: params.name,
        },
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        body: params.body,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    init: RequestInitOptions,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, init.pathParams ?? {});
    const url = this.buildUrl(path, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
        if (this.bearerToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
