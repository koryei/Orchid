/**
 * Zero-dependency TypeScript SDK for the Azure Domain Services Resource Provider
 * (`apisguru-apis-azure.com-domainservices-2020-01-01-swagger`).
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
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_DOMAIN_SERVICES_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.AAD/domainServices`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const DOMAIN_SERVICES_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.AAD/domainServices`;
const DOMAIN_SERVICE_PATH = `${DOMAIN_SERVICES_PATH}/{domainServiceName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "DomainServiceOperations_List" },
  { method: "GET", path: SUBSCRIPTION_DOMAIN_SERVICES_PATH, operationId: "DomainServices_List" },
  { method: "GET", path: DOMAIN_SERVICES_PATH, operationId: "DomainServices_ListByResourceGroup" },
  { method: "DELETE", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_Delete" },
  { method: "GET", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_Get" },
  { method: "PATCH", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_Update" },
  { method: "PUT", path: DOMAIN_SERVICE_PATH, operationId: "DomainServices_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Enabled/Disabled flag used throughout the Domain Services API. */
export type FeatureFlag = "Enabled" | "Disabled";

/** The operation supported by Domain Services. */
export interface OperationDisplayInfo {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** The operation supported by Domain Services. */
export interface OperationEntity {
  display?: OperationDisplayInfo;
  name?: string;
  origin?: string;
}

/** The list of domain service operation response. */
export interface OperationEntityListResult {
  value?: OperationEntity[];
  nextLink?: string;
}

/** An error response from the Domain Services. */
export interface CloudErrorBody {
  code?: string;
  message?: string;
  target?: string;
  details?: CloudErrorBody[];
}

/** An error response from the Domain Services. */
export interface CloudError {
  error?: CloudErrorBody;
}

/** Domain Security Settings. */
export interface DomainSecuritySettings {
  ntlmV1?: FeatureFlag;
  syncNtlmPasswords?: FeatureFlag;
  tlsV1?: FeatureFlag;
}

/** Secure LDAP Settings. */
export interface LdapsSettings {
  ldaps?: FeatureFlag;
  externalAccess?: FeatureFlag;
  pfxCertificate?: string;
  pfxCertificatePassword?: string;
  publicCertificate?: string;
  certificateThumbprint?: string;
  certificateNotAfter?: string;
}

/** Settings for notification. */
export interface NotificationSettings {
  additionalRecipients?: string[];
  notifyDcAdmins?: FeatureFlag;
  notifyGlobalAdmins?: FeatureFlag;
}

/** Health Alert Description. */
export interface HealthAlert {
  id?: string;
  issue?: string;
  lastDetected?: string;
  name?: string;
  raised?: string;
  resolutionUri?: string;
  severity?: string;
}

/** Health Monitor Description. */
export interface HealthMonitor {
  details?: string;
  id?: string;
  name?: string;
}

/** Replica Set Definition. */
export interface ReplicaSet {
  domainControllerIpAddress?: string[];
  externalAccessIpAddress?: string;
  healthAlerts?: HealthAlert[];
  healthLastEvaluated?: string;
  healthMonitors?: HealthMonitor[];
  location?: string;
  replicaSetId?: string;
  serviceStatus?: string;
  subnetId?: string;
  vnetSiteId?: string;
}

/** Properties of the Domain Service. */
export interface DomainServiceProperties {
  domainName?: string;
  filteredSync?: FeatureFlag;
  domainSecuritySettings?: DomainSecuritySettings;
  ldapsSettings?: LdapsSettings;
  notificationSettings?: NotificationSettings;
  replicaSets?: ReplicaSet[];
  provisioningState?: string;
  deploymentId?: string;
  syncOwner?: string;
  tenantId?: string;
  version?: number;
}

/** The Resource model definition of a Domain Service. */
export interface DomainServiceResource {
  etag?: string;
  id?: string;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
  properties?: DomainServiceProperties;
}

/** The response from the List Domain Services operation. */
export interface DomainServiceListResult {
  value?: DomainServiceResource[];
  nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Query `api-version`, defaults to `2020-01-01`. */
  apiVersion?: string;
  /** OAuth2 access token, or a (possibly async) provider that refreshes it. */
  token?: string | (() => string | Promise<string>);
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
const DEFAULT_API_VERSION = "2020-01-01";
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

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = Object.hasOwn(params, key) ? params[key] : undefined;
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.includes("..") || value.includes("/") || value.includes("\\")) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Domain Services Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const services = await client.listDomainServices("subscription-id");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/Microsoft.AAD/operations` - available Domain Services operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationEntityListResult> {
    return this.request<OperationEntityListResult>("GET", OPERATIONS_PATH, {}, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices`. */
  async listDomainServices(subscriptionId: string, options: RequestOptions = {}): Promise<DomainServiceListResult> {
    return this.request<DomainServiceListResult>(
      "GET",
      SUBSCRIPTION_DOMAIN_SERVICES_PATH,
      { subscriptionId },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices`. */
  async listDomainServicesByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<DomainServiceListResult> {
    return this.request<DomainServiceListResult>(
      "GET",
      DOMAIN_SERVICES_PATH,
      { subscriptionId, resourceGroupName },
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`. */
  async getDomainService(
    subscriptionId: string,
    resourceGroupName: string,
    domainServiceName: string,
    options: RequestOptions = {}
  ): Promise<DomainServiceResource> {
    return this.request<DomainServiceResource>(
      "GET",
      DOMAIN_SERVICE_PATH,
      { subscriptionId, resourceGroupName, domainServiceName },
      {},
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`. */
  async createOrUpdateDomainService(
    subscriptionId: string,
    resourceGroupName: string,
    domainServiceName: string,
    body: DomainServiceResource,
    options: RequestOptions = {}
  ): Promise<DomainServiceResource> {
    return this.request<DomainServiceResource>(
      "PUT",
      DOMAIN_SERVICE_PATH,
      { subscriptionId, resourceGroupName, domainServiceName },
      {},
      body,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`. */
  async updateDomainService(
    subscriptionId: string,
    resourceGroupName: string,
    domainServiceName: string,
    body: DomainServiceResource,
    options: RequestOptions = {}
  ): Promise<DomainServiceResource> {
    return this.request<DomainServiceResource>(
      "PATCH",
      DOMAIN_SERVICE_PATH,
      { subscriptionId, resourceGroupName, domainServiceName },
      {},
      body,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}`. */
  async deleteDomainService(
    subscriptionId: string,
    resourceGroupName: string,
    domainServiceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "DELETE",
      DOMAIN_SERVICE_PATH,
      { subscriptionId, resourceGroupName, domainServiceName },
      {},
      undefined,
      options
    );
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.token === undefined) {
      return undefined;
    }
    return typeof this.token === "function" ? await this.token() : this.token;
  }

  private async request<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, params), { ...query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const token = await this.resolveToken();

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (payload !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }

    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted || attempt >= this.maxRetries) {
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
    throw new Error(`Request failed: ${method} ${template}`);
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
