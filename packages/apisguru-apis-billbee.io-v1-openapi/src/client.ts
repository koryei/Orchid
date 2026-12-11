/**
 * Zero-dependency TypeScript SDK for the Billbee API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `TextEncoder`, `btoa`. No runtime npm dependencies.
 *
 * Every one of the 76 documented operations is one short row of the
 * {@link ROUTES} table. A single generic method resolves a row into a request,
 * so there is no per-endpoint boilerplate: the typed method surface (see
 * {@link BillbeeClient}) is derived from the table itself and attached with one
 * loop. {@link SDK_ENDPOINTS} declares every operation with 100% parity against
 * `specs/valid/apisguru-apis-billbee.io-v1-openapi.json`.
 */
import type {
  BillbeeClientOptions,
  JsonObject,
  PathParams,
  QueryParams,
  RequestOptions,
  SdkEndpoint,
} from "./types";

export type {
  AuthRefreshHook,
  BillbeeClientOptions,
  EventsQuery,
  InvoiceListQuery,
  Json,
  JsonObject,
  OrdersQuery,
  Paging,
  PathParams,
  ProductsQuery,
  QueryParams,
  QueryValue,
  RequestOptions,
  ReservedAmountQuery,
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
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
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

/** `[method, pathTemplate, returnsArray]` for one operation. */
export type Route = readonly [method: string, path: string, list: boolean];

/** Arguments accepted by a generated operation method. */
export type RouteArgs = {
  pathParams?: PathParams;
  query?: QueryParams;
  body?: unknown;
};

const A = "/api/v1";
const P = `${A}/products`;
const O = `${A}/orders`;
const C = `${A}/customers`;
const S = `${A}/shipment`;
const W = `${A}/webhooks`;
const g = (path: string): Route => ["GET", path, false];
const p = (path: string): Route => ["POST", path, false];
const u = (path: string): Route => ["PUT", path, false];

export const ROUTES = {
  automaticProvisioningCreateAccount: p(`${A}/automaticprovision/createaccount`),
  automaticProvisioningTermsInfo: g(`${A}/automaticprovision/termsinfo`),
  cloudStorageApiGetList: g(`${A}/cloudstorages`),
  customerAddressesGetAll: g(`${A}/customer-addresses`),
  customerAddressesCreate: p(`${A}/customer-addresses`),
  customerAddressesGetOne: g(`${A}/customer-addresses/{id}`),
  customerAddressesUpdate: u(`${A}/customer-addresses/{id}`),
  customerGetAll: g(C),
  customerCreate: p(C),
  customerGetCustomerAddress: g(`${C}/addresses/{id}`),
  customerPatchAddress: ["PATCH", `${C}/addresses/{id}`, false],
  customerUpdateAddress: u(`${C}/addresses/{id}`),
  customerGetOne: g(`${C}/{id}`),
  customerUpdate: u(`${C}/{id}`),
  customerGetCustomerAddresses: g(`${C}/{id}/addresses`),
  customerAddCustomerAddress: p(`${C}/{id}/addresses`),
  customerGetCustomerOrders: g(`${C}/{id}/orders`),
  enumApiGetOrderStates: g(`${A}/enums/orderstates`),
  enumApiGetPaymentTypes: g(`${A}/enums/paymenttypes`),
  enumApiGetShipmentTypes: g(`${A}/enums/shipmenttypes`),
  enumApiGetShippingCarriers: g(`${A}/enums/shippingcarriers`),
  eventApiGetList: g(`${A}/events`),
  layoutApiGetList: g(`${A}/layouts`),
  orderApiGetList: g(O),
  orderApiPostNewOrder: p(O),
  orderApiCreateDeliveryNote: p(`${O}/CreateDeliveryNote/{id}`),
  orderApiCreateInvoice: p(`${O}/CreateInvoice/{id}`),
  orderApiGetPatchableFields: g(`${O}/PatchableFields`),
  orderApiFind: g(`${O}/find/{id}/{partner}`),
  orderApiGetByExtRef: g(`${O}/findbyextref/{extRef}`),
  orderApiGetInvoiceList: g(`${O}/invoices`),
  orderApiGet: g(`${O}/{id}`),
  orderApiPatchOrder: ["PATCH", `${O}/{id}`, false],
  orderApiUpdateState: u(`${O}/{id}/orderstate`),
  orderApiParsePlaceholders: p(`${O}/{id}/parse-placeholders`),
  orderApiSendMessage: p(`${O}/{id}/send-message`),
  orderApiAddShipment: p(`${O}/{id}/shipment`),
  orderApiTagsCreate: p(`${O}/{id}/tags`),
  orderApiTagsUpdate: u(`${O}/{id}/tags`),
  orderApiTriggerEvent: p(`${O}/{id}/trigger-event`),
  articleGetList: g(P),
  articleCreateArticle: p(P),
  articleGetPatchableFields: g(`${P}/PatchableFields`),
  articleGetCategory: g(`${P}/category`),
  articleGetCustomFields: g(`${P}/custom-fields`),
  articleGetCustomField: g(`${P}/custom-fields/{id}`),
  articleDeleteImages: p(`${P}/images/delete`),
  articleDeleteImage: ["DELETE", `${P}/images/{imageId}`, false],
  articleGetImage: g(`${P}/images/{imageId}`),
  articleGetReservedAmount: g(`${P}/reservedamount`),
  articleGetStocks: g(`${P}/stocks`),
  articleUpdateStock: p(`${P}/updatestock`),
  articleUpdateStockCode: p(`${P}/updatestockcode`),
  articleUpdateStockMultiple: ["POST", `${P}/updatestockmultiple`, true],
  articleDeleteArticle: ["DELETE", `${P}/{id}`, false],
  articleGetArticle: g(`${P}/{id}`),
  articlePatchArticle: ["PATCH", `${P}/{id}`, false],
  articleGetImages: g(`${P}/{productId}/images`),
  articlePutImages: u(`${P}/{productId}/images`),
  articleDeleteImageFromProduct: ["DELETE", `${P}/{productId}/images/{imageId}`, false],
  articleGetImageFromProduct: g(`${P}/{productId}/images/{imageId}`),
  articlePutImage: u(`${P}/{productId}/images/{imageId}`),
  searchSearch: p(`${A}/search`),
  shipmentGetPing: g(`${S}/ping`),
  shipmentPostShipment: p(`${S}/shipment`),
  shipmentGetList: g(`${S}/shipments`),
  shipmentGetShippingCarrier: g(`${S}/shippingcarriers`),
  shipmentGetShippingproviders: g(`${S}/shippingproviders`),
  shipmentShipWithLabel: p(`${S}/shipwithlabel`),
  webHookManagementDeleteAll: ["DELETE", W, false],
  webHookManagementGet: ["GET", W, true],
  webHookManagementPost: p(W),
  webHookManagementGetFilters: g(`${W}/filters`),
  webHookManagementDelete: ["DELETE", `${W}/{id}`, false],
  webHookManagementLookup: g(`${W}/{id}`),
  webHookManagementPut: u(`${W}/{id}`),
} satisfies Record<string, Route>;

/** Name of a generated operation method. */
export type RouteName = keyof typeof ROUTES;

/** Operations whose payload is an array rather than an object. */
type ListName = {
  [K in RouteName]: (typeof ROUTES)[K][2] extends true ? K : never;
}[RouteName];

/** Operations whose payload is a single object. */
type ObjectName = Exclude<RouteName, ListName>;

/** Typed method surface generated for every row of {@link ROUTES}. */
export type RouteMethods = {
  [K in ObjectName]: (args?: RouteArgs) => Promise<JsonObject>;
} & {
  [K in ListName]: (args?: RouteArgs) => Promise<JsonObject[]>;
};

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = Object.entries(ROUTES).map(
  ([operationId, [method, path]]) => ({ method, path, operationId })
);

const isObject = (value: unknown): value is JsonObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);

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
}

/** The generated per-route methods every {@link BillbeeClient} instance carries. */
export interface BillbeeClient extends RouteMethods {}

const proto = BillbeeClient.prototype as unknown as Record<string, unknown>;
for (const [name, [method, path, list]] of Object.entries(ROUTES)) {
  proto[name] = function (this: BillbeeClient, args?: RouteArgs): Promise<JsonObject | JsonObject[]> {
    return this.request<unknown>(method, path, args ?? {}).then((value) =>
      list ? (Array.isArray(value) ? (value as JsonObject[]) : []) : isObject(value) ? value : {}
    );
  };
}
