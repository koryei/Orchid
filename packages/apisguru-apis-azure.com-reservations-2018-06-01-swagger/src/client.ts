/**
 * Zero-dependency TypeScript SDK for the Azure Reservation API (2018-06-01).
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
    path: "/providers/Microsoft.Capacity/operations",
    operationId: "Operation_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders",
    operationId: "ReservationOrder_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}",
    operationId: "ReservationOrder_Get",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge",
    operationId: "Reservation_Merge",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations",
    operationId: "Reservation_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
    operationId: "Reservation_Get",
  },
  {
    method: "PATCH",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}",
    operationId: "Reservation_Update",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions",
    operationId: "Reservation_ListRevisions",
  },
  {
    method: "POST",
    path: "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split",
    operationId: "Reservation_Split",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations",
    operationId: "GetAppliedReservationList",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs",
    operationId: "GetCatalog",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Represent the term of Reservation. */
export type ReservationTerm = "P1Y" | "P3Y";

/** Type of the Applied Scope. */
export type AppliedScopeType = "Single" | "Shared";

/** Allows reservation discount to be applied across skus within the same Autofit group. */
export type InstanceFlexibility = "On" | "Off" | "NotSupported";

/** The type of the resource that is being reserved. */
export type ReservedResourceType = "VirtualMachines" | "SqlDatabases" | "SuseLinux" | "CosmosDb" | "RedHat";

/** Status code of a reservation. */
export type ReservationStatusCode =
  | "None"
  | "Pending"
  | "Active"
  | "PurchaseError"
  | "PaymentInstrumentError"
  | "Split"
  | "Merged"
  | "Expired"
  | "Succeeded";

/** Error code reported by the reservation resource provider. */
export type ErrorResponseCode = string;

/** Display information of an operation. */
export interface OperationDisplay {
  readonly provider?: string;
  readonly resource?: string;
  readonly operation?: string;
  readonly description?: string;
}

/** One operation exposed by the resource provider. */
export interface OperationResponse {
  readonly name?: string;
  readonly display?: OperationDisplay;
  readonly origin?: string;
}

/** Paged list of operations. */
export interface OperationList {
  readonly value?: readonly OperationResponse[];
  readonly nextLink?: string;
}

/** Detailed error information. */
export interface ExtendedErrorInfo {
  readonly code?: ErrorResponseCode;
  readonly message?: string;
}

/** Error envelope returned by the resource provider. */
export interface ErrorEnvelope {
  readonly error?: ExtendedErrorInfo;
}

/** Extended status of a reservation. */
export interface ExtendedStatusInfo {
  readonly statusCode?: ReservationStatusCode;
  readonly message?: string;
}

/** SKU name of a reservation. */
export interface SkuName {
  readonly name?: string;
}

/** Merge properties of a reservation. */
export interface ReservationMergeProperties {
  readonly mergeDestination?: string;
  readonly mergeSources?: readonly string[];
}

/** Split properties of a reservation. */
export interface ReservationSplitProperties {
  readonly splitDestinations?: readonly string[];
  readonly splitSource?: string;
}

/** List of the subscriptions that the benefit will be applied to. */
export type AppliedScopes = readonly string[];

/** Properties of a reservation. */
export interface ReservationProperties {
  readonly reservedResourceType?: ReservedResourceType;
  readonly quantity?: number;
  readonly provisioningState?: string;
  readonly displayName?: string;
  readonly appliedScopes?: AppliedScopes;
  readonly appliedScopeType?: AppliedScopeType;
  readonly instanceFlexibility?: InstanceFlexibility;
  readonly mergeProperties?: ReservationMergeProperties;
  readonly splitProperties?: ReservationSplitProperties;
  readonly extendedStatusInfo?: ExtendedStatusInfo;
  readonly expiryDate?: string;
  readonly skuDescription?: string;
  readonly effectiveDateTime?: string;
  readonly lastUpdatedDateTime?: string;
}

/** A reservation resource. */
export interface ReservationResponse {
  readonly location?: string;
  readonly etag?: number;
  readonly id?: string;
  readonly name?: string;
  readonly sku?: SkuName;
  readonly properties?: ReservationProperties;
  readonly type?: string;
}

/** Paged list of reservations. */
export interface ReservationList {
  readonly value?: readonly ReservationResponse[];
  readonly nextLink?: string;
}

/** Properties of a reservation order. */
export interface ReservationOrderProperties {
  readonly displayName?: string;
  readonly requestDateTime?: string;
  readonly createdDateTime?: string;
  readonly expiryDate?: string;
  readonly originalQuantity?: number;
  readonly term?: ReservationTerm;
  readonly provisioningState?: string;
  readonly reservations?: readonly ReservationResponse[];
}

/** A reservation order resource. */
export interface ReservationOrderResponse {
  readonly etag?: number;
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ReservationOrderProperties;
  readonly type?: string;
}

/** Paged list of reservation orders. */
export interface ReservationOrderList {
  readonly value?: readonly ReservationOrderResponse[];
  readonly nextLink?: string;
}

/** Request body used to merge reservations. */
export interface MergeRequest {
  readonly properties?: {
    readonly sources?: readonly string[];
  };
}

/** Request body used to split a reservation. */
export interface SplitRequest {
  readonly properties?: {
    readonly quantities?: readonly number[];
    readonly reservationId?: string;
  };
}

/** Request body used to patch a reservation. */
export interface PatchRequest {
  readonly properties?: {
    readonly appliedScopeType?: AppliedScopeType;
    readonly appliedScopes?: AppliedScopes;
    readonly instanceFlexibility?: InstanceFlexibility;
    readonly name?: string;
  };
}

/** Paged list of reservation order ids applied to a subscription. */
export interface AppliedReservationList {
  readonly value?: readonly string[];
  readonly nextLink?: string;
}

/** Applied reservations of a subscription. */
export interface AppliedReservations {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly reservationOrderIds?: AppliedReservationList;
  };
}

/** One SKU property of a catalog entry. */
export interface SkuProperty {
  readonly name?: string;
  readonly value?: string;
}

/** Restriction applied to a catalog entry. */
export interface SkuRestriction {
  readonly type?: string;
  readonly values?: readonly string[];
  readonly reasonCode?: string;
}

/** Catalog entry describing a purchasable reservation SKU. */
export interface Catalog {
  readonly resourceType?: string;
  readonly name?: string;
  readonly terms?: readonly ReservationTerm[];
  readonly locations?: readonly string[];
  readonly skuProperties?: readonly SkuProperty[];
  readonly restrictions?: readonly SkuRestriction[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Subscription id substituted into `{subscriptionId}` path templates. */
  subscriptionId?: string;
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  /** Overrides the client subscription id for this call. */
  readonly subscriptionId?: string;
}

/** Parameters identifying one reservation order. */
export interface ReservationOrderParams {
  readonly reservationOrderId: string;
}

/** Parameters identifying one reservation. */
export interface ReservationParams extends ReservationOrderParams {
  readonly reservationId: string;
}

/** Parameters for the catalog lookup. */
export interface CatalogParams {
  readonly reservedResourceType: string;
  readonly location?: string;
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
const DEFAULT_API_VERSION = "2018-06-01";
const PROVIDER_PATH = "/providers/Microsoft.Capacity";
const ORDER_PATH = `${PROVIDER_PATH}/reservationOrders/{reservationOrderId}`;
const RESERVATION_PATH = `${ORDER_PATH}/reservations/{reservationId}`;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw === "" || raw === "." || raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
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
 * Typed client for the Azure Reservation API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const orders = await client.listReservationOrders();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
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
      const value = pathParams[key] === undefined && key === "subscriptionId" ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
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

  /** `GET /providers/Microsoft.Capacity/operations` — list all operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationList> {
    return this.request<OperationList>("GET", `${PROVIDER_PATH}/operations`, {}, undefined, options);
  }

  /** `GET /providers/Microsoft.Capacity/reservationOrders` — list reservation orders. */
  async listReservationOrders(options: RequestOptions = {}): Promise<ReservationOrderList> {
    return this.request<ReservationOrderList>("GET", `${PROVIDER_PATH}/reservationOrders`, {}, undefined, options);
  }

  /** `GET .../reservationOrders/{reservationOrderId}` — get one reservation order. */
  async getReservationOrder(
    params: ReservationOrderParams,
    options: RequestOptions = {}
  ): Promise<ReservationOrderResponse> {
    return this.request<ReservationOrderResponse>("GET", ORDER_PATH, { ...params }, undefined, options);
  }

  /** `POST .../reservationOrders/{reservationOrderId}/merge` — merge reservations (long running). */
  async mergeReservations(
    params: ReservationOrderParams,
    body: MergeRequest,
    options: RequestOptions = {}
  ): Promise<readonly ReservationResponse[]> {
    return this.request<readonly ReservationResponse[]>("POST", `${ORDER_PATH}/merge`, { ...params }, body, options);
  }

  /** `GET .../reservationOrders/{reservationOrderId}/reservations` — list reservations in an order. */
  async listReservations(params: ReservationOrderParams, options: RequestOptions = {}): Promise<ReservationList> {
    return this.request<ReservationList>("GET", `${ORDER_PATH}/reservations`, { ...params }, undefined, options);
  }

  /** `GET .../reservations/{reservationId}` — get one reservation. */
  async getReservation(params: ReservationParams, options: RequestOptions = {}): Promise<ReservationResponse> {
    return this.request<ReservationResponse>("GET", RESERVATION_PATH, { ...params }, undefined, options);
  }

  /** `PATCH .../reservations/{reservationId}` — update applied scopes (long running). */
  async updateReservation(
    params: ReservationParams,
    body: PatchRequest,
    options: RequestOptions = {}
  ): Promise<ReservationResponse> {
    return this.request<ReservationResponse>("PATCH", RESERVATION_PATH, { ...params }, body, options);
  }

  /** `GET .../reservations/{reservationId}/revisions` — list reservation revisions. */
  async listReservationRevisions(params: ReservationParams, options: RequestOptions = {}): Promise<ReservationList> {
    return this.request<ReservationList>("GET", `${RESERVATION_PATH}/revisions`, { ...params }, undefined, options);
  }

  /** `POST .../reservationOrders/{reservationOrderId}/split` — split a reservation (long running). */
  async splitReservation(
    params: ReservationOrderParams,
    body: SplitRequest,
    options: RequestOptions = {}
  ): Promise<readonly ReservationResponse[]> {
    return this.request<readonly ReservationResponse[]>("POST", `${ORDER_PATH}/split`, { ...params }, body, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations`. */
  async getAppliedReservationList(options: RequestOptions = {}): Promise<AppliedReservations> {
    return this.request<AppliedReservations>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs` — available SKUs. */
  async getCatalog(params: CatalogParams, options: RequestOptions = {}): Promise<readonly Catalog[]> {
    return this.request<readonly Catalog[]>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs",
      {},
      undefined,
      options,
      { reservedResourceType: params.reservedResourceType, location: params.location }
    );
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
    body: unknown,
    options: RequestOptions,
    extraQuery: Record<string, QueryValue> = {}
  ): Promise<T> {
    const effectivePathParams: Record<string, PathValue> =
      options.subscriptionId === undefined ? pathParams : { ...pathParams, subscriptionId: options.subscriptionId };
    const url = this.buildUrl(pathTemplate, effectivePathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
      ...extraQuery,
    });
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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
