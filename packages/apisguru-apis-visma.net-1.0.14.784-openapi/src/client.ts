/**
 * Zero-dependency TypeScript SDK for the Visma.net ERP Sales Orders API
 * (`apisguru-apis-visma.net-1.0.14.784-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller supplied value passes through `./security` before it reaches a
 * request, and error messages never echo credentials.
 */

import {
  assertBounded,
  assertPathSegment,
  assertSafeKey,
  sanitizeHeaderValue,
  sanitizeMessage,
  type PayloadLimits,
} from "./security";
import { buildSameOriginUrl } from "./build-url.patch";
import type {
  Customer,
  CustomerLocation,
  EndpointSpec,
  FetchLike,
  InventoryItemAvailability,
  PagedResult,
  QueryValue,
  SalesOrder,
  SalesOrderCommission,
  SalesOrderDiscount,
  SalesOrderLine,
  SalesOrderList,
  SalesOrderRotRut,
  SalesOrderShipment,
  SalesOrderTax,
} from "./types";
import type {
  AddSalesOrderLinesCommand,
  NewSalesOrderCommand,
  PatchSalesOrderCommand,
  PatchSalesOrderLinesCommand,
} from "./commands";

export type {
  Customer,
  CustomerLocation,
  EndpointSpec,
  FetchLike,
  InventoryItemAvailability,
  PagedResult,
  QueryValue,
  SalesOrder,
  SalesOrderCommission,
  SalesOrderDiscount,
  SalesOrderLine,
  SalesOrderList,
  SalesOrderRotRut,
  SalesOrderRotRutDistribution,
  SalesOrderShipment,
  SalesOrderTax,
  WarehouseAvailability,
} from "./types";
export type {
  AddSalesOrderLinesCommand,
  NewSalesOrderCommand,
  NewSalesOrderLine,
  PatchSalesOrderCommand,
  PatchSalesOrderLine,
  PatchSalesOrderLinesCommand,
} from "./commands";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v3/Customers", operationId: "Customers_GetList_" },
  {
    method: "GET",
    path: "/api/v3/Customers/{customerId}/locations",
    operationId: "Customers_GetCustomerLocationList_customerIdlocations",
  },
  { method: "GET", path: "/api/v3/Inventory", operationId: "Inventory_GetList_" },
  { method: "GET", path: "/api/v3/SalesOrders", operationId: "SalesOrders_GetList_" },
  { method: "POST", path: "/api/v3/SalesOrders", operationId: "SalesOrders_CreateNewItem_" },
  { method: "GET", path: "/api/v3/SalesOrders/{type}", operationId: "SalesOrders_GetList_type" },
  { method: "DELETE", path: "/api/v3/SalesOrders/{type}/{orderId}", operationId: "SalesOrders_Delete_typeorderId" },
  { method: "GET", path: "/api/v3/SalesOrders/{type}/{orderId}", operationId: "SalesOrders_GetItemAsync_typeorderId" },
  { method: "PATCH", path: "/api/v3/SalesOrders/{type}/{orderId}", operationId: "SalesOrders_Patch_typeorderId" },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/commissions",
    operationId: "SalesOrders_GetItemCommissions_typeorderIdcommissions",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/discounts",
    operationId: "SalesOrders_GetItemDiscounts_typeorderIddiscounts",
  },
  {
    method: "DELETE",
    path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
    operationId: "SalesOrders_DeleteLines_typeorderIdlines",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
    operationId: "SalesOrders_GetItemLines_typeorderIdlines",
  },
  {
    method: "PATCH",
    path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
    operationId: "SalesOrders_PatchLines_typeorderIdlines",
  },
  {
    method: "POST",
    path: "/api/v3/SalesOrders/{type}/{orderId}/lines",
    operationId: "SalesOrders_AddLines_typeorderIdlines",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}",
    operationId: "SalesOrders_GetItemLine_typeorderIdlineslineId",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/rotrut",
    operationId: "SalesOrders_GetItemRotRut_typeorderIdrotrut",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/shipment",
    operationId: "SalesOrders_GetSalesOrderShipment_typeorderIdshipment",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}/tax",
    operationId: "SalesOrders_GetItemTax_typeorderIdtax",
  },
];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://salesorder.visma.net`. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Largest response body accepted in bytes (default 8 MiB). */
  maxResponseBytes?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** Renews the bearer token after a 401; concurrent callers share one renewal. */
  refreshToken?: () => Promise<string>;
  /** Structural limits applied to request bodies (see `./security`). */
  payloadLimits?: PayloadLimits;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  /** `If-Match` header carrying the order version for modification calls. */
  readonly ifMatch?: string;
}

/** Query parameters shared by the sales order list endpoints. */
export interface SalesOrderListParams {
  readonly customerId?: string;
  readonly status?: string;
  readonly modifiedSince?: string;
  readonly pageSize?: number;
  readonly pageIndex?: number;
  readonly orderBy?: string;
  readonly filter?: string;
}

/** Query parameters for the inventory summary endpoint. */
export interface InventoryParams {
  readonly inventoryId?: readonly string[];
  readonly warehouseId?: readonly string[];
  readonly locationId?: readonly string[];
  readonly expand?: readonly string[];
  readonly modifiedSince?: string;
  readonly attributeFilter?: readonly string[];
  readonly pageSize?: number;
  readonly pageIndex?: number;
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

const DEFAULT_BASE_URL = "https://salesorder.visma.net";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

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
      throw new ApiError("Malformed JSON response", 200, sanitizeMessage(text));
    }
    return sanitizeMessage(text);
  }
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(assertPathSegment(name, value));
  });
}

/** Reject credential-bearing base URLs; the protocol is checked when a URL is built. */
function normalizeBaseUrl(baseUrl: string): string {
  const parsed = new URL(baseUrl);
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Credentials in base URL are not allowed");
  }
  return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
}

/**
 * Typed client for the Visma.net ERP Sales Orders API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.VISMA_TOKEN });
 * const orders = await client.listSalesOrders({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly payloadLimits: PayloadLimits | undefined;
  private readonly fetchFn: FetchLike;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      assertSafeKey(key);
      sanitizeHeaderValue(value);
    }
    if (options.accessToken !== undefined) {
      sanitizeHeaderValue(options.accessToken);
    }
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.payloadLimits = options.payloadLimits;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshToken = options.refreshToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildSameOriginUrl(this.baseUrl, path, query);
  }

  /** `GET /api/v3/Customers` — paged list of customers. */
  async getCustomers(
    params: { filter?: string; pageSize?: number; pageIndex?: number } = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<Customer>> {
    return this.request("GET", "/api/v3/Customers", {
      query: { filter: params.filter, pageSize: params.pageSize, pageIndex: params.pageIndex },
      options,
    });
  }

  /** `GET /api/v3/Customers/{customerId}/locations` — locations of one customer. */
  async getCustomerLocations(customerId: string, options: RequestOptions = {}): Promise<readonly CustomerLocation[]> {
    const path = fillPath("/api/v3/Customers/{customerId}/locations", { customerId });
    return this.request("GET", path, { options });
  }

  /** `GET /api/v3/Inventory` — inventory summary per item. */
  async getInventory(
    params: InventoryParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<InventoryItemAvailability>> {
    return this.request("GET", "/api/v3/Inventory", {
      query: {
        inventoryId: params.inventoryId,
        warehouseId: params.warehouseId,
        locationId: params.locationId,
        expand: params.expand,
        modifiedSince: params.modifiedSince,
        attributeFilter: params.attributeFilter,
        pageSize: params.pageSize,
        pageIndex: params.pageIndex,
      },
      options,
    });
  }

  /** `GET /api/v3/SalesOrders` — paged list of sales orders of any type. */
  async listSalesOrders(
    params: SalesOrderListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<SalesOrderList>> {
    return this.request("GET", "/api/v3/SalesOrders", { query: this.listQuery(params), options });
  }

  /** `POST /api/v3/SalesOrders` — create a sales order. */
  async createSalesOrder(body: NewSalesOrderCommand, options: RequestOptions = {}): Promise<undefined> {
    return this.request("POST", "/api/v3/SalesOrders", { body, options });
  }

  /** `GET /api/v3/SalesOrders/{type}` — paged list of sales orders of one type. */
  async listSalesOrdersByType(
    type: string,
    params: SalesOrderListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<SalesOrderList>> {
    const path = fillPath("/api/v3/SalesOrders/{type}", { type });
    return this.request("GET", path, { query: this.listQuery(params), options });
  }

  /** `DELETE /api/v3/SalesOrders/{type}/{orderId}` — delete a sales order. */
  async deleteSalesOrder(type: string, orderId: string, options: RequestOptions = {}): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}", { type, orderId });
    return this.request("DELETE", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}` — one sales order. */
  async getSalesOrder(
    type: string,
    orderId: string,
    params: { expand?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<SalesOrder> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}", { type, orderId });
    return this.request("GET", path, { query: { expand: params.expand }, options });
  }

  /** `PATCH /api/v3/SalesOrders/{type}/{orderId}` — modify a sales order. */
  async patchSalesOrder(
    type: string,
    orderId: string,
    body: PatchSalesOrderCommand,
    options: RequestOptions = {}
  ): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}", { type, orderId });
    return this.request("PATCH", path, { body, options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/commissions` — commission details. */
  async getSalesOrderCommissions(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderCommission[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/commissions", { type, orderId });
    return this.request("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/discounts` — discount details. */
  async getSalesOrderDiscounts(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderDiscount[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/discounts", { type, orderId });
    return this.request("GET", path, { options });
  }

  /** `DELETE /api/v3/SalesOrders/{type}/{orderId}/lines` — delete order lines. */
  async deleteSalesOrderLines(
    type: string,
    orderId: string,
    params: { ids?: readonly number[] } = {},
    options: RequestOptions = {}
  ): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines", { type, orderId });
    const ids = params.ids === undefined ? undefined : params.ids.join(",");
    return this.request("DELETE", path, { query: { ids }, options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/lines` — paged order lines. */
  async getSalesOrderLines(
    type: string,
    orderId: string,
    params: { pageSize?: number; pageIndex?: number } = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<SalesOrderLine>> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines", { type, orderId });
    return this.request("GET", path, {
      query: { pageSize: params.pageSize, pageIndex: params.pageIndex },
      options,
    });
  }

  /** `PATCH /api/v3/SalesOrders/{type}/{orderId}/lines` — modify order lines. */
  async patchSalesOrderLines(
    type: string,
    orderId: string,
    body: PatchSalesOrderLinesCommand,
    options: RequestOptions = {}
  ): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines", { type, orderId });
    return this.request("PATCH", path, { body, options });
  }

  /** `POST /api/v3/SalesOrders/{type}/{orderId}/lines` — add order lines. */
  async addSalesOrderLines(
    type: string,
    orderId: string,
    body: AddSalesOrderLinesCommand,
    options: RequestOptions = {}
  ): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines", { type, orderId });
    return this.request("POST", path, { body, options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}` — one order line. */
  async getSalesOrderLine(
    type: string,
    orderId: string,
    lineId: number,
    options: RequestOptions = {}
  ): Promise<SalesOrderLine> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}", { type, orderId, lineId });
    return this.request("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/rotrut` — ROT/RUT information. */
  async getSalesOrderRotRut(type: string, orderId: string, options: RequestOptions = {}): Promise<SalesOrderRotRut> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/rotrut", { type, orderId });
    return this.request("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/shipment` — shipment information. */
  async getSalesOrderShipment(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderShipment[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/shipment", { type, orderId });
    return this.request("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/tax` — tax information. */
  async getSalesOrderTax(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderTax[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/tax", { type, orderId });
    return this.request("GET", path, { options });
  }

  private listQuery(params: SalesOrderListParams): Record<string, QueryValue> {
    return {
      customerId: params.customerId,
      status: params.status,
      modifiedSince: params.modifiedSince,
      pageSize: params.pageSize,
      pageIndex: params.pageIndex,
      orderBy: params.orderBy,
      filter: params.filter,
    };
  }

  /** Coalesce concurrent token renewals so a single refresh call is made. */
  private renewToken(): Promise<string> {
    const refresh = this.refreshToken;
    if (refresh === undefined) {
      return Promise.reject(new Error("Unauthorized"));
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = refresh()
        .then((token) => {
          this.accessToken = sanitizeHeaderValue(token);
          return this.accessToken;
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  private async readCapped(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > this.maxResponseBytes) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; options?: RequestOptions }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const options = init.options ?? {};
    if (init.body !== undefined) {
      assertBounded(init.body, this.payloadLimits);
    }
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeKey(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.accessToken;
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
        const text = await this.readCapped(response);
        if (response.status === 401 && !refreshed && this.refreshToken !== undefined) {
          refreshed = true;
          await this.renewToken();
          attempt -= 1;
          continue;
        }
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${sanitizeMessage(path)}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(error instanceof Error ? sanitizeMessage(error.message) : "Request failed");
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${sanitizeMessage(path)}`);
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
