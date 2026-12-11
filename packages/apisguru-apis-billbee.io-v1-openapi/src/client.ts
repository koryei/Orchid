/**
 * Zero-dependency TypeScript SDK for the Billbee API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `TextEncoder`, `btoa`. No runtime npm dependencies.
 *
 * Every operation lives in one compact route table consumed by a single
 * generic method, which keeps the minified bundle small while preserving full
 * typing on the public surface. {@link SDK_ENDPOINTS} declares every operation
 * with 100% parity against
 * `specs/valid/apisguru-apis-billbee.io-v1-openapi.json`.
 */
import type {
  BillbeeClientOptions,
  EventsQuery,
  InvoiceListQuery,
  JsonObject,
  OrdersQuery,
  PathParams,
  Paging,
  ProductsQuery,
  QueryParams,
  ReservedAmountQuery,
  RequestOptions,
  SdkEndpoint,
  ShipmentsQuery,
} from "./types";

export type {
  BillbeeClientOptions,
  EventsQuery,
  InvoiceListQuery,
  JsonObject,
  OrdersQuery,
  PathParams,
  Paging,
  ProductsQuery,
  QueryParams,
  ReservedAmountQuery,
  RequestOptions,
  SdkEndpoint,
  ShipmentsQuery,
} from "./types";

/** Default Billbee API root. */
export const DEFAULT_BASE_URL = "https://api.billbee.io";

const RETRYABLE = [429, 500, 502, 503, 504];
const IDEMPOTENT = ["GET", "HEAD", "PUT", "DELETE"];

/** Keys that must never be copied onto a plain object (prototype pollution). */
const UNSAFE = ["__proto__", "constructor", "prototype"];

/** Query parameter names whose values are redacted from error messages. */
const SENSITIVE = /key|token|secret|password|auth/i;

/** RFC 7230 token characters allowed in an HTTP header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** A single `.` or `..` path segment. */
const DOT_SEGMENT = /^\.\.?$/;

/** Any CR or LF, which could split a header or request line. */
const CRLF = /[\r\n]/;

/** Returns false for keys that could mutate an object prototype when assigned. */
export function isSafeKey(key: string): boolean {
  return !UNSAFE.includes(key);
}

/** Error thrown for non-2xx responses and transport failures. */
export class BillbeeApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BillbeeApiError";
    this.status = status;
    this.body = body;
  }
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("bad header name");
  }
  return name;
}

function headerValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("crlf in header");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("empty path param");
  }
  if (CRLF.test(raw)) {
    throw new Error("crlf in path param");
  }
  const encoded = encodeURIComponent(raw);
  if (DOT_SEGMENT.test(encoded)) {
    throw new Error("dot segment path param");
  }
  return encoded;
}

function basicAuthHeader(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/** Strips credentials and token-like query values before a URL reaches a log or error. */
function redactUrl(raw: string): string {
  try {
    const url = new URL(raw);
    for (const [key] of url.searchParams) {
      if (SENSITIVE.test(key)) {
        url.searchParams.set(key, "REDACTED");
      }
    }
    return url.toString();
  } catch {
    return "[invalid-url]";
  }
}

/**
 * Resolves a templated path against the configured base URL while rejecting
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: PathParams,
  query?: QueryParams
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`bad protocol ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("base url carries credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`missing path param ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
  if (url.origin !== base.origin) {
    throw new Error("origin escape");
  }
  if (basePath.length > 0 && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("base path escape");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || !isSafeKey(key)) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---- route table ---------------------------------------------------------

/** One operation: the HTTP method followed by its path template. */
type Route = readonly [method: string, path: string];

const A = "/api/v1";
const P = `${A}/products`;
const O = `${A}/orders`;
const C = `${A}/customers`;
const S = `${A}/shipment`;
const W = `${A}/webhooks`;

const ROUTES = {
  automaticProvisioningCreateAccount: ["POST", `${A}/automaticprovision/createaccount`],
  automaticProvisioningTermsInfo: ["GET", `${A}/automaticprovision/termsinfo`],
  cloudStorageApiGetList: ["GET", `${A}/cloudstorages`],
  customerAddressesGetAll: ["GET", `${A}/customer-addresses`],
  customerAddressesCreate: ["POST", `${A}/customer-addresses`],
  customerAddressesGetOne: ["GET", `${A}/customer-addresses/{id}`],
  customerAddressesUpdate: ["PUT", `${A}/customer-addresses/{id}`],
  customerGetAll: ["GET", C],
  customerCreate: ["POST", C],
  customerGetCustomerAddress: ["GET", `${C}/addresses/{id}`],
  customerPatchAddress: ["PATCH", `${C}/addresses/{id}`],
  customerUpdateAddress: ["PUT", `${C}/addresses/{id}`],
  customerGetOne: ["GET", `${C}/{id}`],
  customerUpdate: ["PUT", `${C}/{id}`],
  customerGetCustomerAddresses: ["GET", `${C}/{id}/addresses`],
  customerAddCustomerAddress: ["POST", `${C}/{id}/addresses`],
  customerGetCustomerOrders: ["GET", `${C}/{id}/orders`],
  enumApiGetOrderStates: ["GET", `${A}/enums/orderstates`],
  enumApiGetPaymentTypes: ["GET", `${A}/enums/paymenttypes`],
  enumApiGetShipmentTypes: ["GET", `${A}/enums/shipmenttypes`],
  enumApiGetShippingCarriers: ["GET", `${A}/enums/shippingcarriers`],
  eventApiGetList: ["GET", `${A}/events`],
  layoutApiGetList: ["GET", `${A}/layouts`],
  orderApiGetList: ["GET", O],
  orderApiPostNewOrder: ["POST", O],
  orderApiCreateDeliveryNote: ["POST", `${O}/CreateDeliveryNote/{id}`],
  orderApiCreateInvoice: ["POST", `${O}/CreateInvoice/{id}`],
  orderApiGetPatchableFields: ["GET", `${O}/PatchableFields`],
  orderApiFind: ["GET", `${O}/find/{id}/{partner}`],
  orderApiGetByExtRef: ["GET", `${O}/findbyextref/{extRef}`],
  orderApiGetInvoiceList: ["GET", `${O}/invoices`],
  orderApiGet: ["GET", `${O}/{id}`],
  orderApiPatchOrder: ["PATCH", `${O}/{id}`],
  orderApiUpdateState: ["PUT", `${O}/{id}/orderstate`],
  orderApiParsePlaceholders: ["POST", `${O}/{id}/parse-placeholders`],
  orderApiSendMessage: ["POST", `${O}/{id}/send-message`],
  orderApiAddShipment: ["POST", `${O}/{id}/shipment`],
  orderApiTagsCreate: ["POST", `${O}/{id}/tags`],
  orderApiTagsUpdate: ["PUT", `${O}/{id}/tags`],
  orderApiTriggerEvent: ["POST", `${O}/{id}/trigger-event`],
  articleGetList: ["GET", P],
  articleCreateArticle: ["POST", P],
  articleGetPatchableFields: ["GET", `${P}/PatchableFields`],
  articleGetCategory: ["GET", `${P}/category`],
  articleGetCustomFields: ["GET", `${P}/custom-fields`],
  articleGetCustomField: ["GET", `${P}/custom-fields/{id}`],
  articleDeleteImages: ["POST", `${P}/images/delete`],
  articleDeleteImage: ["DELETE", `${P}/images/{imageId}`],
  articleGetImage: ["GET", `${P}/images/{imageId}`],
  articleGetReservedAmount: ["GET", `${P}/reservedamount`],
  articleGetStocks: ["GET", `${P}/stocks`],
  articleUpdateStock: ["POST", `${P}/updatestock`],
  articleUpdateStockCode: ["POST", `${P}/updatestockcode`],
  articleUpdateStockMultiple: ["POST", `${P}/updatestockmultiple`],
  articleDeleteArticle: ["DELETE", `${P}/{id}`],
  articleGetArticle: ["GET", `${P}/{id}`],
  articlePatchArticle: ["PATCH", `${P}/{id}`],
  articleGetImages: ["GET", `${P}/{productId}/images`],
  articlePutImages: ["PUT", `${P}/{productId}/images`],
  articleDeleteImageFromProduct: ["DELETE", `${P}/{productId}/images/{imageId}`],
  articleGetImageFromProduct: ["GET", `${P}/{productId}/images/{imageId}`],
  articlePutImage: ["PUT", `${P}/{productId}/images/{imageId}`],
  searchSearch: ["POST", `${A}/search`],
  shipmentGetPing: ["GET", `${S}/ping`],
  shipmentPostShipment: ["POST", `${S}/shipment`],
  shipmentGetList: ["GET", `${S}/shipments`],
  shipmentGetShippingCarrier: ["GET", `${S}/shippingcarriers`],
  shipmentGetShippingproviders: ["GET", `${S}/shippingproviders`],
  shipmentShipWithLabel: ["POST", `${S}/shipwithlabel`],
  webHookManagementDeleteAll: ["DELETE", W],
  webHookManagementGet: ["GET", W],
  webHookManagementPost: ["POST", W],
  webHookManagementGetFilters: ["GET", `${W}/filters`],
  webHookManagementDelete: ["DELETE", `${W}/{id}`],
  webHookManagementLookup: ["GET", `${W}/{id}`],
  webHookManagementPut: ["PUT", `${W}/{id}`],
} satisfies Record<string, Route>;

type RouteName = keyof typeof ROUTES;

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.entries(ROUTES).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

/** Typed client for the Billbee REST API v1. */
export class BillbeeClient {
  readonly baseUrl: string;
  private apiKey?: string;
  private refreshInFlight: Promise<void> | null = null;

  constructor(private readonly o: BillbeeClientOptions = {}) {
    this.baseUrl = o.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = o.apiKey;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T = JsonObject>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const upper = method.toUpperCase();
    const o = this.o;
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(upper, url, opts);
      } catch (err) {
        if (!refreshed && o.refreshAuth !== undefined && err instanceof BillbeeApiError && err.status === 401) {
          refreshed = true;
          await this.refreshAuthOnce();
          continue;
        }
        const retryable = err instanceof BillbeeApiError ? RETRYABLE.includes(err.status) : err instanceof Error;
        const idempotent = IDEMPOTENT.includes(upper) || (err instanceof BillbeeApiError && err.status === 429);
        if (attempt >= (o.maxRetries ?? 2) || !retryable || !idempotent) {
          throw err;
        }
        const hinted =
          err instanceof BillbeeApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : (o.baseDelayMs ?? 100) * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  /**
   * Runs the configured auth refresh hook at most once for all concurrent
   * callers (single-flight), so parallel 401 responses cannot race a token
   * refresh or leak a stale credential.
   */
  private async refreshAuthOnce(): Promise<void> {
    const hook = this.o.refreshAuth;
    if (hook === undefined) {
      return;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve()
        .then(() => hook())
        .then((next) => {
          if (typeof next === "string" && next.length > 0) {
            this.apiKey = headerValue(next);
          }
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    await this.refreshInFlight;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const o = this.o;
    const headers = new Headers();
    for (const source of [o.headers ?? {}, opts.headers ?? {}]) {
      for (const [key, value] of Object.entries(source)) {
        if (isSafeKey(key)) headers.set(headerName(key), headerValue(value));
      }
    }
    if (this.apiKey) {
      headers.set("X-Billbee-Api-Key", headerValue(this.apiKey));
    }
    if (o.username !== undefined && o.password !== undefined) {
      headers.set("Authorization", basicAuthHeader(o.username, o.password));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), o.timeoutMs ?? 30_000);
    const onAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onAbort);
    try {
      const response = await (o.fetch ?? globalThis.fetch)(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      let parsed: unknown = text;
      try {
        parsed = text.length === 0 ? undefined : JSON.parse(text);
      } catch {
        // non-JSON payloads stay as text
      }
      if (response.ok) {
        return parsed as T;
      }
      const error = new BillbeeApiError(`${method} ${response.status} ${redactUrl(url)}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 10_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** Runs an operation returning an object payload. */
  private object(name: RouteName, opts?: RequestOptions): Promise<JsonObject> {
    const [method, path] = ROUTES[name];
    return this.request<unknown>(method, path, opts).then((value) =>
      value !== null && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {}
    );
  }

  /** Runs an operation returning an array payload. */
  private list(name: RouteName, opts?: RequestOptions): Promise<JsonObject[]> {
    const [method, path] = ROUTES[name];
    return this.request<unknown>(method, path, opts).then((value) =>
      Array.isArray(value) ? (value as JsonObject[]) : []
    );
  }

  // ---- provisioning -------------------------------------------------------

  /** `POST /api/v1/automaticprovision/createaccount` - Creates a new Billbee user account. */
  automaticProvisioningCreateAccount(body: JsonObject): Promise<JsonObject> {
    return this.object("automaticProvisioningCreateAccount", { body });
  }

  /** `GET /api/v1/automaticprovision/termsinfo` - Returns infos about Billbee terms and conditions. */
  automaticProvisioningTermsInfo(): Promise<JsonObject> {
    return this.object("automaticProvisioningTermsInfo");
  }

  // ---- cloud storage ------------------------------------------------------

  /** `GET /api/v1/cloudstorages` - Gets a list of all connected cloud storage devices. */
  cloudStorageApiGetList(): Promise<JsonObject> {
    return this.object("cloudStorageApiGetList");
  }

  // ---- customer addresses -------------------------------------------------

  /** `GET /api/v1/customer-addresses` - Get a list of all customer addresses. */
  customerAddressesGetAll(paging: Paging = {}): Promise<JsonObject> {
    return this.object("customerAddressesGetAll", { query: { ...paging } });
  }

  /** `POST /api/v1/customer-addresses` - Creates a new customer address. */
  customerAddressesCreate(body: JsonObject): Promise<JsonObject> {
    return this.object("customerAddressesCreate", { body });
  }

  /** `GET /api/v1/customer-addresses/{id}` - Queries a single customer address by id. */
  customerAddressesGetOne(id: number): Promise<JsonObject> {
    return this.object("customerAddressesGetOne", { pathParams: { id } });
  }

  /** `PUT /api/v1/customer-addresses/{id}` - Updates a customer address by id. */
  customerAddressesUpdate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("customerAddressesUpdate", { pathParams: { id }, body });
  }

  // ---- customers ----------------------------------------------------------

  /** `GET /api/v1/customers` - Get a list of all customers. */
  customerGetAll(paging: Paging = {}): Promise<JsonObject> {
    return this.object("customerGetAll", { query: { ...paging } });
  }

  /** `POST /api/v1/customers` - Creates a new customer. */
  customerCreate(body: JsonObject): Promise<JsonObject> {
    return this.object("customerCreate", { body });
  }

  /** `GET /api/v1/customers/addresses/{id}` - Queries a single address from a customer. */
  customerGetCustomerAddress(id: number): Promise<JsonObject> {
    return this.object("customerGetCustomerAddress", { pathParams: { id } });
  }

  /** `PATCH /api/v1/customers/addresses/{id}` - Updates one or more fields of an address. */
  customerPatchAddress(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("customerPatchAddress", { pathParams: { id }, body });
  }

  /** `PUT /api/v1/customers/addresses/{id}` - Updates all fields of an address. */
  customerUpdateAddress(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("customerUpdateAddress", { pathParams: { id }, body });
  }

  /** `GET /api/v1/customers/{id}` - Queries a single customer by id. */
  customerGetOne(id: number): Promise<JsonObject> {
    return this.object("customerGetOne", { pathParams: { id } });
  }

  /** `PUT /api/v1/customers/{id}` - Updates a customer by id. */
  customerUpdate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("customerUpdate", { pathParams: { id }, body });
  }

  /** `GET /api/v1/customers/{id}/addresses` - Queries a list of addresses from a customer. */
  customerGetCustomerAddresses(id: number, paging: Paging = {}): Promise<JsonObject> {
    return this.object("customerGetCustomerAddresses", { pathParams: { id }, query: { ...paging } });
  }

  /** `POST /api/v1/customers/{id}/addresses` - Adds a new address to a customer. */
  customerAddCustomerAddress(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("customerAddCustomerAddress", { pathParams: { id }, body });
  }

  /** `GET /api/v1/customers/{id}/orders` - Queries a list of orders from a customer. */
  customerGetCustomerOrders(id: number, paging: Paging = {}): Promise<JsonObject> {
    return this.object("customerGetCustomerOrders", { pathParams: { id }, query: { ...paging } });
  }

  // ---- enums --------------------------------------------------------------

  /** `GET /api/v1/enums/orderstates` - Returns a list with all defined orderstates. */
  enumApiGetOrderStates(): Promise<JsonObject> {
    return this.object("enumApiGetOrderStates");
  }

  /** `GET /api/v1/enums/paymenttypes` - Returns a list with all defined paymenttypes. */
  enumApiGetPaymentTypes(): Promise<JsonObject> {
    return this.object("enumApiGetPaymentTypes");
  }

  /** `GET /api/v1/enums/shipmenttypes` - Returns a list with all defined shipmenttypes. */
  enumApiGetShipmentTypes(): Promise<JsonObject> {
    return this.object("enumApiGetShipmentTypes");
  }

  /** `GET /api/v1/enums/shippingcarriers` - Returns a list with all defined shippingcarriers. */
  enumApiGetShippingCarriers(): Promise<JsonObject> {
    return this.object("enumApiGetShippingCarriers");
  }

  // ---- events and layouts -------------------------------------------------

  /** `GET /api/v1/events` - Get a list of all events optionally filtered by date. */
  eventApiGetList(query: EventsQuery = {}): Promise<JsonObject> {
    return this.object("eventApiGetList", { query });
  }

  /** `GET /api/v1/layouts` - Gets a list of all layout templates. */
  layoutApiGetList(): Promise<JsonObject> {
    return this.object("layoutApiGetList");
  }

  // ---- orders -------------------------------------------------------------

  /** `GET /api/v1/orders` - Get a list of all orders optionally filtered by date. */
  orderApiGetList(query: OrdersQuery = {}): Promise<JsonObject> {
    return this.object("orderApiGetList", { query });
  }

  /** `POST /api/v1/orders` - Creates a new order in the Billbee account. */
  orderApiPostNewOrder(body: JsonObject, shopId?: number): Promise<JsonObject> {
    return this.object("orderApiPostNewOrder", { query: { shopId }, body });
  }

  /** `POST /api/v1/orders/CreateDeliveryNote/{id}` - Create a delivery note for an existing order. */
  orderApiCreateDeliveryNote(
    id: number,
    query: { includePdf?: boolean; sendToCloudId?: number } = {}
  ): Promise<JsonObject> {
    return this.object("orderApiCreateDeliveryNote", { pathParams: { id }, query });
  }

  /** `POST /api/v1/orders/CreateInvoice/{id}` - Create an invoice for an existing order. */
  orderApiCreateInvoice(
    id: number,
    query: { includeInvoicePdf?: boolean; templateId?: number; sendToCloudId?: number } = {}
  ): Promise<JsonObject> {
    return this.object("orderApiCreateInvoice", { pathParams: { id }, query });
  }

  /** `GET /api/v1/orders/PatchableFields` - Returns a list of patchable order fields. */
  orderApiGetPatchableFields(): Promise<JsonObject> {
    return this.object("orderApiGetPatchableFields");
  }

  /** `GET /api/v1/orders/find/{id}/{partner}` - Find a single order by its external id. */
  orderApiFind(id: string, partner: string): Promise<JsonObject> {
    return this.object("orderApiFind", { pathParams: { id, partner } });
  }

  /** `GET /api/v1/orders/findbyextref/{extRef}` - Get a single order by its external order number. */
  orderApiGetByExtRef(extRef: string): Promise<JsonObject> {
    return this.object("orderApiGetByExtRef", { pathParams: { extRef } });
  }

  /** `GET /api/v1/orders/invoices` - Get a list of all invoices optionally filtered by date. */
  orderApiGetInvoiceList(query: InvoiceListQuery = {}): Promise<JsonObject> {
    return this.object("orderApiGetInvoiceList", { query });
  }

  /** `GET /api/v1/orders/{id}` - Get a single order by its internal billbee id. */
  orderApiGet(id: number, articleTitleSource?: number): Promise<JsonObject> {
    return this.object("orderApiGet", { pathParams: { id }, query: { articleTitleSource } });
  }

  /** `PATCH /api/v1/orders/{id}` - Updates one or more fields of an order. */
  orderApiPatchOrder(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiPatchOrder", { pathParams: { id }, body });
  }

  /** `PUT /api/v1/orders/{id}/orderstate` - Changes the main state of a single order. */
  orderApiUpdateState(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiUpdateState", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/parse-placeholders` - Parses a text and replaces all placeholders. */
  orderApiParsePlaceholders(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiParsePlaceholders", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/send-message` - Sends a message to the buyer. */
  orderApiSendMessage(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiSendMessage", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/shipment` - Add a shipment to a given order. */
  orderApiAddShipment(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiAddShipment", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/tags` - Attach one or more tags to an order. */
  orderApiTagsCreate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiTagsCreate", { pathParams: { id }, body });
  }

  /** `PUT /api/v1/orders/{id}/tags` - Sets the tags attached to an order. */
  orderApiTagsUpdate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiTagsUpdate", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/trigger-event` - Triggers a rule event. */
  orderApiTriggerEvent(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("orderApiTriggerEvent", { pathParams: { id }, body });
  }

  // ---- products -----------------------------------------------------------

  /** `GET /api/v1/products` - Get a list of all products. */
  articleGetList(query: ProductsQuery = {}): Promise<JsonObject> {
    return this.object("articleGetList", { query });
  }

  /** `POST /api/v1/products` - Creates a new product. */
  articleCreateArticle(body: JsonObject): Promise<JsonObject> {
    return this.object("articleCreateArticle", { body });
  }

  /** `GET /api/v1/products/PatchableFields` - Returns a list of patchable product fields. */
  articleGetPatchableFields(): Promise<JsonObject> {
    return this.object("articleGetPatchableFields");
  }

  /** `GET /api/v1/products/category` - Gets a list of all defined categories. */
  articleGetCategory(): Promise<JsonObject> {
    return this.object("articleGetCategory");
  }

  /** `GET /api/v1/products/custom-fields` - Queries a list of all custom fields. */
  articleGetCustomFields(paging: Paging = {}): Promise<JsonObject> {
    return this.object("articleGetCustomFields", { query: { ...paging } });
  }

  /** `GET /api/v1/products/custom-fields/{id}` - Queries a single custom field. */
  articleGetCustomField(id: number): Promise<JsonObject> {
    return this.object("articleGetCustomField", { pathParams: { id } });
  }

  /** `POST /api/v1/products/images/delete` - Delete multiple images by id. */
  articleDeleteImages(imageIds: ReadonlyArray<number>): Promise<JsonObject> {
    return this.object("articleDeleteImages", { body: imageIds });
  }

  /** `DELETE /api/v1/products/images/{imageId}` - Deletes a single image by id. */
  articleDeleteImage(imageId: number): Promise<JsonObject> {
    return this.object("articleDeleteImage", { pathParams: { imageId } });
  }

  /** `GET /api/v1/products/images/{imageId}` - Returns a single image by id. */
  articleGetImage(imageId: number): Promise<JsonObject> {
    return this.object("articleGetImage", { pathParams: { imageId } });
  }

  /** `GET /api/v1/products/reservedamount` - Queries the reserved amount for a single article. */
  articleGetReservedAmount(query: ReservedAmountQuery): Promise<JsonObject> {
    return this.object("articleGetReservedAmount", { query });
  }

  /** `GET /api/v1/products/stocks` - Query all defined stock locations. */
  articleGetStocks(): Promise<JsonObject> {
    return this.object("articleGetStocks");
  }

  /** `POST /api/v1/products/updatestock` - Update the stock qty of an article. */
  articleUpdateStock(body: JsonObject): Promise<JsonObject> {
    return this.object("articleUpdateStock", { body });
  }

  /** `POST /api/v1/products/updatestockcode` - Update the stock code of an article. */
  articleUpdateStockCode(body: JsonObject): Promise<JsonObject> {
    return this.object("articleUpdateStockCode", { body });
  }

  /** `POST /api/v1/products/updatestockmultiple` - Update the stock qty for multiple articles. */
  articleUpdateStockMultiple(body: ReadonlyArray<JsonObject>): Promise<JsonObject[]> {
    return this.list("articleUpdateStockMultiple", { body });
  }

  /** `DELETE /api/v1/products/{id}` - Deletes a product. */
  articleDeleteArticle(id: number): Promise<JsonObject> {
    return this.object("articleDeleteArticle", { pathParams: { id } });
  }

  /** `GET /api/v1/products/{id}` - Queries a single article by id or by sku. */
  articleGetArticle(id: string, lookupBy?: string): Promise<JsonObject> {
    return this.object("articleGetArticle", { pathParams: { id }, query: { lookupBy } });
  }

  /** `PATCH /api/v1/products/{id}` - Updates one or more fields of a product. */
  articlePatchArticle(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("articlePatchArticle", { pathParams: { id }, body });
  }

  /** `GET /api/v1/products/{productId}/images` - Returns a list of all images of the product. */
  articleGetImages(productId: number): Promise<JsonObject> {
    return this.object("articleGetImages", { pathParams: { productId } });
  }

  /** `PUT /api/v1/products/{productId}/images` - Add or replace product images. */
  articlePutImages(productId: number, images: ReadonlyArray<JsonObject>, replace?: boolean): Promise<JsonObject> {
    return this.object("articlePutImages", { pathParams: { productId }, query: { replace }, body: images });
  }

  /** `DELETE /api/v1/products/{productId}/images/{imageId}` - Deletes an image from a product. */
  articleDeleteImageFromProduct(productId: number, imageId: number): Promise<JsonObject> {
    return this.object("articleDeleteImageFromProduct", { pathParams: { productId, imageId } });
  }

  /** `GET /api/v1/products/{productId}/images/{imageId}` - Returns a single product image. */
  articleGetImageFromProduct(productId: number, imageId: number): Promise<JsonObject> {
    return this.object("articleGetImageFromProduct", { pathParams: { productId, imageId } });
  }

  /** `PUT /api/v1/products/{productId}/images/{imageId}` - Add or update an existing image. */
  articlePutImage(productId: number, imageId: number, body: JsonObject): Promise<JsonObject> {
    return this.object("articlePutImage", { pathParams: { productId, imageId }, body });
  }

  // ---- search -------------------------------------------------------------

  /** `POST /api/v1/search` - Search for products, customers and orders. */
  searchSearch(body: JsonObject): Promise<JsonObject> {
    return this.object("searchSearch", { body });
  }

  // ---- shipments ----------------------------------------------------------

  /** `GET /api/v1/shipment/ping` - Simple ping endpoint of the shipment api. */
  shipmentGetPing(): Promise<JsonObject> {
    return this.object("shipmentGetPing");
  }

  /** `POST /api/v1/shipment/shipment` - Creates a new shipment with the selected shipping provider. */
  shipmentPostShipment(body: JsonObject): Promise<JsonObject> {
    return this.object("shipmentPostShipment", { body });
  }

  /** `GET /api/v1/shipment/shipments` - Get a list of all shipments optionally filtered by date. */
  shipmentGetList(query: ShipmentsQuery = {}): Promise<JsonObject> {
    return this.object("shipmentGetList", { query });
  }

  /** `GET /api/v1/shipment/shippingcarriers` - Queries the currently available shipping carriers. */
  shipmentGetShippingCarrier(): Promise<JsonObject> {
    return this.object("shipmentGetShippingCarrier");
  }

  /** `GET /api/v1/shipment/shippingproviders` - Query all defined shipping providers. */
  shipmentGetShippingproviders(): Promise<JsonObject> {
    return this.object("shipmentGetShippingproviders");
  }

  /** `POST /api/v1/shipment/shipwithlabel` - Creates a shipment for an order. */
  shipmentShipWithLabel(body: JsonObject): Promise<JsonObject> {
    return this.object("shipmentShipWithLabel", { body });
  }

  // ---- webhooks -----------------------------------------------------------

  /** `DELETE /api/v1/webhooks` - Deletes all existing WebHook registrations. */
  webHookManagementDeleteAll(): Promise<JsonObject> {
    return this.object("webHookManagementDeleteAll");
  }

  /** `GET /api/v1/webhooks` - Gets all registered WebHooks for a given user. */
  webHookManagementGet(): Promise<JsonObject[]> {
    return this.list("webHookManagementGet");
  }

  /** `POST /api/v1/webhooks` - Registers a new WebHook for a given user. */
  webHookManagementPost(body: JsonObject): Promise<JsonObject> {
    return this.object("webHookManagementPost", { body });
  }

  /** `GET /api/v1/webhooks/filters` - Returns a list of all known filters. */
  webHookManagementGetFilters(): Promise<JsonObject> {
    return this.object("webHookManagementGetFilters");
  }

  /** `DELETE /api/v1/webhooks/{id}` - Deletes an existing WebHook registration. */
  webHookManagementDelete(id: string): Promise<JsonObject> {
    return this.object("webHookManagementDelete", { pathParams: { id } });
  }

  /** `GET /api/v1/webhooks/{id}` - Looks up a registered WebHook. */
  webHookManagementLookup(id: string): Promise<JsonObject> {
    return this.object("webHookManagementLookup", { pathParams: { id } });
  }

  /** `PUT /api/v1/webhooks/{id}` - Updates an existing WebHook registration. */
  webHookManagementPut(id: string, body: JsonObject): Promise<JsonObject> {
    return this.object("webHookManagementPut", { pathParams: { id }, body });
  }
}
