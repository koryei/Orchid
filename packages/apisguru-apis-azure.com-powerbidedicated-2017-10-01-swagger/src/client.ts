/**
 * Zero-dependency TypeScript SDK for the Azure Power BI Dedicated Web API
 * (`apisguru-apis-azure.com-powerbidedicated-2017-10-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.PowerBIDedicated/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/capacities",
    operationId: "Capacities_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/locations/{location}/checkNameAvailability",
    operationId: "Capacities_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/skus",
    operationId: "Capacities_ListSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities",
    operationId: "Capacities_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}",
    operationId: "Capacities_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}",
    operationId: "Capacities_GetDetails",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}",
    operationId: "Capacities_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}",
    operationId: "Capacities_Create",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}/resume",
    operationId: "Capacities_Resume",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}/skus",
    operationId: "Capacities_ListSkusForCapacity",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities/{dedicatedCapacityName}/suspend",
    operationId: "Capacities_Suspend",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Lifecycle state of a Power BI Dedicated resource. */
export type CapacityState =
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

/** Azure pricing tier of a Power BI Dedicated SKU. */
export type SkuTier = "PBIE_Azure";

/** Represents the SKU name and Azure pricing tier for a Power BI Dedicated resource. */
export interface ResourceSku {
  readonly name: string;
  readonly tier?: SkuTier;
}

/** An array of administrator user identities. */
export interface DedicatedCapacityAdministrators {
  readonly members?: readonly string[];
}

/** A set of mutable Dedicated capacity resource properties. */
export interface DedicatedCapacityMutableProperties {
  readonly administration?: DedicatedCapacityAdministrators;
}

/** Properties of a Dedicated Capacity resource. */
export interface DedicatedCapacityProperties extends DedicatedCapacityMutableProperties {
  readonly provisioningState?: CapacityState;
  readonly state?: CapacityState;
}

/** Represents an instance of a PowerBI Dedicated resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly sku: ResourceSku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Represents an instance of a Dedicated Capacity resource. */
export interface DedicatedCapacity extends Resource {
  readonly properties?: DedicatedCapacityProperties;
}

/** An array of Dedicated capacities resources. */
export interface DedicatedCapacities {
  readonly value: readonly DedicatedCapacity[];
}

/** Provision request specification for updating a capacity. */
export interface DedicatedCapacityUpdateParameters {
  readonly properties?: DedicatedCapacityMutableProperties;
  readonly sku?: ResourceSku;
  readonly tags?: Record<string, string>;
}

/** Details of a capacity name request body. */
export interface CheckCapacityNameAvailabilityParameters {
  readonly name?: string;
  readonly type?: string;
}

/** The checking result of capacity name availability. */
export interface CheckCapacityNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Capacities REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result listing capacities. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** An object that represents SKU details for existing resources. */
export interface SkuDetailsForExistingResource {
  readonly sku?: ResourceSku;
}

/** An object that represents enumerating SKUs for existing resources. */
export interface SkuEnumerationForExistingResourceResult {
  readonly value?: readonly SkuDetailsForExistingResource[];
}

/** An object that represents enumerating SKUs for new resources. */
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

/** Subscription + resource group + capacity scoped parameters. */
export interface CapacityParams extends ResourceGroupParams {
  dedicatedCapacityName: string;
}

/** Subscription + location scoped parameters. */
export interface LocationParams {
  subscriptionId: string;
  location: string;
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

const OPERATIONS_PATH = "/providers/Microsoft.PowerBIDedicated/operations";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated";
const LOCATION_BASE = `${SUB_BASE}/locations/{location}`;
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated";
const CAPACITY_BASE = `${RG_BASE}/capacities/{dedicatedCapacityName}`;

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
 * Typed client for the Azure Power BI Dedicated Web API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const capacities = await client.capacitiesList(subscriptionId);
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

  /** `GET /providers/Microsoft.PowerBIDedicated/operations` — list available REST API operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, {}, options);
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/capacities` — list capacities. */
  async capacitiesList(subscriptionId: string, options: RequestOptions = {}): Promise<DedicatedCapacities> {
    return this.request<DedicatedCapacities>("GET", `${SUB_BASE}/capacities`, { subscriptionId }, {}, options);
  }

  /** `POST .../locations/{location}/checkNameAvailability` — check capacity name availability. */
  async capacitiesCheckNameAvailability(
    params: LocationParams,
    body: CheckCapacityNameAvailabilityParameters,
    options: RequestOptions = {}
  ): Promise<CheckCapacityNameAvailabilityResult> {
    return this.request<CheckCapacityNameAvailabilityResult>(
      "POST",
      `${LOCATION_BASE}/checkNameAvailability`,
      { subscriptionId: params.subscriptionId, location: params.location },
      {},
      options,
      body
    );
  }

  /** `GET .../subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated/skus` — eligible SKUs. */
  async capacitiesListSkus(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<SkuEnumerationForNewResourceResult> {
    return this.request<SkuEnumerationForNewResourceResult>("GET", `${SUB_BASE}/skus`, { subscriptionId }, {}, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated/capacities`. */
  async capacitiesListByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<DedicatedCapacities> {
    return this.request<DedicatedCapacities>(
      "GET",
      `${RG_BASE}/capacities`,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName },
      {},
      options
    );
  }

  /** `DELETE .../capacities/{dedicatedCapacityName}` — delete the specified capacity. */
  async capacitiesDelete(params: CapacityParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", CAPACITY_BASE, this.capacityPath(params), {}, options);
  }

  /** `GET .../capacities/{dedicatedCapacityName}` — details about the specified capacity. */
  async capacitiesGetDetails(params: CapacityParams, options: RequestOptions = {}): Promise<DedicatedCapacity> {
    return this.request<DedicatedCapacity>("GET", CAPACITY_BASE, this.capacityPath(params), {}, options);
  }

  /** `PATCH .../capacities/{dedicatedCapacityName}` — update the specified capacity. */
  async capacitiesUpdate(
    params: CapacityParams,
    body: DedicatedCapacityUpdateParameters,
    options: RequestOptions = {}
  ): Promise<DedicatedCapacity> {
    return this.request<DedicatedCapacity>(
      "PATCH",
      CAPACITY_BASE,
      this.capacityPath(params),
      {},
      options,
      body
    );
  }

  /** `PUT .../capacities/{dedicatedCapacityName}` — provision the specified capacity. */
  async capacitiesCreate(
    params: CapacityParams,
    body: DedicatedCapacity,
    options: RequestOptions = {}
  ): Promise<DedicatedCapacity> {
    return this.request<DedicatedCapacity>("PUT", CAPACITY_BASE, this.capacityPath(params), {}, options, body);
  }

  /** `POST .../capacities/{dedicatedCapacityName}/resume` — resume the capacity instance. */
  async capacitiesResume(params: CapacityParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${CAPACITY_BASE}/resume`, this.capacityPath(params), {}, options);
  }

  /** `GET .../capacities/{dedicatedCapacityName}/skus` — eligible SKUs for an existing capacity. */
  async capacitiesListSkusForCapacity(
    params: CapacityParams,
    options: RequestOptions = {}
  ): Promise<SkuEnumerationForExistingResourceResult> {
    return this.request<SkuEnumerationForExistingResourceResult>(
      "GET",
      `${CAPACITY_BASE}/skus`,
      this.capacityPath(params),
      {},
      options
    );
  }

  /** `POST .../capacities/{dedicatedCapacityName}/suspend` — suspend the capacity instance. */
  async capacitiesSuspend(params: CapacityParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("POST", `${CAPACITY_BASE}/suspend`, this.capacityPath(params), {}, options);
  }

  private capacityPath(params: CapacityParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      dedicatedCapacityName: params.dedicatedCapacityName,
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
