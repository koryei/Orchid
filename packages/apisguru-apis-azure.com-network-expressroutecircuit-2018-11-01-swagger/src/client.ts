/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2018-11-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
    operationId: "ExpressRouteServiceProviders_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
    operationId: "ExpressRouteCircuits_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
    operationId: "ExpressRouteCircuits_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
    operationId: "ExpressRouteCircuitAuthorizations_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
    operationId: "ExpressRouteCircuitPeerings_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
    operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections",
    operationId: "ExpressRouteCircuitConnections_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/connections/{connectionName}",
    operationId: "ExpressRouteCircuitConnections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}/stats",
    operationId: "ExpressRouteCircuits_GetPeeringStats",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/stats",
    operationId: "ExpressRouteCircuits_GetStats",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Any JSON value returned by the Azure REST API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Common Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
}

/** SKU of an ExpressRoute circuit. */
export interface ExpressRouteCircuitSku {
  readonly name?: string;
  readonly tier?: "Standard" | "Premium" | "Basic";
  readonly family?: "UnlimitedData" | "MeteredData";
}

/** Properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitProperties {
  readonly allowClassicOperations?: boolean;
  readonly allowGlobalReach?: boolean;
  readonly circuitProvisioningState?: string;
  readonly gatewayManagerEtag?: string;
  readonly provisioningState?: string;
  readonly serviceKey?: string;
  readonly serviceProviderNotes?: string;
  readonly serviceProviderProvisioningState?:
    | "NotProvisioned"
    | "Provisioning"
    | "Provisioned"
    | "Deprovisioning";
  readonly stag?: number;
  readonly authorizations?: readonly ExpressRouteCircuitAuthorization[];
  readonly peerings?: readonly ExpressRouteCircuitPeering[];
  readonly serviceProviderProperties?: ExpressRouteCircuitServiceProviderProperties;
}

/** Service provider properties of an ExpressRoute circuit. */
export interface ExpressRouteCircuitServiceProviderProperties {
  readonly bandwidthInMbps?: number;
  readonly peeringLocation?: string;
  readonly serviceProviderName?: string;
}

/** An ExpressRoute circuit resource. */
export interface ExpressRouteCircuit extends AzureResource {
  readonly sku?: ExpressRouteCircuitSku;
  readonly properties?: ExpressRouteCircuitProperties;
}

/** Tags object accepted by PATCH operations. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Authorization in an ExpressRoute circuit. */
export interface ExpressRouteCircuitAuthorization extends AzureResource {
  readonly properties?: {
    readonly authorizationKey?: string;
    readonly authorizationUseStatus?: "Available" | "InUse";
    readonly provisioningState?: string;
  };
}

/** Peering in an ExpressRoute circuit. */
export interface ExpressRouteCircuitPeering extends AzureResource {
  readonly properties?: {
    readonly azureASN?: number;
    readonly gatewayManagerEtag?: string;
    readonly lastModifiedBy?: string;
    readonly peerASN?: number;
    readonly peeringType?: "AzurePublicPeering" | "AzurePrivatePeering" | "MicrosoftPeering";
    readonly primaryAzurePort?: string;
    readonly primaryPeerAddressPrefix?: string;
    readonly provisioningState?: string;
    readonly secondaryAzurePort?: string;
    readonly secondaryPeerAddressPrefix?: string;
    readonly sharedKey?: string;
    readonly state?: "Disabled" | "Enabled";
    readonly vlanId?: number;
    readonly connections?: readonly ExpressRouteCircuitConnection[];
  };
}

/** Global reach connection in an ExpressRoute circuit peering. */
export interface ExpressRouteCircuitConnection extends AzureResource {
  readonly properties?: {
    readonly addressPrefix?: string;
    readonly authorizationKey?: string;
    readonly circuitConnectionStatus?: "Connected" | "Connecting" | "Disconnected";
    readonly provisioningState?: string;
  };
}

/** Traffic statistics of a circuit or peering. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** A single ARP table entry. */
export interface ExpressRouteCircuitArpTable {
  readonly age?: number;
  readonly interface?: string;
  readonly ipAddress?: string;
  readonly macAddress?: string;
}

/** A single routes table entry. */
export interface ExpressRouteCircuitRoutesTable {
  readonly locPrf?: string;
  readonly network?: string;
  readonly nextHop?: string;
  readonly path?: string;
  readonly weight?: number;
}

/** A single routes table summary entry. */
export interface ExpressRouteCircuitRoutesTableSummary {
  readonly as?: number;
  readonly neighbor?: string;
  readonly statePfxRcd?: string;
  readonly upDown?: string;
  readonly v?: number;
}

/** ExpressRoute service provider resource. */
export interface ExpressRouteServiceProvider extends AzureResource {
  readonly properties?: {
    readonly bandwidthsOffered?: readonly { readonly offerName?: string; readonly valueInMbps?: number }[];
    readonly peeringLocations?: readonly string[];
    readonly provisioningState?: string;
  };
}

/** Standard Azure list envelope. */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version, defaults to `2018-11-01`. */
  apiVersion?: string;
  /** Bearer token (or token provider) for Azure Active Directory auth. */
  token?: string | (() => Promise<string | undefined> | string | undefined);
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

/** Options for the low-level {@link OrchidClient.request} helper. */
export interface RawRequestOptions extends RequestOptions {
  pathParams?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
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
const DEFAULT_API_VERSION = "2018-11-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_SEGMENT = /\.\.|\/|\\|%2e/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (UNSAFE_SEGMENT.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ token: azureToken });
 * const circuit = await client.circuits.get("sub", "rg", "circuit");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly tokenSource: ClientOptions["token"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.tokenSource = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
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
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any OpenAPI operation by method, path template and parameters. */
  async request<T>(method: string, pathTemplate: string, options: RawRequestOptions = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const upperMethod = method.toUpperCase();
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = typeof this.tokenSource === "function" ? await this.tokenSource() : this.tokenSource;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", "application/json");
        let body: string | undefined;
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body,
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
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upperMethod} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private subscriptionPath(subscriptionId: string): string {
    return `/subscriptions/${sanitizePathParam(subscriptionId)}`;
  }

  private circuitPath(subscriptionId: string, resourceGroupName: string, circuitName?: string): string {
    const base = `${this.subscriptionPath(subscriptionId)}/resourceGroups/${sanitizePathParam(resourceGroupName)}/providers/Microsoft.Network/expressRouteCircuits`;
    return circuitName === undefined ? base : `${base}/${sanitizePathParam(circuitName)}`;
  }

  /** ExpressRoute circuit collection operations. */
  readonly circuits = {
    listAll: (subscriptionId: string, options: RequestOptions = {}): Promise<ListResult<ExpressRouteCircuit>> =>
      this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits", {
        pathParams: { subscriptionId },
        signal: options.signal,
      }),
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuit>> =>
      this.request(
        "GET",
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
        { pathParams: { subscriptionId, resourceGroupName }, signal: options.signal }
      ),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuit> =>
      this.request("GET", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}`, {
        signal: options.signal,
      }),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      body: ExpressRouteCircuit,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuit> =>
      this.request("PUT", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}`, {
        body,
        signal: options.signal,
      }),
    updateTags: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      body: TagsObject,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuit> =>
      this.request("PATCH", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}`, {
        body,
        signal: options.signal,
      }),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request("DELETE", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}`, {
        signal: options.signal,
      }),
    getStats: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitStats> =>
      this.request("GET", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/stats`, {
        signal: options.signal,
      }),
    listArpTable: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      devicePath: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitArpTable>> =>
      this.request(
        "POST",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/arpTables/${sanitizePathParam(devicePath)}`,
        { signal: options.signal }
      ),
    listRoutesTable: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      devicePath: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitRoutesTable>> =>
      this.request(
        "POST",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/routeTables/${sanitizePathParam(devicePath)}`,
        { signal: options.signal }
      ),
    listRoutesTableSummary: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      devicePath: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitRoutesTableSummary>> =>
      this.request(
        "POST",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/routeTablesSummary/${sanitizePathParam(devicePath)}`,
        { signal: options.signal }
      ),
  };

  /** ExpressRoute service provider operations. */
  readonly serviceProviders = {
    list: (subscriptionId: string, options: RequestOptions = {}): Promise<ListResult<ExpressRouteServiceProvider>> =>
      this.request("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders", {
        pathParams: { subscriptionId },
        signal: options.signal,
      }),
  };

  /** ExpressRoute circuit authorization operations. */
  readonly authorizations = {
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitAuthorization>> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations`,
        { signal: options.signal }
      ),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      authorizationName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitAuthorization> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations/${sanitizePathParam(
          authorizationName
        )}`,
        { signal: options.signal }
      ),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      authorizationName: string,
      body: ExpressRouteCircuitAuthorization,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitAuthorization> =>
      this.request(
        "PUT",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations/${sanitizePathParam(
          authorizationName
        )}`,
        { body, signal: options.signal }
      ),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      authorizationName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request(
        "DELETE",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/authorizations/${sanitizePathParam(
          authorizationName
        )}`,
        { signal: options.signal }
      ),
  };

  /** ExpressRoute circuit peering operations. */
  readonly peerings = {
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitPeering>> =>
      this.request("GET", `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings`, {
        signal: options.signal,
      }),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitPeering> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(peeringName)}`,
        { signal: options.signal }
      ),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      body: ExpressRouteCircuitPeering,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitPeering> =>
      this.request(
        "PUT",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(peeringName)}`,
        { body, signal: options.signal }
      ),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request(
        "DELETE",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(peeringName)}`,
        { signal: options.signal }
      ),
    getStats: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitStats> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/stats`,
        { signal: options.signal }
      ),
  };

  /** ExpressRoute circuit connection operations. */
  readonly connections = {
    list: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      options: RequestOptions = {}
    ): Promise<ListResult<ExpressRouteCircuitConnection>> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections`,
        { signal: options.signal }
      ),
    get: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      connectionName: string,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitConnection> =>
      this.request(
        "GET",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections/${sanitizePathParam(connectionName)}`,
        { signal: options.signal }
      ),
    createOrUpdate: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      connectionName: string,
      body: ExpressRouteCircuitConnection,
      options: RequestOptions = {}
    ): Promise<ExpressRouteCircuitConnection> =>
      this.request(
        "PUT",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections/${sanitizePathParam(connectionName)}`,
        { body, signal: options.signal }
      ),
    delete: (
      subscriptionId: string,
      resourceGroupName: string,
      circuitName: string,
      peeringName: string,
      connectionName: string,
      options: RequestOptions = {}
    ): Promise<void> =>
      this.request(
        "DELETE",
        `${this.circuitPath(subscriptionId, resourceGroupName, circuitName)}/peerings/${sanitizePathParam(
          peeringName
        )}/connections/${sanitizePathParam(connectionName)}`,
        { signal: options.signal }
      ),
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
