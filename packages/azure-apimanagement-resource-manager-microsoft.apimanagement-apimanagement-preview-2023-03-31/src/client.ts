/**
 * Zero-dependency TypeScript SDK for the Azure API Management Certificate
 * resource provider (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-31`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;
const CERTIFICATE_REFRESH_SECRET_PATH = `${CERTIFICATE_PATH}/refreshSecret`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CERTIFICATES_PATH, operationId: "Certificate_ListByService" },
  { method: "HEAD", path: CERTIFICATE_PATH, operationId: "Certificate_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_PATH, operationId: "Certificate_Get" },
  { method: "PUT", path: CERTIFICATE_PATH, operationId: "Certificate_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_PATH, operationId: "Certificate_Delete" },
  { method: "POST", path: CERTIFICATE_REFRESH_SECRET_PATH, operationId: "Certificate_RefreshSecret" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Resource metadata shared by every Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Properties of the Certificate contract. */
export interface CertificateContractProperties {
  /** Expiration date of the certificate (`yyyy-MM-ddTHH:mm:ssZ`). */
  readonly expirationDate?: string;
  /** Subject attribute of the certificate. */
  readonly subject?: string;
  /** Thumbprint of the certificate. */
  readonly thumbprint?: string;
  /** KeyVault location details of the certificate. */
  readonly keyVault?: KeyVaultContractProperties;
}

/** KeyVault secret reference used to refresh a certificate. */
export interface KeyVaultContractProperties {
  /** KeyVault secret identifier details. */
  readonly secretIdentifier?: string;
  /** Last time the certificate was refreshed from KeyVault. */
  readonly lastStatus?: KeyVaultLastStatus;
}

/** Last refresh status of a KeyVault backed certificate. */
export interface KeyVaultLastStatus {
  readonly code?: string;
  readonly message?: string;
  readonly timeStampUtc?: string;
}

/** Certificate details contract. */
export interface CertificateContract extends Resource {
  readonly properties?: CertificateContractProperties;
}

/** Paged Certificates list representation. */
export interface CertificateCollection {
  readonly nextLink?: string;
  readonly value?: readonly CertificateContract[];
}

/** Properties supplied when creating or updating a certificate. */
export interface CertificateCreateUpdateProperties {
  /** Base 64 encoded certificate using the application/x-pkcs12 representation. */
  data: string;
  /** Password for the certificate. */
  password: string;
  /** KeyVault location details of the certificate. */
  readonly keyVault?: KeyVaultContractProperties;
}

/** Certificate create/update payload. */
export interface CertificateCreateUpdateParameters {
  readonly properties?: CertificateCreateUpdateProperties;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Common path parameters of every operation in this provider. */
export interface ServiceScopeParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group. */
  resourceGroupName: string;
  /** The name of the API Management service. */
  serviceName: string;
}

/** Parameters for the `Certificate_ListByService` operation. */
export interface ListByServiceParams extends ServiceScopeParams {
  /** OData filter over name, subject, thumbprint and expirationDate. */
  filter?: string;
  /** Number of records to return (minimum 1). */
  top?: number;
  /** Number of records to skip (minimum 0). */
  skip?: number;
  /** When true, only certificates whose KeyVault refresh failed are returned. */
  isKeyVaultRefreshFailed?: boolean;
}

/** Parameters for operations addressing one certificate entity. */
export interface CertificateParams extends ServiceScopeParams {
  /** Identifier of the certificate entity, unique in the service instance. */
  certificateId: string;
}

/** Parameters for `Certificate_Delete`. */
export interface DeleteCertificateParams extends CertificateParams {
  /** ETag of the entity; must match the current state or be `*`. */
  ifMatch: string;
}

/** Parameters for `Certificate_CreateOrUpdate`. */
export interface CreateOrUpdateCertificateParams extends CertificateParams {
  /** ETag of the entity; not required when creating, required when updating. */
  ifMatch?: string;
  /** Create or Update parameters. */
  parameters: CertificateCreateUpdateParameters;
}

/** Entity state (ETag) header of a certificate resource. */
export interface EntityTagResult {
  /** Value of the `ETag` response header, when present. */
  readonly etag?: string;
  readonly status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

interface RequestInput {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly headers?: Record<string, string | undefined>;
  readonly body?: unknown;
  readonly options: RequestOptions;
  /** Treat any 2xx as success and return the raw response metadata. */
  readonly raw?: boolean;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";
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
 * Typed client for the Azure API Management Certificate provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.certificateListByService({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET .../certificates` — lists all certificates in the service instance. */
  async certificateListByService(
    params: ListByServiceParams,
    options: RequestOptions = {}
  ): Promise<CertificateCollection> {
    return this.request<CertificateCollection>({
      method: "GET",
      pathTemplate: CERTIFICATES_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        isKeyVaultRefreshFailed: params.isKeyVaultRefreshFailed,
      },
      options,
    });
  }

  /** `GET .../certificates/{certificateId}` — gets the details of one certificate. */
  async certificateGet(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>({
      method: "GET",
      pathTemplate: CERTIFICATE_PATH,
      pathParams: toPathParams(params),
      options,
    });
  }

  /** `HEAD .../certificates/{certificateId}` — gets the entity state (ETag) version. */
  async certificateGetEntityTag(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    return this.request<EntityTagResult>({
      method: "HEAD",
      pathTemplate: CERTIFICATE_PATH,
      pathParams: toPathParams(params),
      options,
      raw: true,
    });
  }

  /** `PUT .../certificates/{certificateId}` — creates or updates a certificate. */
  async certificateCreateOrUpdate(
    params: CreateOrUpdateCertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>({
      method: "PUT",
      pathTemplate: CERTIFICATE_PATH,
      pathParams: toPathParams(params),
      headers: { "If-Match": params.ifMatch },
      body: params.parameters,
      options,
    });
  }

  /** `DELETE .../certificates/{certificateId}` — deletes one certificate. */
  async certificateDelete(params: DeleteCertificateParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>({
      method: "DELETE",
      pathTemplate: CERTIFICATE_PATH,
      pathParams: toPathParams(params),
      headers: { "If-Match": params.ifMatch },
      options,
    });
  }

  /** `POST .../certificates/{certificateId}/refreshSecret` — refreshes the certificate from KeyVault. */
  async certificateRefreshSecret(
    params: CertificateParams,
    options: RequestOptions = {}
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>({
      method: "POST",
      pathTemplate: CERTIFICATE_REFRESH_SECRET_PATH,
      pathParams: toPathParams(params),
      options,
    });
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(input: RequestInput): Promise<T> {
    const { method, pathTemplate, pathParams, query, headers: extraHeaders, body, options, raw } = input;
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
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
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
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();

        if (response.ok) {
          if (raw) {
            const etag = response.headers.get("ETag");
            return (etag === null ? { status: response.status } : { etag, status: response.status }) as T;
          }
          return parseBody(text, true, response.status) as T;
        }

        const parsed = parseBody(text, false, response.status);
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

function toPathParams(params: CertificateParams): Record<string, PathValue> {
  return {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
    certificateId: params.certificateId,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
