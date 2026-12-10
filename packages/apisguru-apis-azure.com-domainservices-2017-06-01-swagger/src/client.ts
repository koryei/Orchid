/**
 * Zero-dependency TypeScript SDK for the Azure AAD Domain Services Resource
 * Provider (`apisguru-apis-azure.com-domainservices-2017-06-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.AAD/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices";
const DOMAIN_SERVICE_PATH = `${RESOURCE_GROUP_PATH}/{domainServiceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "DomainServiceOperations_List" },
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "DomainServices_List" },
  { method: "GET", path: RESOURCE_GROUP_PATH, operationId: "DomainServices_ListByResourceGroup" },
  { method: "DELETE", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_Delete" },
  { method: "GET", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_Get" },
  { method: "PATCH", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_Update" },
  { method: "PUT", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** "Enabled"/"Disabled" toggle used by several domain service settings. */
export type EnabledDisabled = "Enabled" | "Disabled";

/** Domain Security Settings. */
export interface DomainSecuritySettings {
  readonly ntlmV1?: EnabledDisabled;
  readonly syncNtlmPasswords?: EnabledDisabled;
  readonly tlsV1?: EnabledDisabled;
}

/** Health Alert Description. */
export interface HealthAlert {
  readonly id?: string;
  readonly issue?: string;
  readonly lastDetected?: string;
  readonly name?: string;
  readonly raised?: string;
  readonly resolutionUri?: string;
  readonly severity?: string;
}

/** Health Monitor Description. */
export interface HealthMonitor {
  readonly details?: string;
  readonly id?: string;
  readonly name?: string;
}

/** Secure LDAP Settings. */
export interface LdapsSettings {
  readonly certificateNotAfter?: string;
  readonly certificateThumbprint?: string;
  readonly externalAccess?: EnabledDisabled;
  readonly externalAccessIpAddress?: string;
  readonly ldaps?: EnabledDisabled;
  readonly pfxCertificate?: string;
  readonly pfxCertificatePassword?: string;
  readonly publicCertificate?: string;
}

/** Settings for notification. */
export interface NotificationSettings {
  readonly additionalRecipients?: readonly string[];
  readonly notifyDcAdmins?: EnabledDisabled;
  readonly notifyGlobalAdmins?: EnabledDisabled;
}

/** Properties of the Domain Service. */
export interface DomainServiceProperties {
  readonly domainControllerIpAddress?: readonly string[];
  readonly domainName?: string;
  readonly domainSecuritySettings?: DomainSecuritySettings;
  readonly filteredSync?: EnabledDisabled;
  readonly healthAlerts?: readonly HealthAlert[];
  readonly healthLastEvaluated?: string;
  readonly healthMonitors?: readonly HealthMonitor[];
  readonly ldapsSettings?: LdapsSettings;
  readonly notificationSettings?: NotificationSettings;
  readonly provisioningState?: string;
  readonly serviceStatus?: string;
  readonly subnetId?: string;
  readonly tenantId?: string;
  readonly vnetSiteId?: string;
}

/** The Resource model definition. */
export interface Resource {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Domain service. */
export interface DomainService extends Resource {
  readonly properties?: DomainServiceProperties;
}

/** The response from the List Domain Services operation. */
export interface DomainServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly DomainService[];
}

/** The operation supported by Domain Services. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The operation supported by Domain Services. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

/** The list of domain service operation response. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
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
  signal?: AbortSignal;
}

/** Options accepted by `DomainServiceOperations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `DomainServices_List`. */
export interface DomainServicesListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `DomainServices_ListByResourceGroup`. */
export interface DomainServicesListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-domain-service operations. */
export interface DomainServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  domainServiceName: string;
  apiVersion?: string;
}

/** Options accepted by `DomainServices_CreateOrUpdate` and `DomainServices_Update`. */
export interface DomainServiceWriteParams extends DomainServiceParams {
  body: DomainService;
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
const DEFAULT_API_VERSION = "2017-06-01";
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
 * Typed client for the Azure AAD Domain Services Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.domainServicesList({ subscriptionId: "sub" });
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

  /** `GET /providers/Microsoft.AAD/operations` — list all available Domain Services operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>(
      "GET",
      OPERATIONS_PATH,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices` — list domain services in a subscription. */
  async domainServicesList(
    params: DomainServicesListParams,
    options: RequestOptions = {}
  ): Promise<DomainServiceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.AAD/domainServices`;
    return this.request<DomainServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices` — list domain services in a resource group. */
  async domainServicesListByResourceGroup(
    params: DomainServicesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DomainServiceListResult> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.AAD/domainServices";
    return this.request<DomainServiceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../domainServices/{domainServiceName}` — retrieve a domain service. */
  async domainServicesGet(
    params: DomainServiceParams,
    options: RequestOptions = {}
  ): Promise<DomainService> {
    return this.request<DomainService>(
      "GET",
      this.domainServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../domainServices/{domainServiceName}` — create or update a domain service. */
  async domainServicesCreateOrUpdate(
    params: DomainServiceWriteParams,
    options: RequestOptions = {}
  ): Promise<DomainService> {
    return this.request<DomainService>(
      "PUT",
      this.domainServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../domainServices/{domainServiceName}` — update a domain service. */
  async domainServicesUpdate(
    params: DomainServiceWriteParams,
    options: RequestOptions = {}
  ): Promise<DomainService> {
    return this.request<DomainService>(
      "PATCH",
      this.domainServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../domainServices/{domainServiceName}` — delete a domain service. */
  async domainServicesDelete(
    params: DomainServiceParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.domainServicePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private domainServicePath(params: DomainServiceParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.AAD/domainServices/${encodeSegment(params.domainServiceName, "domainServiceName")}`
    );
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
