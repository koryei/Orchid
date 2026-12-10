/**
 * Zero-dependency TypeScript SDK for the Azure Network ExpressRouteCircuit API
 * (`apisguru-apis-azure.com-network-expressroutecircuit-2017-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path templates of every OpenAPI path in this document. */
export const PATHS = {
  circuitsAll: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
  serviceProviders:
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
  circuits:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits",
  circuit:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}",
  authorizations:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations",
  authorization:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/authorizations/{authorizationName}",
  peerings:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings",
  peering:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}/peerings/{peeringName}",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATHS.circuitsAll, operationId: "ExpressRouteCircuits_ListAll" },
  { method: "GET", path: PATHS.serviceProviders, operationId: "ExpressRouteServiceProviders_List" },
  { method: "GET", path: PATHS.circuits, operationId: "ExpressRouteCircuits_List" },
  { method: "DELETE", path: PATHS.circuit, operationId: "ExpressRouteCircuits_Delete" },
  { method: "GET", path: PATHS.circuit, operationId: "ExpressRouteCircuits_Get" },
  { method: "PATCH", path: PATHS.circuit, operationId: "ExpressRouteCircuits_UpdateTags" },
  { method: "PUT", path: PATHS.circuit, operationId: "ExpressRouteCircuits_CreateOrUpdate" },
  { method: "GET", path: PATHS.authorizations, operationId: "ExpressRouteCircuitAuthorizations_List" },
  { method: "DELETE", path: PATHS.authorization, operationId: "ExpressRouteCircuitAuthorizations_Delete" },
  { method: "GET", path: PATHS.authorization, operationId: "ExpressRouteCircuitAuthorizations_Get" },
  {
    method: "PUT",
    path: PATHS.authorization,
    operationId: "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
  },
  { method: "GET", path: PATHS.peerings, operationId: "ExpressRouteCircuitPeerings_List" },
  { method: "DELETE", path: PATHS.peering, operationId: "ExpressRouteCircuitPeerings_Delete" },
  { method: "GET", path: PATHS.peering, operationId: "ExpressRouteCircuitPeerings_Get" },
  { method: "PUT", path: PATHS.peering, operationId: "ExpressRouteCircuitPeerings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${PATHS.peering}/arpTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListArpTable",
  },
  {
    method: "POST",
    path: `${PATHS.peering}/routeTables/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTable",
  },
  {
    method: "POST",
    path: `${PATHS.peering}/routeTablesSummary/{devicePath}`,
    operationId: "ExpressRouteCircuits_ListRoutesTableSummary",
  },
  { method: "GET", path: `${PATHS.peering}/stats`, operationId: "ExpressRouteCircuits_GetPeeringStats" },
  { method: "GET", path: `${PATHS.circuit}/stats`, operationId: "ExpressRouteCircuits_GetStats" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose JSON object used for OpenAPI payloads without a dedicated type. */
export type JsonObject = { readonly [key: string]: unknown };

/** Resource tags map. */
export type ResourceTags = { readonly [key: string]: string };

/** Common Azure resource envelope. */
export interface ExpressRouteCircuit {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: ResourceTags;
  readonly sku?: JsonObject;
  readonly properties?: JsonObject;
}

/** Authorization resource of an express route circuit. */
export interface ExpressRouteCircuitAuthorization {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** Peering resource of an express route circuit. */
export interface ExpressRouteCircuitPeering {
  readonly id?: string;
  readonly name?: string;
  readonly etag?: string;
  readonly properties?: JsonObject;
}

/** Express route service provider resource. */
export interface ExpressRouteServiceProvider {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly properties?: JsonObject;
}

/** Peering statistics payload. */
export interface ExpressRouteCircuitStats {
  readonly primarybytesIn?: number;
  readonly primarybytesOut?: number;
  readonly secondarybytesIn?: number;
  readonly secondarybytesOut?: number;
}

/** Azure list envelope (`value` plus `nextLink` for paging). */
export interface ListResult<T> {
  readonly value?: readonly T[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default subscription id used for every `{subscriptionId}` path parameter. */
  subscriptionId?: string;
  /** `api-version` query value (default `2017-10-01`). */
  apiVersion?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2017-10-01";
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

/** Options shared by the private transport call. */
interface SendOptions extends RequestOptions {
  params?: Readonly<Record<string, string | undefined>>;
  body?: unknown;
  query?: Readonly<Record<string, QueryValue>>;
}

/**
 * Typed client for the Azure Network ExpressRouteCircuit API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const circuits = await client.listAll();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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

  /** Replace `{name}` placeholders with encoded path parameter values. */
  resolvePath(path: string, params: Readonly<Record<string, string | undefined>> = {}): string {
    const merged = new Map<string, string>();
    if (this.subscriptionId !== undefined && this.subscriptionId !== "") {
      merged.set("subscriptionId", this.subscriptionId);
    }
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== "") {
        merged.set(key, value);
      }
    }
    return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = merged.get(key);
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits` */
  async listAll(options: RequestOptions = {}): Promise<ListResult<ExpressRouteCircuit>> {
    return this.send<ListResult<ExpressRouteCircuit>>("GET", PATHS.circuitsAll, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders` */
  async listServiceProviders(
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteServiceProvider>> {
    return this.send<ListResult<ExpressRouteServiceProvider>>("GET", PATHS.serviceProviders, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits` */
  async listByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuit>> {
    return this.send<ListResult<ExpressRouteCircuit>>("GET", PATHS.circuits, {
      ...options,
      params: { resourceGroupName },
    });
  }

  /** `DELETE .../expressRouteCircuits/{circuitName}` */
  async deleteCircuit(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", PATHS.circuit, {
      ...options,
      params: { resourceGroupName, circuitName },
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}` */
  async getCircuit(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>("GET", PATHS.circuit, {
      ...options,
      params: { resourceGroupName, circuitName },
    });
  }

  /** `PATCH .../expressRouteCircuits/{circuitName}` */
  async updateCircuitTags(
    resourceGroupName: string,
    circuitName: string,
    body: Readonly<Record<string, unknown>>,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>("PATCH", PATHS.circuit, {
      ...options,
      params: { resourceGroupName, circuitName },
      body,
    });
  }

  /** `PUT .../expressRouteCircuits/{circuitName}` */
  async createOrUpdateCircuit(
    resourceGroupName: string,
    circuitName: string,
    body: Readonly<Record<string, unknown>>,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuit> {
    return this.send<ExpressRouteCircuit>("PUT", PATHS.circuit, {
      ...options,
      params: { resourceGroupName, circuitName },
      body,
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/authorizations` */
  async listAuthorizations(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuitAuthorization>> {
    return this.send<ListResult<ExpressRouteCircuitAuthorization>>("GET", PATHS.authorizations, {
      ...options,
      params: { resourceGroupName, circuitName },
    });
  }

  /** `DELETE .../authorizations/{authorizationName}` */
  async deleteAuthorization(
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", PATHS.authorization, {
      ...options,
      params: { resourceGroupName, circuitName, authorizationName },
    });
  }

  /** `GET .../authorizations/{authorizationName}` */
  async getAuthorization(
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>("GET", PATHS.authorization, {
      ...options,
      params: { resourceGroupName, circuitName, authorizationName },
    });
  }

  /** `PUT .../authorizations/{authorizationName}` */
  async createOrUpdateAuthorization(
    resourceGroupName: string,
    circuitName: string,
    authorizationName: string,
    body: Readonly<Record<string, unknown>>,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitAuthorization> {
    return this.send<ExpressRouteCircuitAuthorization>("PUT", PATHS.authorization, {
      ...options,
      params: { resourceGroupName, circuitName, authorizationName },
      body,
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/peerings` */
  async listPeerings(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<ExpressRouteCircuitPeering>> {
    return this.send<ListResult<ExpressRouteCircuitPeering>>("GET", PATHS.peerings, {
      ...options,
      params: { resourceGroupName, circuitName },
    });
  }

  /** `DELETE .../peerings/{peeringName}` */
  async deletePeering(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", PATHS.peering, {
      ...options,
      params: { resourceGroupName, circuitName, peeringName },
    });
  }

  /** `GET .../peerings/{peeringName}` */
  async getPeering(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>("GET", PATHS.peering, {
      ...options,
      params: { resourceGroupName, circuitName, peeringName },
    });
  }

  /** `PUT .../peerings/{peeringName}` */
  async createOrUpdatePeering(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    body: Readonly<Record<string, unknown>>,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitPeering> {
    return this.send<ExpressRouteCircuitPeering>("PUT", PATHS.peering, {
      ...options,
      params: { resourceGroupName, circuitName, peeringName },
      body,
    });
  }

  /** `POST .../peerings/{peeringName}/arpTables/{devicePath}` */
  async listArpTable(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.send<ListResult<JsonObject>>("POST", `${PATHS.peering}/arpTables/{devicePath}`, {
      ...options,
      params: { resourceGroupName, circuitName, peeringName, devicePath },
    });
  }

  /** `POST .../peerings/{peeringName}/routeTables/{devicePath}` */
  async listRoutesTable(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.send<ListResult<JsonObject>>("POST", `${PATHS.peering}/routeTables/{devicePath}`, {
      ...options,
      params: { resourceGroupName, circuitName, peeringName, devicePath },
    });
  }

  /** `POST .../peerings/{peeringName}/routeTablesSummary/{devicePath}` */
  async listRoutesTableSummary(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    devicePath: string,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.send<ListResult<JsonObject>>(
      "POST",
      `${PATHS.peering}/routeTablesSummary/{devicePath}`,
      {
        ...options,
        params: { resourceGroupName, circuitName, peeringName, devicePath },
      }
    );
  }

  /** `GET .../peerings/{peeringName}/stats` */
  async getPeeringStats(
    resourceGroupName: string,
    circuitName: string,
    peeringName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>("GET", `${PATHS.peering}/stats`, {
      ...options,
      params: { resourceGroupName, circuitName, peeringName },
    });
  }

  /** `GET .../expressRouteCircuits/{circuitName}/stats` */
  async getStats(
    resourceGroupName: string,
    circuitName: string,
    options: RequestOptions = {}
  ): Promise<ExpressRouteCircuitStats> {
    return this.send<ExpressRouteCircuitStats>("GET", `${PATHS.circuit}/stats`, {
      ...options,
      params: { resourceGroupName, circuitName },
    });
  }

  private async send<T>(method: string, path: string, options: SendOptions = {}): Promise<T> {
    const params: Record<string, string | undefined> = { ...options.params };
    if (options.subscriptionId !== undefined && options.subscriptionId !== "") {
      params.subscriptionId = options.subscriptionId;
    }
    const url = this.buildUrl(this.resolvePath(path, params), {
      "api-version": this.apiVersion,
      ...options.query,
    });
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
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
