/**
 * Zero-dependency TypeScript SDK for the Azure Web Certificates API
 * (`apisguru-apis-azure.com-web-certificates-2016-03-01-swagger`).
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

/** Environment profile of an App Service Environment. */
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
  readonly geoRegion?: string;
  readonly hostNames?: readonly string[];
  readonly hostingEnvironmentProfile?: HostingEnvironmentProfile;
  readonly issueDate?: string;
  readonly issuer?: string;
  readonly keyVaultId?: string;
  readonly keyVaultSecretName?: string;
  readonly keyVaultSecretStatus?: string;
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

/** SSL certificate for an app (tracked Azure resource). */
export interface Certificate {
  readonly id?: string;
  readonly kind?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: CertificateProperties;
}

/** ARM proxy-only certificate patch resource. */
export interface CertificatePatchResource {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: CertificateProperties;
}

/** Paged collection of certificates. */
export interface CertificateCollection {
  readonly nextLink?: string;
  readonly value: readonly Certificate[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2016-03-01`). */
  apiVersion?: string;
  /** Bearer token or full `Authorization` header value. */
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

/** Parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Parameters shared by every resource-group-scoped operation. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters identifying a single named certificate. */
export interface CertificateNameParams extends ResourceGroupParams {
  name: string;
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
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, label: string): string {
  if (value.length === 0 || /[/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid ${label} path segment`);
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
 * Typed client for the Azure Web Certificates API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listCertificates({ subscriptionId: "..." });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates` */
  async listCertificates(params: SubscriptionParams, options: RequestOptions = {}): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Web/certificates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates` */
  async listCertificatesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>(
      "GET",
      `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
        params.resourceGroupName,
        "resourceGroupName"
      )}/providers/Microsoft.Web/certificates`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../certificates/{name}` */
  async getCertificate(params: CertificateNameParams, options: RequestOptions = {}): Promise<Certificate> {
    return this.request<Certificate>(
      "GET",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../certificates/{name}` */
  async deleteCertificate(params: CertificateNameParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../certificates/{name}` */
  async updateCertificate(
    params: CertificateNameParams,
    body: CertificatePatchResource,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PATCH",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PUT .../certificates/{name}` */
  async createOrUpdateCertificate(
    params: CertificateNameParams,
    body: Certificate,
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.request<Certificate>(
      "PUT",
      this.certificatePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private certificatePath(params: CertificateNameParams): string {
    return `/subscriptions/${segment(params.subscriptionId, "subscriptionId")}/resourceGroups/${segment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Web/certificates/${segment(params.name, "name")}`;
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
