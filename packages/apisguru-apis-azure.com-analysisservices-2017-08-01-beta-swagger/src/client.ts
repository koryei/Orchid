/**
 * Zero-dependency TypeScript SDK for the Azure Analysis Services REST API
 * (`apisguru-apis-azure.com-analysisservices-2017-08-01-beta-swagger`).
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

/** Azure resource SKU. */
export interface ResourceSku {
  readonly name: string;
  readonly tier?: "Development" | "Basic" | "Standard";
  readonly capacity?: number;
}

/** Administrator identities of a server. */
export interface ServerAdministrators {
  readonly members?: readonly string[];
}

/** IPv4 firewall rule. */
export interface IPv4FirewallRule {
  readonly firewallRuleName?: string;
  readonly rangeStart?: string;
  readonly rangeEnd?: string;
}

/** IPv4 firewall settings. */
export interface IPv4FirewallSettings {
  readonly enablePowerBIService?: boolean;
  readonly firewallRules?: readonly IPv4FirewallRule[];
}

/** Gateway details associated with a server. */
export interface GatewayDetails {
  readonly gatewayResourceId?: string;
  readonly gatewayObjectId?: string;
  readonly dmtsClusterUri?: string;
}

/** Mutable server properties. */
export interface AnalysisServicesServerMutableProperties {
  readonly asAdministrators?: ServerAdministrators;
  readonly backupBlobContainerUri?: string;
  readonly gatewayDetails?: GatewayDetails;
  readonly ipV4FirewallSettings?: IPv4FirewallSettings;
  readonly querypoolConnectionMode?: "All" | "ReadOnly";
}

/** Server properties including read-only provisioning state. */
export interface AnalysisServicesServerProperties extends AnalysisServicesServerMutableProperties {
  readonly provisioningState?: string;
  readonly serverFullName?: string;
  readonly state?: string;
}

/** An Analysis Services server resource. */
export interface AnalysisServicesServer {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly sku: ResourceSku;
  readonly tags?: Record<string, string>;
  readonly properties?: AnalysisServicesServerProperties;
}

/** Update payload for a server. */
export interface AnalysisServicesServerUpdateParameters {
  readonly sku?: ResourceSku;
  readonly tags?: Record<string, string>;
  readonly properties?: AnalysisServicesServerMutableProperties;
}

/** Collection of servers. */
export interface AnalysisServicesServers {
  readonly value: readonly AnalysisServicesServer[];
}

/** Request body for the name availability check. */
export interface CheckServerNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** Result of the name availability check. */
export interface CheckServerNameAvailabilityResult {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** A Consumption REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: { readonly provider?: string; readonly resource?: string; readonly operation?: string };
}

/** Paged list of operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Error payload. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Long-running operation status. */
export interface OperationStatus {
  readonly id?: string;
  readonly name?: string;
  readonly status?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly error?: ErrorResponse;
}

/** Gateway error detail. */
export interface GatewayError {
  readonly code?: string;
  readonly message?: string;
}

/** Gateway status when the gateway is live. */
export interface GatewayListStatusLive {
  readonly status?: "Live";
}

/** Gateway status when the gateway reported an error. */
export interface GatewayListStatusError {
  readonly error?: GatewayError;
}

/** SKU details for an existing resource. */
export interface SkuDetailsForExistingResource {
  readonly sku?: ResourceSku;
}

/** Eligible SKUs for existing resources. */
export interface SkuEnumerationForExistingResourceResult {
  readonly value?: readonly SkuDetailsForExistingResource[];
}

/** Eligible SKUs for new resources. */
export interface SkuEnumerationForNewResourceResult {
  readonly value?: readonly ResourceSku[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2017-08-01-beta`. */
  apiVersion?: string;
  /** Default subscription id used when a call does not pass one. */
  subscriptionId?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Per-call options that override client defaults. */
export interface CallOptions extends RequestOptions {
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2017-08-01-beta";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathParam(name: string, value: string): string {
  const unsafe = value.length === 0 || /[\\/\u0000-\u001f\u007f]/.test(value) || value.includes("..");
  if (unsafe) {
    throw new Error(`Invalid path parameter "${name}": ${JSON.stringify(value)}`);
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

interface CallInit {
  readonly pathParams?: Readonly<Record<string, string>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly options?: CallOptions;
}

/**
 * Typed client for the Azure Analysis Services REST API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: sub, token });
 * const servers = await client.serversList();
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

  /** Fill `{name}` placeholders of an OpenAPI path template. */
  static fillPath(template: string, params: Readonly<Record<string, string>>): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter "${name}"`);
      }
      return pathParam(name, value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** `GET /providers/Microsoft.AnalysisServices/operations` */
  async operationsList(options: CallOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", "/providers/Microsoft.AnalysisServices/operations", {
      options,
    });
  }

  /** `POST .../locations/{location}/checkNameAvailability` */
  async serversCheckNameAvailability(
    location: string,
    body: CheckServerNameAvailabilityParameters,
    options: CallOptions = {}
  ): Promise<CheckServerNameAvailabilityResult> {
    return this.call<CheckServerNameAvailabilityResult>(
      "POST",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/checkNameAvailability",
      { pathParams: { subscriptionId: this.sub(options), location }, body, options }
    );
  }

  /** `GET .../locations/{location}/operationresults/{operationId}` */
  async serversListOperationResults(
    location: string,
    operationId: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationresults/{operationId}",
      { pathParams: { subscriptionId: this.sub(options), location, operationId }, options }
    );
  }

  /** `GET .../locations/{location}/operationstatuses/{operationId}` */
  async serversListOperationStatuses(
    location: string,
    operationId: string,
    options: CallOptions = {}
  ): Promise<OperationStatus> {
    return this.call<OperationStatus>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationstatuses/{operationId}",
      { pathParams: { subscriptionId: this.sub(options), location, operationId }, options }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers` */
  async serversList(options: CallOptions = {}): Promise<AnalysisServicesServers> {
    return this.call<AnalysisServicesServers>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers",
      { pathParams: { subscriptionId: this.sub(options) }, options }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus` */
  async serversListSkusForNew(options: CallOptions = {}): Promise<SkuEnumerationForNewResourceResult> {
    return this.call<SkuEnumerationForNewResourceResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus",
      { pathParams: { subscriptionId: this.sub(options) }, options }
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers` */
  async serversListByResourceGroup(
    resourceGroupName: string,
    options: CallOptions = {}
  ): Promise<AnalysisServicesServers> {
    return this.call<AnalysisServicesServers>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName }, options }
    );
  }

  /** `DELETE .../servers/{serverName}` */
  async serversDelete(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  /** `GET .../servers/{serverName}` */
  async serversGetDetails(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.call<AnalysisServicesServer>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  /** `PATCH .../servers/{serverName}` */
  async serversUpdate(
    resourceGroupName: string,
    serverName: string,
    body: AnalysisServicesServerUpdateParameters,
    options: CallOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.call<AnalysisServicesServer>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, body, options }
    );
  }

  /** `PUT .../servers/{serverName}` */
  async serversCreate(
    resourceGroupName: string,
    serverName: string,
    body: AnalysisServicesServer,
    options: CallOptions = {}
  ): Promise<AnalysisServicesServer> {
    return this.call<AnalysisServicesServer>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, body, options }
    );
  }

  /** `POST .../servers/{serverName}/dissociateGateway` */
  async serversDissociateGateway(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/dissociateGateway",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  /** `POST .../servers/{serverName}/listGatewayStatus` */
  async serversListGatewayStatus(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<GatewayListStatusLive | GatewayListStatusError> {
    return this.call<GatewayListStatusLive | GatewayListStatusError>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/listGatewayStatus",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  /** `POST .../servers/{serverName}/resume` */
  async serversResume(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/resume",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  /** `GET .../servers/{serverName}/skus` */
  async serversListSkusForExisting(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<SkuEnumerationForExistingResourceResult> {
    return this.call<SkuEnumerationForExistingResourceResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/skus",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  /** `POST .../servers/{serverName}/suspend` */
  async serversSuspend(
    resourceGroupName: string,
    serverName: string,
    options: CallOptions = {}
  ): Promise<void> {
    await this.call<void>(
      "POST",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/suspend",
      { pathParams: { subscriptionId: this.sub(options), resourceGroupName, serverName }, options }
    );
  }

  private sub(options: CallOptions): string {
    const subscriptionId = options.subscriptionId ?? this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("Missing subscriptionId");
    }
    return subscriptionId;
  }

  private async call<T>(method: string, template: string, init: CallInit): Promise<T> {
    const options = init.options ?? {};
    const path = OrchidClient.fillPath(template, init.pathParams ?? {});
    const url = this.buildUrl(path, { ...init.query, "api-version": options.apiVersion ?? this.apiVersion });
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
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
