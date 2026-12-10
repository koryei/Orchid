/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Scale Unit Node API
 * (`apisguru-apis-azure.com-azsadmin-scaleunitnode-2016-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnitNodes";
const NODE_PATH = `${COLLECTION_PATH}/{scaleUnitNode}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "ScaleUnitNodes_List" },
  { method: "GET", path: NODE_PATH, operationId: "ScaleUnitNodes_Get" },
  { method: "POST", path: `${NODE_PATH}/PowerOff`, operationId: "ScaleUnitNodes_PowerOff" },
  { method: "POST", path: `${NODE_PATH}/PowerOn`, operationId: "ScaleUnitNodes_PowerOn" },
  { method: "POST", path: `${NODE_PATH}/Repair`, operationId: "ScaleUnitNodes_Repair" },
  { method: "POST", path: `${NODE_PATH}/Shutdown`, operationId: "ScaleUnitNodes_Shutdown" },
  {
    method: "POST",
    path: `${NODE_PATH}/StartMaintenanceMode`,
    operationId: "ScaleUnitNodes_StartMaintenanceMode",
  },
  {
    method: "POST",
    path: `${NODE_PATH}/StopMaintenanceMode`,
    operationId: "ScaleUnitNodes_StopMaintenanceMode",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base Azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Capacity information for a physical machine. */
export interface ScaleUnitNodeCapacity {
  /** Number of CPU cores. */
  readonly cores?: number;
  /** Memory in gigabytes. */
  readonly memoryGB?: number;
}

/** Holds all properties related to a scale unit node. */
export interface ScaleUnitNodeModel {
  /** BIOS version of the physical machine. */
  readonly biosVersion?: string;
  /** BMC address of the physical machine. */
  readonly bmcAddress?: string;
  /** Value indicating whether the node can be powered off. */
  readonly canPowerOff?: boolean;
  /** Capacity information for the physical machine. */
  readonly capacity?: ScaleUnitNodeCapacity;
  /** Model of the physical machine. */
  readonly model?: string;
  /** Power state of the physical machine. */
  readonly powerState?: "Stopped" | "Starting" | "Running" | "Stopping";
  /** Cluster name of the physical machine. */
  readonly scaleUnitName?: string;
  /** Status of the physical machine. */
  readonly scaleUnitNodeStatus?: "Running" | "Maintenance" | "Stopped";
  /** URI of the corresponding cluster. */
  readonly scaleUnitUri?: string;
  /** Serial number of the physical machine. */
  readonly serialNumber?: string;
  /** Vendor of the physical machine. */
  readonly vendor?: string;
}

/** The physical server in a cluster. */
export interface ScaleUnitNode extends Resource {
  readonly properties?: ScaleUnitNodeModel;
}

/** A pageable list of scale unit nodes. */
export interface ScaleUnitNodeList {
  /** The URI to the next page. */
  readonly nextLink?: string;
  /** List of scale unit nodes. */
  readonly value?: readonly ScaleUnitNode[];
}

/** Description of a bare metal node used for ScaleOut operations. */
export interface BareMetalNodeDescription {
  /** BIOS version of the physical machine. */
  readonly biosVersion?: string;
  /** BMC address of the physical machine. */
  readonly bmcIpv4Address?: string;
  /** Name of the cluster. */
  readonly clusterName?: string;
  /** Name of the computer. */
  readonly computerName?: string;
  /** MAC address of the bare metal node. */
  readonly macAddress?: string;
  /** Model of the physical machine. */
  readonly model?: string;
  /** Serial number of the physical machine. */
  readonly serialNumber?: string;
  /** Vendor of the physical machine. */
  readonly vendor?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2016-05-01`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
  /** Resource group name used by templated Azure resource paths. */
  resourceGroupName?: string;
  /** Fabric location used by templated Azure resource paths. */
  location?: string;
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

/** Path parameters shared by every scale unit node operation. */
export interface ScaleUnitNodePathParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId?: string;
  /** Name of the resource group. */
  resourceGroupName?: string;
  /** Location of the resource. */
  location?: string;
  /** Client API version. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.scaleUnitNodesList}. */
export interface ScaleUnitNodesListParams extends ScaleUnitNodePathParams {
  /** OData filter parameter. */
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.scaleUnitNodesGet}. */
export interface ScaleUnitNodesGetParams extends ScaleUnitNodePathParams {
  /** Name of the scale unit node. */
  scaleUnitNode: string;
}

/** Parameters accepted by the node action operations. */
export interface ScaleUnitNodesActionParams extends ScaleUnitNodesGetParams {}

/** Parameters accepted by {@link OrchidClient.scaleUnitNodesRepair}. */
export interface ScaleUnitNodesRepairParams extends ScaleUnitNodesGetParams {
  /** Description of the node to repair. */
  body: BareMetalNodeDescription;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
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
 * Typed client for the Azure Stack Admin Scale Unit Node API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId, resourceGroupName: "System.local", location: "local" });
 * const nodes = await client.scaleUnitNodesList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly location: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.location = options.location;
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

  /** Render the collection path shared by every operation. */
  private collectionPath(params: ScaleUnitNodePathParams): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    const resourceGroupName = params.resourceGroupName ?? this.resourceGroupName;
    const location = params.location ?? this.location;
    return [
      "/subscriptions",
      segment(subscriptionId ?? "", "subscriptionId"),
      "resourceGroups",
      segment(resourceGroupName ?? "", "resourceGroupName"),
      "providers/Microsoft.Fabric.Admin/fabricLocations",
      segment(location ?? "", "location"),
      "scaleUnitNodes",
    ].join("/");
  }

  /** Render the item path for a single scale unit node. */
  private nodePath(params: ScaleUnitNodesGetParams): string {
    return `${this.collectionPath(params)}/${segment(params.scaleUnitNode, "scaleUnitNode")}`;
  }

  /**
   * `GET .../scaleUnitNodes` — returns a list of all scale unit nodes in a location.
   */
  async scaleUnitNodesList(
    params: ScaleUnitNodesListParams = {},
    options: RequestOptions = {}
  ): Promise<ScaleUnitNodeList> {
    return this.request<ScaleUnitNodeList>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  /**
   * `GET .../scaleUnitNodes/{scaleUnitNode}` — returns the requested scale unit node.
   */
  async scaleUnitNodesGet(
    params: ScaleUnitNodesGetParams,
    options: RequestOptions = {}
  ): Promise<ScaleUnitNode> {
    return this.request<ScaleUnitNode>(
      "GET",
      this.nodePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../scaleUnitNodes/{scaleUnitNode}/PowerOff` — powers off a scale unit node. */
  async scaleUnitNodesPowerOff(
    params: ScaleUnitNodesActionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.action(params, "PowerOff", options);
  }

  /** `POST .../scaleUnitNodes/{scaleUnitNode}/PowerOn` — powers on a scale unit node. */
  async scaleUnitNodesPowerOn(
    params: ScaleUnitNodesActionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.action(params, "PowerOn", options);
  }

  /** `POST .../scaleUnitNodes/{scaleUnitNode}/Shutdown` — shuts down a scale unit node. */
  async scaleUnitNodesShutdown(
    params: ScaleUnitNodesActionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.action(params, "Shutdown", options);
  }

  /** `POST .../scaleUnitNodes/{scaleUnitNode}/StartMaintenanceMode` — starts maintenance mode. */
  async scaleUnitNodesStartMaintenanceMode(
    params: ScaleUnitNodesActionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.action(params, "StartMaintenanceMode", options);
  }

  /** `POST .../scaleUnitNodes/{scaleUnitNode}/StopMaintenanceMode` — stops maintenance mode. */
  async scaleUnitNodesStopMaintenanceMode(
    params: ScaleUnitNodesActionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.action(params, "StopMaintenanceMode", options);
  }

  /** `POST .../scaleUnitNodes/{scaleUnitNode}/Repair` — repairs a node of the cluster. */
  async scaleUnitNodesRepair(
    params: ScaleUnitNodesRepairParams,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.action(params, "Repair", options, params.body);
  }

  private async action(
    params: ScaleUnitNodesGetParams,
    actionName: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.nodePath(params)}/${actionName}`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
