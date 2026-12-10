/**
 * Zero-dependency TypeScript SDK for the Visma.net ERP Sales Orders API
 * (`apisguru-apis-visma.net-1.0.14.784-openapi`).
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
  {
    method: "DELETE",
    path: "/api/v3/SalesOrders/{type}/{orderId}",
    operationId: "SalesOrders_Delete_typeorderId",
  },
  {
    method: "GET",
    path: "/api/v3/SalesOrders/{type}/{orderId}",
    operationId: "SalesOrders_GetItemAsync_typeorderId",
  },
  {
    method: "PATCH",
    path: "/api/v3/SalesOrders/{type}/{orderId}",
    operationId: "SalesOrders_Patch_typeorderId",
  },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays are repeated parameters). */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** A paged envelope returned by the list endpoints. */
export interface PagedResult<T> {
  readonly value?: readonly T[] | null;
  readonly totalCount?: number | null;
  readonly nextPage?: string | null;
}

/** A customer summary returned by `GET /api/v3/Customers`. */
export interface Customer {
  readonly id?: string | null;
  readonly name?: string | null;
  readonly internalId?: number;
  readonly status?: string | null;
  readonly country?: string | null;
  readonly currencyId?: string | null;
  readonly customerClassId?: string | null;
  readonly postalCode?: string | null;
  readonly addressLine1?: string | null;
  readonly addressLine2?: string | null;
  readonly salutation?: string | null;
  readonly defaultLocation?: CustomerLocation | null;
}

/** A customer location returned by `GET /api/v3/Customers/{customerId}/locations`. */
export interface CustomerLocation {
  readonly id?: string | null;
  readonly name?: string | null;
  readonly internalId?: number;
  readonly gln?: string | null;
  readonly countryId?: string | null;
  readonly corporateId?: string | null;
  readonly taxRegistrationId?: string | null;
  readonly warehouseId?: string | null;
}

/** Warehouse availability for an inventory item. */
export interface WarehouseAvailability {
  readonly warehouseId?: string | null;
  readonly description?: string | null;
  readonly internalWarehouseId?: number;
  readonly quantityOnHand?: number;
  readonly quantityAvailable?: number;
  readonly quantityAvailableForShipment?: number;
  readonly quantityNotAvailable?: number;
  readonly quantityPurchaseOrders?: number;
  readonly estimatedUnitCost?: number | null;
  readonly estimatedTotalCost?: number | null;
  readonly lastModified?: string;
}

/** Inventory summary for a specific inventory item. */
export interface InventoryItemAvailability {
  readonly internalId?: number;
  readonly inventoryId?: string | null;
  readonly description?: string | null;
  readonly baseUnit?: string | null;
  readonly attributes?: Record<string, string> | null;
  readonly availability?: readonly WarehouseAvailability[] | null;
}

/** A sales order list row. */
export interface SalesOrderList {
  readonly orderId?: string | null;
  readonly type?: string | null;
  readonly status?: string | null;
  readonly customerId?: string | null;
  readonly customerName?: string | null;
  readonly customerOrder?: string | null;
  readonly customerRefNo?: string | null;
  readonly currency?: string | null;
  readonly date?: string;
  readonly lastModified?: string;
  readonly requestOn?: string;
  readonly shippingScheduledDate?: string;
  readonly description?: string | null;
  readonly location?: string | null;
  readonly orderQty?: number;
  readonly orderTotal?: number;
}

/** A sales order header. */
export interface SalesOrder {
  readonly orderId?: string | null;
  readonly type?: string | null;
  readonly date?: string;
  readonly lastModified?: string;
  readonly description?: string | null;
  readonly currencyId?: string | null;
  readonly note?: string | null;
  readonly orderQty?: number;
  readonly version?: string | null;
  readonly isRotRutDeductable?: boolean;
  readonly status?: { readonly description?: string | null; readonly hold?: boolean; readonly cancelled?: boolean };
  readonly totals?: Record<string, number | null>;
}

/** A sales order line. */
export interface SalesOrderLine {
  readonly lineId?: number;
  readonly inventoryAlternateId?: string | null;
  readonly description?: string | null;
  readonly quantity?: number | null;
  readonly openQuantity?: number | null;
  readonly unitPrice?: number | null;
  readonly unitCost?: number | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly lineType?: string | null;
  readonly warehouseId?: string | null;
  readonly taxCategoryId?: string | null;
}

/** A sales order commission entry. */
export interface SalesOrderCommission {
  readonly salesPersonId?: string | null;
  readonly percent?: number | null;
  readonly amount?: number | null;
  readonly commissionableAmount?: number | null;
}

/** A sales order discount entry. */
export interface SalesOrderDiscount {
  readonly discountId?: string | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly discountSequenceId?: string | null;
  readonly isManual?: boolean;
  readonly skipDiscount?: boolean;
}

/** A sales order shipment entry. */
export interface SalesOrderShipment {
  readonly id?: string | null;
  readonly date?: string;
  readonly type?: string | null;
  readonly invoiceId?: string | null;
  readonly invoiceType?: string | null;
  readonly quantity?: number;
  readonly weight?: number;
  readonly volume?: number;
}

/** A sales order tax entry. */
export interface SalesOrderTax {
  readonly taxId?: string | null;
  readonly taxType?: string | null;
  readonly taxRate?: number | null;
  readonly taxAmount?: number | null;
  readonly taxableAmount?: number | null;
  readonly exemptTax?: boolean;
  readonly includeInTaxable?: boolean;
  readonly isPendingTax?: boolean;
  readonly isReverseTax?: boolean;
  readonly isStatisticalTax?: boolean;
}

/** ROT/RUT distribution entry. */
export interface SalesOrderRotRutDistribution {
  readonly lineId?: number;
  readonly amount?: number | null;
  readonly extra?: boolean | null;
  readonly personalId?: string | null;
}

/** ROT/RUT information for a sales order. */
export interface SalesOrderRotRut {
  readonly type?: string | null;
  readonly organizationNumber?: string | null;
  readonly distributedAutomatically?: boolean;
  readonly appartment?: string | null;
  readonly estate?: string | null;
  readonly distribution?: readonly SalesOrderRotRutDistribution[] | null;
}

/** Payload accepted by `POST /api/v3/SalesOrders`. */
export interface NewSalesOrderCommand {
  readonly type: string;
  readonly customer: {
    readonly id?: string | null;
    readonly gln?: string | null;
    readonly locationId?: string | null;
    readonly contactId?: number | null;
    readonly order?: string | null;
    readonly refNo?: string | null;
    readonly termsId?: string | null;
  };
  readonly orderId?: string | null;
  readonly status?: string | null;
  readonly description?: string | null;
  readonly note?: string | null;
  readonly date?: string | null;
  readonly requestOn?: string | null;
  readonly cancelBy?: string | null;
  readonly currencyId?: string | null;
  readonly salesPersonId?: string | null;
  readonly projectId?: string | null;
  readonly branchId?: string | null;
  readonly ownerId?: string | null;
  readonly taxZoneId?: string | null;
  readonly orderLines?: readonly NewSalesOrderLine[];
}

/** Payload accepted for a sales order line on creation. */
export interface NewSalesOrderLine {
  readonly inventoryId: string;
  readonly quantity: number;
  readonly unitPrice?: number | null;
  readonly unitCost?: number | null;
  readonly description?: string | null;
  readonly warehouseId?: string | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly taxCategoryId?: string | null;
  readonly note?: string | null;
}

/** Payload accepted by `PATCH /api/v3/SalesOrders/{type}/{orderId}`. */
export interface PatchSalesOrderCommand {
  readonly status?: string | null;
  readonly description?: string | null;
  readonly note?: string | null;
  readonly date?: string | null;
  readonly requestOn?: string | null;
  readonly cancelBy?: string | null;
  readonly currencyId?: string | null;
  readonly salesPersonId?: string | null;
  readonly projectId?: string | null;
  readonly branchId?: string | null;
  readonly taxZoneId?: string | null;
  readonly customer?: { readonly id?: string | null; readonly locationId?: string | null } | null;
}

/** Payload accepted by `PATCH /api/v3/SalesOrders/{type}/{orderId}/lines`. */
export interface PatchSalesOrderLinesCommand {
  readonly lines?: readonly PatchSalesOrderLine[];
}

/** A line to patch. */
export interface PatchSalesOrderLine {
  readonly lineId: number;
  readonly quantity?: number | null;
  readonly unitPrice?: number | null;
  readonly unitCost?: number | null;
  readonly description?: string | null;
  readonly warehouseId?: string | null;
  readonly discountPercent?: number | null;
  readonly discountAmount?: number | null;
  readonly note?: string | null;
}

/** Payload accepted by `POST /api/v3/SalesOrders/{type}/{orderId}/lines`. */
export interface AddSalesOrderLinesCommand {
  readonly lines?: readonly NewSalesOrderLine[];
}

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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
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
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /api/v3/Customers` — paged list of customers. */
  async getCustomers(
    params: { filter?: string; pageSize?: number; pageIndex?: number } = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<Customer>> {
    return this.request<PagedResult<Customer>>("GET", "/api/v3/Customers", {
      query: { filter: params.filter, pageSize: params.pageSize, pageIndex: params.pageIndex },
      options,
    });
  }

  /** `GET /api/v3/Customers/{customerId}/locations` — locations of one customer. */
  async getCustomerLocations(customerId: string, options: RequestOptions = {}): Promise<readonly CustomerLocation[]> {
    const path = fillPath("/api/v3/Customers/{customerId}/locations", { customerId });
    return this.request<readonly CustomerLocation[]>("GET", path, { options });
  }

  /** `GET /api/v3/Inventory` — inventory summary per item. */
  async getInventory(params: InventoryParams = {}, options: RequestOptions = {}): Promise<PagedResult<InventoryItemAvailability>> {
    return this.request<PagedResult<InventoryItemAvailability>>("GET", "/api/v3/Inventory", {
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
    return this.request<PagedResult<SalesOrderList>>("GET", "/api/v3/SalesOrders", {
      query: this.listQuery(params),
      options,
    });
  }

  /** `POST /api/v3/SalesOrders` — create a sales order. */
  async createSalesOrder(body: NewSalesOrderCommand, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>("POST", "/api/v3/SalesOrders", { body, options });
  }

  /** `GET /api/v3/SalesOrders/{type}` — paged list of sales orders of one type. */
  async listSalesOrdersByType(
    type: string,
    params: SalesOrderListParams = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<SalesOrderList>> {
    const path = fillPath("/api/v3/SalesOrders/{type}", { type });
    return this.request<PagedResult<SalesOrderList>>("GET", path, { query: this.listQuery(params), options });
  }

  /** `DELETE /api/v3/SalesOrders/{type}/{orderId}` — delete a sales order. */
  async deleteSalesOrder(type: string, orderId: string, options: RequestOptions = {}): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}", { type, orderId });
    return this.request<undefined>("DELETE", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}` — one sales order. */
  async getSalesOrder(
    type: string,
    orderId: string,
    params: { expand?: readonly string[] } = {},
    options: RequestOptions = {}
  ): Promise<SalesOrder> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}", { type, orderId });
    return this.request<SalesOrder>("GET", path, { query: { expand: params.expand }, options });
  }

  /** `PATCH /api/v3/SalesOrders/{type}/{orderId}` — modify a sales order. */
  async patchSalesOrder(
    type: string,
    orderId: string,
    body: PatchSalesOrderCommand,
    options: RequestOptions = {}
  ): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}", { type, orderId });
    return this.request<undefined>("PATCH", path, { body, options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/commissions` — commission details. */
  async getSalesOrderCommissions(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderCommission[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/commissions", { type, orderId });
    return this.request<readonly SalesOrderCommission[]>("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/discounts` — discount details. */
  async getSalesOrderDiscounts(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderDiscount[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/discounts", { type, orderId });
    return this.request<readonly SalesOrderDiscount[]>("GET", path, { options });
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
    return this.request<undefined>("DELETE", path, { query: { ids }, options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/lines` — paged order lines. */
  async getSalesOrderLines(
    type: string,
    orderId: string,
    params: { pageSize?: number; pageIndex?: number } = {},
    options: RequestOptions = {}
  ): Promise<PagedResult<SalesOrderLine>> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines", { type, orderId });
    return this.request<PagedResult<SalesOrderLine>>("GET", path, {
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
    return this.request<undefined>("PATCH", path, { body, options });
  }

  /** `POST /api/v3/SalesOrders/{type}/{orderId}/lines` — add order lines. */
  async addSalesOrderLines(
    type: string,
    orderId: string,
    body: AddSalesOrderLinesCommand,
    options: RequestOptions = {}
  ): Promise<undefined> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines", { type, orderId });
    return this.request<undefined>("POST", path, { body, options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}` — one order line. */
  async getSalesOrderLine(
    type: string,
    orderId: string,
    lineId: number,
    options: RequestOptions = {}
  ): Promise<SalesOrderLine> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}", { type, orderId, lineId });
    return this.request<SalesOrderLine>("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/rotrut` — ROT/RUT information. */
  async getSalesOrderRotRut(type: string, orderId: string, options: RequestOptions = {}): Promise<SalesOrderRotRut> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/rotrut", { type, orderId });
    return this.request<SalesOrderRotRut>("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/shipment` — shipment information. */
  async getSalesOrderShipment(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderShipment[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/shipment", { type, orderId });
    return this.request<readonly SalesOrderShipment[]>("GET", path, { options });
  }

  /** `GET /api/v3/SalesOrders/{type}/{orderId}/tax` — tax information. */
  async getSalesOrderTax(
    type: string,
    orderId: string,
    options: RequestOptions = {}
  ): Promise<readonly SalesOrderTax[]> {
    const path = fillPath("/api/v3/SalesOrders/{type}/{orderId}/tax", { type, orderId });
    return this.request<readonly SalesOrderTax[]>("GET", path, { options });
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

  private async request<T>(
    method: string,
    path: string,
    init: { query?: Record<string, QueryValue>; body?: unknown; options?: RequestOptions }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    const options = init.options ?? {};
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          requestInit.body = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, requestInit);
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
