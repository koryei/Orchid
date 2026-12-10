/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Scale Unit API
 * (`apisguru-apis-azure.com-azsadmin-scaleunit-2016-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Base path of the scale unit collection. */
const SCALE_UNIT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SCALE_UNIT_PATH, operationId: "ScaleUnits_List" },
  { method: "GET", path: `${SCALE_UNIT_PATH}/{scaleUnit}`, operationId: "ScaleUnits_Get" },
  {
    method: "POST",
    path: `${SCALE_UNIT_PATH}/{scaleUnit}/createFromJson`,
    operationId: "ScaleUnits_CreateFromJson",
  },
  {
    method: "POST",
    path: `${SCALE_UNIT_PATH}/{scaleUnit}/scaleOut`,
    operationId: "ScaleUnits_ScaleOut",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Decoded JSON payload. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Base Azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Type of cluster backing a scale unit. */
export type ScaleUnitType = "Unknown" | "ComputeOnly" | "StorageOnly" | "HyperConverged";

/** Current state of the cluster backing a scale unit. */
export type ScaleUnitState = "Unknown" | "Creating" | "Running" | "Upgrading" | "Deleting";

/** Capacity information for a physical machine. */
export interface ScaleUnitCapacity {
  /** The number of CPU cores for the physical machine. */
  readonly cores?: number;
  /** The memory for the physical machine. */
  readonly memoryGB?: number;
}

/** Properties of a scale unit. */
export interface ScaleUnitModel {
  /** Denotes if more than one node in cluster. */
  readonly isMultiNode?: boolean;
  /** Fault domain name of the cluster. */
  readonly logicalFaultDomain?: number;
  /** Model of the servers in the cluster. */
  readonly model?: string;
  /** List of nodes in the server. */
  readonly nodes?: readonly string[];
  /** Type of cluster. */
  readonly scaleUnitType?: ScaleUnitType;
  /** Current state of the cluster. */
  readonly state?: ScaleUnitState;
  /** The capacity information for the cluster. */
  readonly totalCapacity?: ScaleUnitCapacity;
}

/** Represents a cluster of hosts backed by failover cluster manager. */
export interface ScaleUnit extends Resource {
  readonly properties?: ScaleUnitModel;
}

/** A pageable list of scale units. */
export interface ScaleUnitList {
  /** URI to the next page. */
  readonly nextLink?: string;
  /** List of scale units. */
  readonly value?: readonly ScaleUnit[];
}

/** A definition of the network received from a new cluster operation. */
export interface NetworkDefinitionParameter {
  /** The subnet IP mask, e.g. `10.0.0.0/25`. */
  readonly subnet?: readonly string[];
  /** The Vlan ID of the subnet. */
  readonly vlanId?: readonly string[];
}

/** Description of a bare metal node used for scale unit scale out operations. */
export interface DeploymentJsonPhysicalNodeParameters {
  /** BMC address of the physical machine. */
  readonly bmcIpAddress?: string;
  /** Computer name of the physical machine. */
  readonly name?: string;
}

/** Input data that allows for creating a new scale unit. */
export interface CreateFromJsonScaleUnitParametersList {
  /** Cluster name for the new scale unit. */
  readonly clusterName?: string;
  /** Infrastructure network definition. */
  readonly infrastructureNetwork?: NetworkDefinitionParameter;
  /** The network QOS priority setting. */
  readonly netQosPriority?: number;
  /** List of nodes in the scale unit. */
  readonly physicalNodes?: readonly DeploymentJsonPhysicalNodeParameters[];
  /** The software ASN for the cluster's rack. */
  readonly softwareBgpAsn?: string;
  /** Storage network definition. */
  readonly storageNetwork?: NetworkDefinitionParameter;
  /** The ASN for the cluster's rack TOR. */
  readonly torSwitchBgpAsn?: string;
  /** The list of IP addresses used for TOR communication. */
  readonly torSwitchBgpPeerIp?: readonly string[];
}

/** Input data that allows for adding a scale unit node. */
export interface ScaleOutScaleUnitParameters {
  /** BMC address of the physical machine. */
  readonly bmcIpv4Address?: string;
  /** Computer name of the physical machine. */
  readonly computerName?: string;
}

/** A list of input data that allows for adding a set of scale unit nodes. */
export interface ScaleOutScaleUnitParametersList {
  /** Wait for storage to converge before returning. */
  readonly awaitStorageConvergence?: boolean;
  /** List of nodes in the scale unit. */
  readonly nodeList?: readonly ScaleOutScaleUnitParameters[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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

/** Shared path parameters of every operation. */
export interface ScaleUnitPathParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId?: string;
  /** Name of the resource group. */
  resourceGroupName?: string;
  /** Location of the resource. */
  location?: string;
  /** Client API version. */
  apiVersion?: string;
}

/** Parameters accepted by {@link OrchidClient.scaleUnitsList}. */
export interface ScaleUnitsListParams extends ScaleUnitPathParams {
  /** OData filter parameter. */
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.scaleUnitsGet}. */
export interface ScaleUnitsGetParams extends ScaleUnitPathParams {
  /** Name of the scale unit. */
  scaleUnit: string;
}

/** Parameters accepted by {@link OrchidClient.scaleUnitsCreateFromJson}. */
export interface ScaleUnitsCreateFromJsonParams extends ScaleUnitPathParams {
  /** Name of the scale unit. */
  scaleUnit: string;
  /** Input data that allows for creating the new scale unit. */
  body: CreateFromJsonScaleUnitParametersList;
}

/** Parameters accepted by {@link OrchidClient.scaleUnitsScaleOut}. */
export interface ScaleUnitsScaleOutParams extends ScaleUnitPathParams {
  /** Name of the scale unit. */
  scaleUnit: string;
  /** Input data that allows for adding a set of scale unit nodes. */
  body: ScaleOutScaleUnitParametersList;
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
 * Typed client for the Azure Stack Admin Scale Unit API.
 *
 * @example
 * const client = new OrchidClient({ accessToken, subscriptionId, resourceGroupName: "System.local", location: "local" });
 * const units = await client.scaleUnitsList();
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

  /** Render the collection path shared by every operation. */
  private collectionPath(params: ScaleUnitPathParams): string {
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
      "scaleUnits",
    ].join("/");
  }

  /** Render the item path of a single scale unit. */
  private itemPath(params: ScaleUnitGetPath): string {
    return `${this.collectionPath(params)}/${segment(params.scaleUnit, "scaleUnit")}`;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits`
   * — returns a list of all scale units at a location.
   */
  async scaleUnitsList(
    params: ScaleUnitsListParams = {},
    options: RequestOptions = {}
  ): Promise<ScaleUnitList> {
    return this.request<ScaleUnitList>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}`
   * — returns the requested scale unit.
   */
  async scaleUnitsGet(
    params: ScaleUnitsGetParams,
    options: RequestOptions = {}
  ): Promise<ScaleUnit> {
    return this.request<ScaleUnit>(
      "GET",
      this.itemPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/createFromJson`
   * — adds a new scale unit (long running operation).
   */
  async scaleUnitsCreateFromJson(
    params: ScaleUnitsCreateFromJsonParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "POST",
      `${this.itemPath(params)}/createFromJson`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits/{scaleUnit}/scaleOut`
   * — scales out a scale unit (long running operation).
   */
  async scaleUnitsScaleOut(
    params: ScaleUnitsScaleOutParams,
    options: RequestOptions = {}
  ): Promise<JsonValue | undefined> {
    return this.request<JsonValue | undefined>(
      "POST",
      `${this.itemPath(params)}/scaleOut`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

/** Item path parameters shared by the get/create/scaleOut operations. */
interface ScaleUnitGetPath extends ScaleUnitPathParams {
  readonly scaleUnit: string;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
