/**
 * Zero-dependency TypeScript SDK for the Azure Analysis Services Web API
 * (`apisguru-apis-azure.com-analysisservices-2017-08-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.AnalysisServices/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/checkNameAvailability",
    operationId: "Servers_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationresults/{operationId}",
    operationId: "Servers_ListOperationResults",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationstatuses/{operationId}",
    operationId: "Servers_ListOperationStatuses",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers",
    operationId: "Servers_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus",
    operationId: "Servers_ListSkusForNew",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
    operationId: "Servers_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_GetDetails",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
    operationId: "Servers_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/dissociateGateway",
    operationId: "Servers_DissociateGateway",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/listGatewayStatus",
    operationId: "Servers_ListGatewayStatus",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/resume",
    operationId: "Servers_Resume",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/skus",
    operationId: "Servers_ListSkusForExisting",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/suspend",
    operationId: "Servers_Suspend",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Provisioning state of an Analysis Services resource. */
export type ProvisioningState =
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Paused"
  | "Suspended"
  | "Provisioning"
  | "Updating"
  | "Suspending"
  | "Pausing"
  | "Resuming"
  | "Preparing"
  | "Scaling";

/** Pricing tier of an Analysis Services SKU. */
export type SkuTier = "Development" | "Basic" | "Standard";

/** Query pool participation mode of the read-write server. */
export type ConnectionMode = "All" | "ReadOnly";

/** Status message of a live gateway. */
export type GatewayStatus = "Live";

/** Represents the SKU name and Azure pricing tier for an Analysis Services resource. */
export interface ResourceSku {
  readonly capacity?: number;
  readonly name: string;
  readonly tier?: SkuTier;
}

/** An array of administrator user identities. */
export interface ServerAdministrators {
  readonly members?: readonly string[];
}

/** The detail of one IPv4 firewall rule. */
export interface IPv4FirewallRule {
  readonly firewallRuleName?: string;
  readonly rangeEnd?: string;
  readonly rangeStart?: string;
}

/** IPv4 firewall settings of the server. */
export interface IPv4FirewallSettings {
  readonly enablePowerBIService?: boolean;
  readonly firewallRules?: readonly IPv4FirewallRule[];
}

/** Gateway details of the server. */
export interface GatewayDetails {
  readonly dmtsClusterUri?: string;
  readonly gatewayObjectId?: string;
  readonly gatewayResourceId?: string;
}

/** Mutable properties of an Analysis Services resource. */
export interface AnalysisServicesServerMutableProperties {
  readonly asAdministrators?: ServerAdministrators;
  readonly backupBlobContainerUri?: string;
  readonly gatewayDetails?: GatewayDetails;
  readonly ipV4FirewallSettings?: IPv4FirewallSettings;
  readonly querypoolConnectionMode?: ConnectionMode;
}

/** Properties of an Analysis Services resource. */
export interface AnalysisServicesServerProperties extends AnalysisServicesServerMutableProperties {
  readonly provisioningState?: ProvisioningState;
  readonly serverFullName?: string;
  readonly state?: ProvisioningState;
}

/** Represents an instance of an Analysis Services resource. */
export interface AnalysisServicesServer {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: AnalysisServicesServerProperties;
  readonly sku: ResourceSku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Provision request specification for updating a server. */
export interface AnalysisServicesServerUpdateParameters {
  readonly properties?: AnalysisServicesServerMutableProperties;
  readonly sku?: ResourceSku;
  readonly tags?: Record<string, string>;
}

/** An array of Analysis Services resources. */
export interface AnalysisServicesServers {
  readonly value: readonly AnalysisServicesServer[];
}

/** Details of a server name availability request body. */
export interface CheckServerNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** The checking result of server name availability. */
export interface CheckServerNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Detail of a gateway error. */
export interface GatewayError {
  readonly code?: string;
  readonly message?: string;
}

/** Status of a gateway that is in error. */
export interface GatewayListStatusError {
  readonly error?: GatewayError;
}

/** Status of a gateway that is live. */
export interface GatewayListStatusLive {
  readonly status?: GatewayStatus;
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of listing consumption operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The status of an operation. */
export interface OperationStatus {
  readonly endTime?: string;
  readonly error?: ErrorResponse;
  readonly id?: string;
  readonly name?: string;
  readonly startTime?: string;
  readonly status?: string;
}

/** SKU details for an existing resource. */
export interface SkuDetailsForExistingResource {
  readonly sku?: ResourceSku;
}

/** Enumerating SKUs for existing resources. */
export interface SkuEnumerationForExistingResourceResult {
  readonly value?: readonly SkuDetailsForExistingResource[];
}

/** Enumerating SKUs for new resources. */
export interface SkuEnumerationForNewResourceResult {
  readonly value?: readonly ResourceSku[];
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

/** Subscription + resource group scoped parameters. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Subscription + resource group + server scoped parameters. */
export interface ServerParams extends ResourceGroupParams {
  serverName: string;
}

/** Subscription + location scoped parameters. */
export interface LocationParams {
  subscriptionId: string;
  location: string;
}

/** Subscription + location + operation scoped parameters. */
export interface OperationParams extends LocationParams {
  operationId: string;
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
const DEFAULT_API_VERSION = "2017-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.AnalysisServices/operations";
const LOCATION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices";
const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}";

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
 * Typed client for the Azure Analysis Services Web API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const servers = await client.serversList(subscriptionId);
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

  /** `GET /providers/Microsoft.AnalysisServices/operations` — list available REST API operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, {}, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check server name availability. */
  async serversCheckNameAvailability(
    params: LocationParams,
    body: CheckServerNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckServerNameAvailabilityResult> {
    return this.request<CheckServerNameAvailabilityResult>(
      "POST",
      `${LOCATION_BASE}/checkNameAvailability`,
      { subscriptionId: params.subscriptionId, location: params.location },
      {},
      options,
      body
    );
  }

  /** `GET .../locations/{location}/operationresults/{operationId}` — list operation results. */
  async serversListOperationResults(params: OperationParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "GET",
      `${LOCATION_BASE}/operationresults/{operationId}`,
      { subscriptionId: params.subscriptionId, location: params.location, operationId: params.operationId },
      {},
      options
    );
  }

  /** `GET .../locations/{location}/operationstatuses/{operationId}` — list operation statuses. */
  async serversListOperationStatuses(
    params: OperationParams,
    options: RequestOptions = {}
  ): Promise<OperationStatus> {
    return this.request<OperationStatus>(
      "GET",
      `${LOCATION_BASE}/operationstatuses/{operationId}`,
      { subscriptionId: params.subscriptionId, location: params.location, operationId: params.operationId },
      {},
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers` — list servers. */
  async serversList(subscriptionId: string, options: RequestOptions = {}): Promise<AnalysisServicesServers> {
    return this.request<AnalysisServicesServers>("GET", `${SUB_BASE}/servers`, { subscriptionId }, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus` — eligible SKUs. */
  async serversListSkusForNew(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SkuEnumerationForNewResourceResult> {
    return this.request<SkuEnumerationForNewResourceResult>(
      "GET",
      `${SUB_BASE}/skus`,
      { subscriptionId },
      {},
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers`. */
  async serversListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AnalysisServicesServers> {
    return this.request<AnalysisServicesServers>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../servers/{serverName}` — delete the specified server. */
  async serversDelete(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      SERVER_BASE,
      this.serverPath(params),
      {},
      options
    );
  }

  /** `GET .../servers/{serverName}` — get details about the specified server. */
  async serversGetDetails(params: ServerParams, options: RequestOptions = {}): Promise<AnalysisServicesServer> {
    return this.request<AnalysisServicesServer>("GET", SERVER_BASE, this.serverPath(params), {}, options);
  }

  /** `PATCH .../servers/{serverName}` — update the current state of the specified server. */
  async serversUpdate(
    params: ServerParams,
    body: AnalysisServicesServerUpdateParameters,
    options: RequestOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.request<AnalysisServicesServer>(
      "PATCH",
      SERVER_BASE,
      this.serverPath(params),
      {},
      options,
      body
    );
  }

  /** `PUT .../servers/{serverName}` — provision the specified server. */
  async serversCreate(
    params: ServerParams,
    body: AnalysisServicesServer,
    options: RequestOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.request<AnalysisServicesServer>(
      "PUT",
      SERVER_BASE,
      this.serverPath(params),
      {},
      options,
      body
    );
  }

  /** `POST .../servers/{serverName}/dissociateGateway` — dissociate the unified gateway. */
  async serversDissociateGateway(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "POST",
      `${SERVER_BASE}/dissociateGateway`,
      this.serverPath(params),
      {},
      options
    );
  }

  /** `POST .../servers/{serverName}/listGatewayStatus` — gateway status of the server instance. */
  async serversListGatewayStatus(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<GatewayListStatusLive> {
    return this.request<GatewayListStatusLive>(
      "POST",
      `${SERVER_BASE}/listGatewayStatus`,
      this.serverPath(params),
      {},
      options
    );
  }

  /** `POST .../servers/{serverName}/resume` — resume the server instance. */
  async serversResume(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SERVER_BASE}/resume`, this.serverPath(params), {}, options);
  }

  /** `GET .../servers/{serverName}/skus` — eligible SKUs for an existing server. */
  async serversListSkusForExisting(
    params: ServerParams,
    options: RequestOptions = {}
  ): Promise<SkuEnumerationForExistingResourceResult> {
    return this.request<SkuEnumerationForExistingResourceResult>(
      "GET",
      `${SERVER_BASE}/skus`,
      this.serverPath(params),
      {},
      options
    );
  }

  /** `POST .../servers/{serverName}/suspend` — suspend the server instance. */
  async serversSuspend(params: ServerParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${SERVER_BASE}/suspend`, this.serverPath(params), {}, options);
  }

  private serverPath(params: ServerParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serverName: params.serverName,
    };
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
