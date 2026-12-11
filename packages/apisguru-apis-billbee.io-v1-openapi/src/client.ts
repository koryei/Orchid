/**
 * Zero-dependency TypeScript SDK for the Billbee API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `TextEncoder`, `btoa`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares every operation with 100% parity against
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

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE"]);

/** Keys that must never be copied onto a plain object (prototype pollution). */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Query parameter names whose values are redacted from error messages. */
const SENSITIVE_QUERY_KEY =
  /^(?:api[-_]?key|access[-_]?token|refresh[-_]?token|id[-_]?token|token|password|secret|client[-_]?secret|authorization)$/i;

/** RFC 7230 token characters allowed in an HTTP header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** A single `.` or `..` path segment. */
const DOT_SEGMENT = /^\.\.?$/;

/**
 * Returns false for keys that could mutate an object prototype when assigned.
 * Used to sanitize untrusted JSON and query maps before they are copied.
 */
export function isSafeKey(key: string): boolean {
  return !UNSAFE_KEYS.has(key);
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

function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing to send an invalid header name");
  }
  return name;
}

function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  const encoded = encodeURIComponent(raw);
  if (DOT_SEGMENT.test(encoded)) {
    throw new Error("Path parameter must not be a dot segment");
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
    for (const key of [...url.searchParams.keys()]) {
      if (SENSITIVE_QUERY_KEY.test(key)) {
        url.searchParams.set(key, "REDACTED");
      }
    }
    return url.toString();
  } catch {
    return "[unparsable-url]";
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
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (basePath.length > 0 && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("Resolved URL escaped the configured base path");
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

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asObject(value: unknown): JsonObject {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as JsonObject) : {};
}

function asArray(value: unknown): JsonObject[] {
  return Array.isArray(value) ? (value as JsonObject[]) : [];
}

/** Typed client for the Billbee REST API v1. */
export class BillbeeClient {
  readonly baseUrl: string;
  private apiKey?: string;
  private readonly username?: string;
  private readonly password?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly refreshAuth?: () => Promise<string | void> | string | void;
  private refreshInFlight: Promise<void> | null = null;

  constructor(options: BillbeeClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.refreshAuth = options.refreshAuth;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T = JsonObject>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    const upper = method.toUpperCase();
    let refreshed = false;
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(upper, url, opts);
      } catch (err) {
        if (!refreshed && this.refreshAuth !== undefined && err instanceof BillbeeApiError && err.status === 401) {
          refreshed = true;
          await this.refreshAuthOnce();
          continue;
        }
        const retryable = err instanceof BillbeeApiError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        const idempotent = IDEMPOTENT_METHODS.has(upper) || (err instanceof BillbeeApiError && err.status === 429);
        if (attempt >= this.maxRetries || !retryable || !idempotent) {
          throw err;
        }
        const hinted =
          err instanceof BillbeeApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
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
    const hook = this.refreshAuth;
    if (hook === undefined) {
      return;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve()
        .then(() => hook())
        .then((next) => {
          if (typeof next === "string" && next.length > 0) {
            this.apiKey = assertSafeHeaderValue(next);
          }
        })
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    await this.refreshInFlight;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (!isSafeKey(key)) continue;
      headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        if (!isSafeKey(key)) continue;
        headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
      }
    }
    if (this.apiKey) {
      headers.set("X-Billbee-Api-Key", assertSafeHeaderValue(this.apiKey));
    }
    if (this.username !== undefined && this.password !== undefined) {
      headers.set("Authorization", basicAuthHeader(this.username, this.password));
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
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onAbort);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new BillbeeApiError(
        `HTTP ${response.status} for ${method} ${redactUrl(url)}`,
        response.status,
        parsed
      );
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
  private object(method: string, path: string, opts?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>(method, path, opts).then(asObject);
  }

  /** Runs an operation returning an array payload. */
  private list(method: string, path: string, opts?: RequestOptions): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(method, path, opts).then(asArray);
  }

  // ---- provisioning -------------------------------------------------------

  /** `POST /api/v1/automaticprovision/createaccount` - Creates a new Billbee user account. */
  automaticProvisioningCreateAccount(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/automaticprovision/createaccount", { body });
  }

  /** `GET /api/v1/automaticprovision/termsinfo` - Returns infos about Billbee terms and conditions. */
  automaticProvisioningTermsInfo(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/automaticprovision/termsinfo");
  }

  // ---- cloud storage ------------------------------------------------------

  /** `GET /api/v1/cloudstorages` - Gets a list of all connected cloud storage devices. */
  cloudStorageApiGetList(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/cloudstorages");
  }

  // ---- customer addresses -------------------------------------------------

  /** `GET /api/v1/customer-addresses` - Get a list of all customer addresses. */
  customerAddressesGetAll(paging: Paging = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customer-addresses", { query: { ...paging } });
  }

  /** `POST /api/v1/customer-addresses` - Creates a new customer address. */
  customerAddressesCreate(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/customer-addresses", { body });
  }

  /** `GET /api/v1/customer-addresses/{id}` - Queries a single customer address by id. */
  customerAddressesGetOne(id: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customer-addresses/{id}", { pathParams: { id } });
  }

  /** `PUT /api/v1/customer-addresses/{id}` - Updates a customer address by id. */
  customerAddressesUpdate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/customer-addresses/{id}", { pathParams: { id }, body });
  }

  // ---- customers ----------------------------------------------------------

  /** `GET /api/v1/customers` - Get a list of all customers. */
  customerGetAll(paging: Paging = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customers", { query: { ...paging } });
  }

  /** `POST /api/v1/customers` - Creates a new customer. */
  customerCreate(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/customers", { body });
  }

  /** `GET /api/v1/customers/addresses/{id}` - Queries a single address from a customer. */
  customerGetCustomerAddress(id: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customers/addresses/{id}", { pathParams: { id } });
  }

  /** `PATCH /api/v1/customers/addresses/{id}` - Updates one or more fields of an address. */
  customerPatchAddress(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PATCH", "/api/v1/customers/addresses/{id}", { pathParams: { id }, body });
  }

  /** `PUT /api/v1/customers/addresses/{id}` - Updates all fields of an address. */
  customerUpdateAddress(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/customers/addresses/{id}", { pathParams: { id }, body });
  }

  /** `GET /api/v1/customers/{id}` - Queries a single customer by id. */
  customerGetOne(id: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customers/{id}", { pathParams: { id } });
  }

  /** `PUT /api/v1/customers/{id}` - Updates a customer by id. */
  customerUpdate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/customers/{id}", { pathParams: { id }, body });
  }

  /** `GET /api/v1/customers/{id}/addresses` - Queries a list of addresses from a customer. */
  customerGetCustomerAddresses(id: number, paging: Paging = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customers/{id}/addresses", { pathParams: { id }, query: { ...paging } });
  }

  /** `POST /api/v1/customers/{id}/addresses` - Adds a new address to a customer. */
  customerAddCustomerAddress(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/customers/{id}/addresses", { pathParams: { id }, body });
  }

  /** `GET /api/v1/customers/{id}/orders` - Queries a list of orders from a customer. */
  customerGetCustomerOrders(id: number, paging: Paging = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/customers/{id}/orders", { pathParams: { id }, query: { ...paging } });
  }

  // ---- enums --------------------------------------------------------------

  /** `GET /api/v1/enums/orderstates` - Returns a list with all defined orderstates. */
  enumApiGetOrderStates(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/enums/orderstates");
  }

  /** `GET /api/v1/enums/paymenttypes` - Returns a list with all defined paymenttypes. */
  enumApiGetPaymentTypes(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/enums/paymenttypes");
  }

  /** `GET /api/v1/enums/shipmenttypes` - Returns a list with all defined shipmenttypes. */
  enumApiGetShipmentTypes(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/enums/shipmenttypes");
  }

  /** `GET /api/v1/enums/shippingcarriers` - Returns a list with all defined shippingcarriers. */
  enumApiGetShippingCarriers(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/enums/shippingcarriers");
  }

  // ---- events and layouts -------------------------------------------------

  /** `GET /api/v1/events` - Get a list of all events optionally filtered by date. */
  eventApiGetList(query: EventsQuery = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/events", { query });
  }

  /** `GET /api/v1/layouts` - Gets a list of all layout templates. */
  layoutApiGetList(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/layouts");
  }

  // ---- orders -------------------------------------------------------------

  /** `GET /api/v1/orders` - Get a list of all orders optionally filtered by date. */
  orderApiGetList(query: OrdersQuery = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/orders", { query });
  }

  /** `POST /api/v1/orders` - Creates a new order in the Billbee account. */
  orderApiPostNewOrder(body: JsonObject, shopId?: number): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders", { query: { shopId }, body });
  }

  /** `POST /api/v1/orders/CreateDeliveryNote/{id}` - Create a delivery note for an existing order. */
  orderApiCreateDeliveryNote(id: number, query: { includePdf?: boolean; sendToCloudId?: number } = {}): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/CreateDeliveryNote/{id}", { pathParams: { id }, query });
  }

  /** `POST /api/v1/orders/CreateInvoice/{id}` - Create an invoice for an existing order. */
  orderApiCreateInvoice(
    id: number,
    query: { includeInvoicePdf?: boolean; templateId?: number; sendToCloudId?: number } = {}
  ): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/CreateInvoice/{id}", { pathParams: { id }, query });
  }

  /** `GET /api/v1/orders/PatchableFields` - Returns a list of patchable order fields. */
  orderApiGetPatchableFields(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/orders/PatchableFields");
  }

  /** `GET /api/v1/orders/find/{id}/{partner}` - Find a single order by its external id. */
  orderApiFind(id: string, partner: string): Promise<JsonObject> {
    return this.object("GET", "/api/v1/orders/find/{id}/{partner}", { pathParams: { id, partner } });
  }

  /** `GET /api/v1/orders/findbyextref/{extRef}` - Get a single order by its external order number. */
  orderApiGetByExtRef(extRef: string): Promise<JsonObject> {
    return this.object("GET", "/api/v1/orders/findbyextref/{extRef}", { pathParams: { extRef } });
  }

  /** `GET /api/v1/orders/invoices` - Get a list of all invoices optionally filtered by date. */
  orderApiGetInvoiceList(query: InvoiceListQuery = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/orders/invoices", { query });
  }

  /** `GET /api/v1/orders/{id}` - Get a single order by its internal billbee id. */
  orderApiGet(id: number, articleTitleSource?: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/orders/{id}", { pathParams: { id }, query: { articleTitleSource } });
  }

  /** `PATCH /api/v1/orders/{id}` - Updates one or more fields of an order. */
  orderApiPatchOrder(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PATCH", "/api/v1/orders/{id}", { pathParams: { id }, body });
  }

  /** `PUT /api/v1/orders/{id}/orderstate` - Changes the main state of a single order. */
  orderApiUpdateState(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/orders/{id}/orderstate", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/parse-placeholders` - Parses a text and replaces all placeholders. */
  orderApiParsePlaceholders(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/{id}/parse-placeholders", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/send-message` - Sends a message to the buyer. */
  orderApiSendMessage(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/{id}/send-message", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/shipment` - Add a shipment to a given order. */
  orderApiAddShipment(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/{id}/shipment", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/tags` - Attach one or more tags to an order. */
  orderApiTagsCreate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/{id}/tags", { pathParams: { id }, body });
  }

  /** `PUT /api/v1/orders/{id}/tags` - Sets the tags attached to an order. */
  orderApiTagsUpdate(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/orders/{id}/tags", { pathParams: { id }, body });
  }

  /** `POST /api/v1/orders/{id}/trigger-event` - Triggers a rule event. */
  orderApiTriggerEvent(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/orders/{id}/trigger-event", { pathParams: { id }, body });
  }

  // ---- products -----------------------------------------------------------

  /** `GET /api/v1/products` - Get a list of all products. */
  articleGetList(query: ProductsQuery = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products", { query });
  }

  /** `POST /api/v1/products` - Creates a new product. */
  articleCreateArticle(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/products", { body });
  }

  /** `GET /api/v1/products/PatchableFields` - Returns a list of patchable product fields. */
  articleGetPatchableFields(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/PatchableFields");
  }

  /** `GET /api/v1/products/category` - Gets a list of all defined categories. */
  articleGetCategory(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/category");
  }

  /** `GET /api/v1/products/custom-fields` - Queries a list of all custom fields. */
  articleGetCustomFields(paging: Paging = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/custom-fields", { query: { ...paging } });
  }

  /** `GET /api/v1/products/custom-fields/{id}` - Queries a single custom field. */
  articleGetCustomField(id: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/custom-fields/{id}", { pathParams: { id } });
  }

  /** `POST /api/v1/products/images/delete` - Delete multiple images by id. */
  articleDeleteImages(imageIds: ReadonlyArray<number>): Promise<JsonObject> {
    return this.object("POST", "/api/v1/products/images/delete", { body: imageIds });
  }

  /** `DELETE /api/v1/products/images/{imageId}` - Deletes a single image by id. */
  articleDeleteImage(imageId: number): Promise<JsonObject> {
    return this.object("DELETE", "/api/v1/products/images/{imageId}", { pathParams: { imageId } });
  }

  /** `GET /api/v1/products/images/{imageId}` - Returns a single image by id. */
  articleGetImage(imageId: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/images/{imageId}", { pathParams: { imageId } });
  }

  /** `GET /api/v1/products/reservedamount` - Queries the reserved amount for a single article. */
  articleGetReservedAmount(query: ReservedAmountQuery): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/reservedamount", { query });
  }

  /** `GET /api/v1/products/stocks` - Query all defined stock locations. */
  articleGetStocks(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/stocks");
  }

  /** `POST /api/v1/products/updatestock` - Update the stock qty of an article. */
  articleUpdateStock(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/products/updatestock", { body });
  }

  /** `POST /api/v1/products/updatestockcode` - Update the stock code of an article. */
  articleUpdateStockCode(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/products/updatestockcode", { body });
  }

  /** `POST /api/v1/products/updatestockmultiple` - Update the stock qty for multiple articles. */
  articleUpdateStockMultiple(body: ReadonlyArray<JsonObject>): Promise<JsonObject[]> {
    return this.list("POST", "/api/v1/products/updatestockmultiple", { body });
  }

  /** `DELETE /api/v1/products/{id}` - Deletes a product. */
  articleDeleteArticle(id: number): Promise<JsonObject> {
    return this.object("DELETE", "/api/v1/products/{id}", { pathParams: { id } });
  }

  /** `GET /api/v1/products/{id}` - Queries a single article by id or by sku. */
  articleGetArticle(id: string, lookupBy?: string): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/{id}", { pathParams: { id }, query: { lookupBy } });
  }

  /** `PATCH /api/v1/products/{id}` - Updates one or more fields of a product. */
  articlePatchArticle(id: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PATCH", "/api/v1/products/{id}", { pathParams: { id }, body });
  }

  /** `GET /api/v1/products/{productId}/images` - Returns a list of all images of the product. */
  articleGetImages(productId: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/{productId}/images", { pathParams: { productId } });
  }

  /** `PUT /api/v1/products/{productId}/images` - Add or replace product images. */
  articlePutImages(productId: number, images: ReadonlyArray<JsonObject>, replace?: boolean): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/products/{productId}/images", {
      pathParams: { productId },
      query: { replace },
      body: images,
    });
  }

  /** `DELETE /api/v1/products/{productId}/images/{imageId}` - Deletes an image from a product. */
  articleDeleteImageFromProduct(productId: number, imageId: number): Promise<JsonObject> {
    return this.object("DELETE", "/api/v1/products/{productId}/images/{imageId}", { pathParams: { productId, imageId } });
  }

  /** `GET /api/v1/products/{productId}/images/{imageId}` - Returns a single product image. */
  articleGetImageFromProduct(productId: number, imageId: number): Promise<JsonObject> {
    return this.object("GET", "/api/v1/products/{productId}/images/{imageId}", { pathParams: { productId, imageId } });
  }

  /** `PUT /api/v1/products/{productId}/images/{imageId}` - Add or update an existing image. */
  articlePutImage(productId: number, imageId: number, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/products/{productId}/images/{imageId}", {
      pathParams: { productId, imageId },
      body,
    });
  }

  // ---- search -------------------------------------------------------------

  /** `POST /api/v1/search` - Search for products, customers and orders. */
  searchSearch(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/search", { body });
  }

  // ---- shipments ----------------------------------------------------------

  /** `GET /api/v1/shipment/ping` - Simple ping endpoint of the shipment api. */
  shipmentGetPing(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/shipment/ping");
  }

  /** `POST /api/v1/shipment/shipment` - Creates a new shipment with the selected shipping provider. */
  shipmentPostShipment(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/shipment/shipment", { body });
  }

  /** `GET /api/v1/shipment/shipments` - Get a list of all shipments optionally filtered by date. */
  shipmentGetList(query: ShipmentsQuery = {}): Promise<JsonObject> {
    return this.object("GET", "/api/v1/shipment/shipments", { query });
  }

  /** `GET /api/v1/shipment/shippingcarriers` - Queries the currently available shipping carriers. */
  shipmentGetShippingCarrier(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/shipment/shippingcarriers");
  }

  /** `GET /api/v1/shipment/shippingproviders` - Query all defined shipping providers. */
  shipmentGetShippingproviders(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/shipment/shippingproviders");
  }

  /** `POST /api/v1/shipment/shipwithlabel` - Creates a shipment for an order. */
  shipmentShipWithLabel(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/shipment/shipwithlabel", { body });
  }

  // ---- webhooks -----------------------------------------------------------

  /** `DELETE /api/v1/webhooks` - Deletes all existing WebHook registrations. */
  webHookManagementDeleteAll(): Promise<JsonObject> {
    return this.object("DELETE", "/api/v1/webhooks");
  }

  /** `GET /api/v1/webhooks` - Gets all registered WebHooks for a given user. */
  webHookManagementGet(): Promise<JsonObject[]> {
    return this.list("GET", "/api/v1/webhooks");
  }

  /** `POST /api/v1/webhooks` - Registers a new WebHook for a given user. */
  webHookManagementPost(body: JsonObject): Promise<JsonObject> {
    return this.object("POST", "/api/v1/webhooks", { body });
  }

  /** `GET /api/v1/webhooks/filters` - Returns a list of all known filters. */
  webHookManagementGetFilters(): Promise<JsonObject> {
    return this.object("GET", "/api/v1/webhooks/filters");
  }

  /** `DELETE /api/v1/webhooks/{id}` - Deletes an existing WebHook registration. */
  webHookManagementDelete(id: string): Promise<JsonObject> {
    return this.object("DELETE", "/api/v1/webhooks/{id}", { pathParams: { id } });
  }

  /** `GET /api/v1/webhooks/{id}` - Looks up a registered WebHook. */
  webHookManagementLookup(id: string): Promise<JsonObject> {
    return this.object("GET", "/api/v1/webhooks/{id}", { pathParams: { id } });
  }

  /** `PUT /api/v1/webhooks/{id}` - Updates an existing WebHook registration. */
  webHookManagementPut(id: string, body: JsonObject): Promise<JsonObject> {
    return this.object("PUT", "/api/v1/webhooks/{id}", { pathParams: { id }, body });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/api/v1/automaticprovision/createaccount", operationId: "automaticProvisioningCreateAccount" },
  { method: "GET", path: "/api/v1/automaticprovision/termsinfo", operationId: "automaticProvisioningTermsInfo" },
  { method: "GET", path: "/api/v1/cloudstorages", operationId: "cloudStorageApiGetList" },
  { method: "GET", path: "/api/v1/customer-addresses", operationId: "customerAddressesGetAll" },
  { method: "POST", path: "/api/v1/customer-addresses", operationId: "customerAddressesCreate" },
  { method: "GET", path: "/api/v1/customer-addresses/{id}", operationId: "customerAddressesGetOne" },
  { method: "PUT", path: "/api/v1/customer-addresses/{id}", operationId: "customerAddressesUpdate" },
  { method: "GET", path: "/api/v1/customers", operationId: "customerGetAll" },
  { method: "POST", path: "/api/v1/customers", operationId: "customerCreate" },
  { method: "GET", path: "/api/v1/customers/addresses/{id}", operationId: "customerGetCustomerAddress" },
  { method: "PATCH", path: "/api/v1/customers/addresses/{id}", operationId: "customerPatchAddress" },
  { method: "PUT", path: "/api/v1/customers/addresses/{id}", operationId: "customerUpdateAddress" },
  { method: "GET", path: "/api/v1/customers/{id}", operationId: "customerGetOne" },
  { method: "PUT", path: "/api/v1/customers/{id}", operationId: "customerUpdate" },
  { method: "GET", path: "/api/v1/customers/{id}/addresses", operationId: "customerGetCustomerAddresses" },
  { method: "POST", path: "/api/v1/customers/{id}/addresses", operationId: "customerAddCustomerAddress" },
  { method: "GET", path: "/api/v1/customers/{id}/orders", operationId: "customerGetCustomerOrders" },
  { method: "GET", path: "/api/v1/enums/orderstates", operationId: "enumApiGetOrderStates" },
  { method: "GET", path: "/api/v1/enums/paymenttypes", operationId: "enumApiGetPaymentTypes" },
  { method: "GET", path: "/api/v1/enums/shipmenttypes", operationId: "enumApiGetShipmentTypes" },
  { method: "GET", path: "/api/v1/enums/shippingcarriers", operationId: "enumApiGetShippingCarriers" },
  { method: "GET", path: "/api/v1/events", operationId: "eventApiGetList" },
  { method: "GET", path: "/api/v1/layouts", operationId: "layoutApiGetList" },
  { method: "GET", path: "/api/v1/orders", operationId: "orderApiGetList" },
  { method: "POST", path: "/api/v1/orders", operationId: "orderApiPostNewOrder" },
  { method: "POST", path: "/api/v1/orders/CreateDeliveryNote/{id}", operationId: "orderApiCreateDeliveryNote" },
  { method: "POST", path: "/api/v1/orders/CreateInvoice/{id}", operationId: "orderApiCreateInvoice" },
  { method: "GET", path: "/api/v1/orders/PatchableFields", operationId: "orderApiGetPatchableFields" },
  { method: "GET", path: "/api/v1/orders/find/{id}/{partner}", operationId: "orderApiFind" },
  { method: "GET", path: "/api/v1/orders/findbyextref/{extRef}", operationId: "orderApiGetByExtRef" },
  { method: "GET", path: "/api/v1/orders/invoices", operationId: "orderApiGetInvoiceList" },
  { method: "GET", path: "/api/v1/orders/{id}", operationId: "orderApiGet" },
  { method: "PATCH", path: "/api/v1/orders/{id}", operationId: "orderApiPatchOrder" },
  { method: "PUT", path: "/api/v1/orders/{id}/orderstate", operationId: "orderApiUpdateState" },
  { method: "POST", path: "/api/v1/orders/{id}/parse-placeholders", operationId: "orderApiParsePlaceholders" },
  { method: "POST", path: "/api/v1/orders/{id}/send-message", operationId: "orderApiSendMessage" },
  { method: "POST", path: "/api/v1/orders/{id}/shipment", operationId: "orderApiAddShipment" },
  { method: "POST", path: "/api/v1/orders/{id}/tags", operationId: "orderApiTagsCreate" },
  { method: "PUT", path: "/api/v1/orders/{id}/tags", operationId: "orderApiTagsUpdate" },
  { method: "POST", path: "/api/v1/orders/{id}/trigger-event", operationId: "orderApiTriggerEvent" },
  { method: "GET", path: "/api/v1/products", operationId: "articleGetList" },
  { method: "POST", path: "/api/v1/products", operationId: "articleCreateArticle" },
  { method: "GET", path: "/api/v1/products/PatchableFields", operationId: "articleGetPatchableFields" },
  { method: "GET", path: "/api/v1/products/category", operationId: "articleGetCategory" },
  { method: "GET", path: "/api/v1/products/custom-fields", operationId: "articleGetCustomFields" },
  { method: "GET", path: "/api/v1/products/custom-fields/{id}", operationId: "articleGetCustomField" },
  { method: "POST", path: "/api/v1/products/images/delete", operationId: "articleDeleteImages" },
  { method: "DELETE", path: "/api/v1/products/images/{imageId}", operationId: "articleDeleteImage" },
  { method: "GET", path: "/api/v1/products/images/{imageId}", operationId: "articleGetImage" },
  { method: "GET", path: "/api/v1/products/reservedamount", operationId: "articleGetReservedAmount" },
  { method: "GET", path: "/api/v1/products/stocks", operationId: "articleGetStocks" },
  { method: "POST", path: "/api/v1/products/updatestock", operationId: "articleUpdateStock" },
  { method: "POST", path: "/api/v1/products/updatestockcode", operationId: "articleUpdateStockCode" },
  { method: "POST", path: "/api/v1/products/updatestockmultiple", operationId: "articleUpdateStockMultiple" },
  { method: "DELETE", path: "/api/v1/products/{id}", operationId: "articleDeleteArticle" },
  { method: "GET", path: "/api/v1/products/{id}", operationId: "articleGetArticle" },
  { method: "PATCH", path: "/api/v1/products/{id}", operationId: "articlePatchArticle" },
  { method: "GET", path: "/api/v1/products/{productId}/images", operationId: "articleGetImages" },
  { method: "PUT", path: "/api/v1/products/{productId}/images", operationId: "articlePutImages" },
  { method: "DELETE", path: "/api/v1/products/{productId}/images/{imageId}", operationId: "articleDeleteImageFromProduct" },
  { method: "GET", path: "/api/v1/products/{productId}/images/{imageId}", operationId: "articleGetImageFromProduct" },
  { method: "PUT", path: "/api/v1/products/{productId}/images/{imageId}", operationId: "articlePutImage" },
  { method: "POST", path: "/api/v1/search", operationId: "searchSearch" },
  { method: "GET", path: "/api/v1/shipment/ping", operationId: "shipmentGetPing" },
  { method: "POST", path: "/api/v1/shipment/shipment", operationId: "shipmentPostShipment" },
  { method: "GET", path: "/api/v1/shipment/shipments", operationId: "shipmentGetList" },
  { method: "GET", path: "/api/v1/shipment/shippingcarriers", operationId: "shipmentGetShippingCarrier" },
  { method: "GET", path: "/api/v1/shipment/shippingproviders", operationId: "shipmentGetShippingproviders" },
  { method: "POST", path: "/api/v1/shipment/shipwithlabel", operationId: "shipmentShipWithLabel" },
  { method: "DELETE", path: "/api/v1/webhooks", operationId: "webHookManagementDeleteAll" },
  { method: "GET", path: "/api/v1/webhooks", operationId: "webHookManagementGet" },
  { method: "POST", path: "/api/v1/webhooks", operationId: "webHookManagementPost" },
  { method: "GET", path: "/api/v1/webhooks/filters", operationId: "webHookManagementGetFilters" },
  { method: "DELETE", path: "/api/v1/webhooks/{id}", operationId: "webHookManagementDelete" },
  { method: "GET", path: "/api/v1/webhooks/{id}", operationId: "webHookManagementLookup" },
  { method: "PUT", path: "/api/v1/webhooks/{id}", operationId: "webHookManagementPut" },
];
