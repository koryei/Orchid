/**
 * Zero-dependency TypeScript SDK for the Azure Reservation API
 * (`apisguru-apis-azure.com-reservations-2017-11-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.Capacity/operations", operationId: "Operation_List" },
  { method: "GET", path: "/providers/Microsoft.Capacity/reservationOrders", operationId: "ReservationOrder_List" },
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

/** Arbitrary JSON payload decoded from a response body. */
export type Json = unknown;

/** Kind of resource provider reserved. */
export type ReservationKind = "Microsoft.Compute";

/** Type of the applied scope. */
export type AppliedScopeType = "Single" | "Shared";

/** Current state of a reservation. */
export type ProvisioningState =
  | "Creating"
  | "PendingResourceHold"
  | "ConfirmedResourceHold"
  | "PendingBilling"
  | "ConfirmedBilling"
  | "Created"
  | "Succeeded"
  | "Cancelled"
  | "Expired"
  | "BillingFailed"
  | "Failed"
  | "Split"
  | "Merged";

/** Term of a reservation. */
export type ReservationTerm = "P1Y" | "P3Y";

/** Merge bookkeeping of a reservation. */
export interface ReservationMergeProperties {
  readonly mergeDestination?: string;
  readonly mergeSources?: readonly string[];
}

/** Split bookkeeping of a reservation. */
export interface ReservationSplitProperties {
  readonly splitDestinations?: readonly string[];
  readonly splitSource?: string;
}

/** Detailed status information for a reservation. */
export interface ExtendedStatusInfo {
  readonly message?: string;
  readonly statusCode?: string;
}

/** Mutable properties of a reservation. */
export interface ReservationProperties {
  readonly appliedScopeType?: AppliedScopeType;
  readonly appliedScopes?: readonly string[];
  readonly displayName?: string;
  readonly effectiveDateTime?: string;
  readonly expiryDate?: string;
  readonly extendedStatusInfo?: ExtendedStatusInfo;
  readonly lastUpdatedDateTime?: string;
  readonly mergeProperties?: ReservationMergeProperties;
  readonly provisioningState?: ProvisioningState;
  readonly quantity?: number;
  readonly splitProperties?: ReservationSplitProperties;
}

/** A reservation resource. */
export interface ReservationResponse {
  readonly etag?: number;
  readonly id?: string;
  readonly kind?: ReservationKind;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: ReservationProperties;
  readonly sku?: { readonly name?: string };
  readonly type?: string;
}

/** Paged list of reservations. */
export interface ReservationList {
  readonly nextLink?: string;
  readonly value?: readonly ReservationResponse[];
}

/** Properties of a reservation order. */
export interface ReservationOrderProperties {
  readonly createdDateTime?: string;
  readonly displayName?: string;
  readonly expiryDate?: string;
  readonly originalQuantity?: number;
  readonly provisioningState?: ProvisioningState;
  readonly requestDateTime?: string;
  readonly reservations?: readonly ReservationResponse[];
  readonly term?: ReservationTerm;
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
  readonly nextLink?: string;
  readonly value?: readonly ReservationOrderResponse[];
}

/** Display metadata of an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A single ARM operation. */
export interface OperationResponse {
  readonly display?: OperationDisplay;
  readonly name?: string;
  readonly origin?: string;
}

/** Paged list of operations. */
export interface OperationList {
  readonly nextLink?: string;
  readonly value?: readonly OperationResponse[];
}

/** A purchasable reservation SKU. */
export interface Catalog {
  readonly capabilities?: readonly { readonly name?: string; readonly value?: string }[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly {
    readonly reasonCode?: string;
    readonly type?: string;
    readonly values?: readonly string[];
  }[];
  readonly size?: string;
  readonly terms?: readonly ReservationTerm[];
  readonly tier?: string;
}

/** Reservation order ids applied to a subscription. */
export interface AppliedReservationList {
  readonly nextLink?: string;
  readonly value?: readonly string[];
}

/** Applied reservations of a subscription. */
export interface AppliedReservations {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: { readonly reservationOrderIds?: AppliedReservationList };
  readonly type?: string;
}

/** Error payload returned by ARM. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Request body of `POST .../merge`. */
export interface MergeRequest {
  readonly properties?: { readonly sources?: readonly string[] };
}

/** Request body of `PATCH .../reservations/{reservationId}`. */
export interface PatchRequest {
  readonly properties?: {
    readonly appliedScopeType?: AppliedScopeType;
    readonly appliedScopes?: readonly string[];
  };
}

/** Request body of `POST .../split`. */
export interface SplitRequest {
  readonly properties?: {
    readonly quantities?: readonly number[];
    readonly reservationId?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** `api-version` query value, defaults to `2017-11-01`. */
  apiVersion?: string;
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

/** Per-call query overrides. */
export interface CallOptions extends RequestOptions {
  apiVersion?: string;
  query?: Record<string, QueryValue>;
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
const DEFAULT_API_VERSION = "2017-11-01";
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

/** Substitute `{param}` placeholders with URL-encoded values. */
export function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Reservation API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const orders = await client.reservationOrderList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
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

  /** `GET /providers/Microsoft.Capacity/operations` — list all operations. */
  async operationList(options: CallOptions = {}): Promise<OperationList> {
    return this.request<OperationList>("GET", "/providers/Microsoft.Capacity/operations", options);
  }

  /** `GET /providers/Microsoft.Capacity/reservationOrders` — list reservation orders. */
  async reservationOrderList(options: CallOptions = {}): Promise<ReservationOrderList> {
    return this.request<ReservationOrderList>("GET", "/providers/Microsoft.Capacity/reservationOrders", options);
  }

  /** `GET /providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}`. */
  async reservationOrderGet(reservationOrderId: string, options: CallOptions = {}): Promise<ReservationOrderResponse> {
    return this.request<ReservationOrderResponse>(
      "GET",
      fillPath("/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}", { reservationOrderId }),
      options
    );
  }

  /** `POST .../reservationOrders/{reservationOrderId}/merge` — merge reservations. */
  async reservationMerge(
    reservationOrderId: string,
    body: MergeRequest,
    options: CallOptions = {}
  ): Promise<readonly ReservationResponse[]> {
    return this.request<readonly ReservationResponse[]>(
      "POST",
      fillPath("/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/merge", { reservationOrderId }),
      options,
      body
    );
  }

  /** `GET .../reservationOrders/{reservationOrderId}/reservations`. */
  async reservationList(reservationOrderId: string, options: CallOptions = {}): Promise<ReservationList> {
    return this.request<ReservationList>(
      "GET",
      fillPath("/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations", {
        reservationOrderId,
      }),
      options
    );
  }

  /** `GET .../reservations/{reservationId}` — reservation details. */
  async reservationGet(
    reservationOrderId: string,
    reservationId: string,
    options: CallOptions = {}
  ): Promise<ReservationResponse> {
    return this.request<ReservationResponse>(
      "GET",
      fillPath("/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}", {
        reservationOrderId,
        reservationId,
      }),
      options
    );
  }

  /** `PATCH .../reservations/{reservationId}` — update applied scopes. */
  async reservationUpdate(
    reservationOrderId: string,
    reservationId: string,
    body: PatchRequest,
    options: CallOptions = {}
  ): Promise<ReservationResponse> {
    return this.request<ReservationResponse>(
      "PATCH",
      fillPath("/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}", {
        reservationOrderId,
        reservationId,
      }),
      options,
      body
    );
  }

  /** `GET .../reservations/{reservationId}/revisions` — list revisions. */
  async reservationListRevisions(
    reservationOrderId: string,
    reservationId: string,
    options: CallOptions = {}
  ): Promise<ReservationList> {
    return this.request<ReservationList>(
      "GET",
      fillPath(
        "/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/reservations/{reservationId}/revisions",
        { reservationOrderId, reservationId }
      ),
      options
    );
  }

  /** `POST .../reservationOrders/{reservationOrderId}/split` — split a reservation. */
  async reservationSplit(
    reservationOrderId: string,
    body: SplitRequest,
    options: CallOptions = {}
  ): Promise<readonly ReservationResponse[]> {
    return this.request<readonly ReservationResponse[]>(
      "POST",
      fillPath("/providers/Microsoft.Capacity/reservationOrders/{reservationOrderId}/split", { reservationOrderId }),
      options,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations`. */
  async appliedReservationList(subscriptionId: string, options: CallOptions = {}): Promise<AppliedReservations> {
    return this.request<AppliedReservations>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/appliedReservations", { subscriptionId }),
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs`. */
  async catalog(subscriptionId: string, options: CallOptions = {}): Promise<readonly Catalog[]> {
    return this.request<readonly Catalog[]>(
      "GET",
      fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Capacity/catalogs", { subscriptionId }),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    options: CallOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...options.query });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: payload,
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
