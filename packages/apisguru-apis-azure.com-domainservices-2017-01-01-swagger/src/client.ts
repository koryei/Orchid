/**
 * Zero-dependency TypeScript SDK for the Azure AD Domain Services resource
 * provider (`apisguru-apis-azure.com-domainservices-2017-01-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.AAD/operations", operationId: "DomainServiceOperations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices",
    operationId: "DomainServices_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices",
    operationId: "DomainServices_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
    operationId: "DomainServices_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
    operationId: "DomainServices_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
    operationId: "DomainServices_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
    operationId: "DomainServices_CreateOrUpdate",
  },
];

/** Default API version for every request. */
export const API_VERSION = "2017-01-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Enabled/disabled flag used by several Domain Services settings. */
export type EnabledDisabled = "Enabled" | "Disabled";

/** Domain security settings. */
export interface DomainSecuritySettings {
  readonly ntlmV1?: EnabledDisabled;
  readonly syncNtlmPasswords?: EnabledDisabled;
  readonly tlsV1?: EnabledDisabled;
}

/** Secure LDAP settings. */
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

/** Notification settings. */
export interface NotificationSettings {
  readonly additionalRecipients?: readonly string[];
  readonly notifyDcAdmins?: EnabledDisabled;
  readonly notifyGlobalAdmins?: EnabledDisabled;
}

/** Health alert raised for a managed domain. */
export interface HealthAlert {
  readonly id?: string;
  readonly issue?: string;
  readonly lastDetected?: string;
  readonly name?: string;
  readonly raised?: string;
  readonly resolutionUri?: string;
  readonly severity?: string;
}

/** Health monitor of a managed domain. */
export interface HealthMonitor {
  readonly details?: string;
  readonly id?: string;
  readonly name?: string;
}

/** Properties of a Domain Service resource. */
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

/** A Domain Service resource. */
export interface DomainService {
  readonly etag?: string;
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly properties?: DomainServiceProperties;
}

/** Paged list of Domain Service resources. */
export interface DomainServiceListResult {
  readonly nextLink?: string;
  readonly value?: readonly DomainService[];
}

/** Display information of a supported operation. */
export interface OperationDisplayInfo {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One supported operation. */
export interface OperationEntity {
  readonly display?: OperationDisplayInfo;
  readonly name?: string;
  readonly origin?: string;
}

/** Paged list of supported operations. */
export interface OperationEntityListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationEntity[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value (defaults to `2017-01-01`). */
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

/** Path parameters shared by the subscription-scoped operations. */
export interface SubscriptionParams {
  readonly subscriptionId: string;
}

/** Path parameters shared by the resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  readonly resourceGroupName: string;
}

/** Path parameters shared by the single-resource operations. */
export interface DomainServiceParams extends ResourceGroupParams {
  readonly domainServiceName: string;
}

/** Parameters for {@link OrchidClient.getDomainService}. */
export interface GetDomainServiceParams extends DomainServiceParams {
  readonly apiVersion?: string;
}

/** Parameters for {@link OrchidClient.deleteDomainService}. */
export interface DeleteDomainServiceParams extends DomainServiceParams {
  readonly apiVersion?: string;
}

/** Parameters for {@link OrchidClient.updateDomainService}. */
export interface UpdateDomainServiceParams extends DomainServiceParams {
  readonly body: DomainService;
  readonly apiVersion?: string;
}

/** Parameters for {@link OrchidClient.createOrUpdateDomainService}. */
export interface CreateOrUpdateDomainServiceParams extends DomainServiceParams {
  readonly body: DomainService;
  readonly apiVersion?: string;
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

function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure AD Domain Services resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const services = await client.listDomainServices({ subscriptionId: sub });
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
    this.apiVersion = options.apiVersion ?? API_VERSION;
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

  /** `GET /providers/Microsoft.AAD/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>("GET", "/providers/Microsoft.AAD/operations", {
      query: { "api-version": this.apiVersion },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices`. */
  async listDomainServices(
    params: SubscriptionParams & { readonly apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<DomainServiceListResult> {
    const path = `/subscriptions/${encodeSegment("subscriptionId", params.subscriptionId)}/providers/Microsoft.AAD/domainServices`;
    return this.request<DomainServiceListResult>("GET", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices`. */
  async listDomainServicesByResourceGroup(
    params: ResourceGroupParams & { readonly apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<DomainServiceListResult> {
    const path = `/subscriptions/${encodeSegment("subscriptionId", params.subscriptionId)}/resourceGroups/${encodeSegment("resourceGroupName", params.resourceGroupName)}/providers/Microsoft.AAD/domainServices`;
    return this.request<DomainServiceListResult>("GET", path, {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `GET .../domainServices/{domainServiceName}` — read one Domain Service. */
  async getDomainService(
    params: GetDomainServiceParams,
    options: RequestOptions = {}
  ): Promise<DomainService> {
    return this.request<DomainService>("GET", this.domainServicePath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `DELETE .../domainServices/{domainServiceName}` — delete a Domain Service. */
  async deleteDomainService(
    params: DeleteDomainServiceParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", this.domainServicePath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      options,
    });
  }

  /** `PATCH .../domainServices/{domainServiceName}` — update a Domain Service. */
  async updateDomainService(
    params: UpdateDomainServiceParams,
    options: RequestOptions = {}
  ): Promise<DomainService> {
    return this.request<DomainService>("PATCH", this.domainServicePath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  /** `PUT .../domainServices/{domainServiceName}` — create or update a Domain Service. */
  async createOrUpdateDomainService(
    params: CreateOrUpdateDomainServiceParams,
    options: RequestOptions = {}
  ): Promise<DomainService> {
    return this.request<DomainService>("PUT", this.domainServicePath(params), {
      query: { "api-version": params.apiVersion ?? this.apiVersion },
      body: params.body,
      options,
    });
  }

  private domainServicePath(params: DomainServiceParams): string {
    return `/subscriptions/${encodeSegment("subscriptionId", params.subscriptionId)}/resourceGroups/${encodeSegment("resourceGroupName", params.resourceGroupName)}/providers/Microsoft.AAD/domainServices/${encodeSegment("domainServiceName", params.domainServiceName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    request: {
      query: Record<string, QueryValue>;
      body?: unknown;
      options: RequestOptions;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, request.query);
    const options = request.options;
    const hasBody = request.body !== undefined;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(request.body);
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
