/**
 * Zero-dependency TypeScript SDK for the VTEX Orders API.
 *
 * Built only on Web Standards (`fetch`, `URL`, `Headers`, `AbortController`),
 * so it runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = { readonly [key: string]: QueryValue };

export type PathParams = { readonly [key: string]: string };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly appKey?: string;
  readonly appToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface OrderReceipt {
  readonly date: string;
  readonly orderId: string;
  readonly receipt: string | null;
}

export interface Paging {
  readonly currentPage: number;
  readonly pages: number;
  readonly perPage: number;
  readonly total: number;
}

export interface OrderListResponse {
  readonly list: readonly OrderSummary[];
  readonly paging: Paging;
  readonly facets: readonly Json[];
  readonly stats?: Json;
}

export interface OrderSummary {
  readonly orderId: string;
  readonly creationDate: string;
  readonly clientName: string;
  readonly status: string;
  readonly statusDescription: string;
  readonly sequence: string;
  readonly salesChannel: string;
  readonly totalValue: number;
  readonly totalItems: number;
  readonly origin: string;
  readonly [key: string]: Json | undefined;
}

export interface WindowToChangeSeller {
  readonly waitingTime: number;
}

export interface CancelOrderRequest {
  readonly reason?: string;
}

export interface RegisterChangeRequest {
  readonly requestId?: string;
  readonly reason: string;
  readonly discountValue?: number;
  readonly incrementValue?: number;
  readonly itemsAdded?: readonly { readonly id: string; readonly quantity: number; readonly price?: number }[];
  readonly itemsRemoved?: readonly { readonly id: string; readonly quantity: number; readonly price?: number }[];
}

export interface AddLogRequest {
  readonly source: string;
  readonly message: string;
}

export interface InvoiceItem {
  readonly id: string;
  readonly price: number;
  readonly quantity: number;
  readonly description?: string;
}

export interface InvoiceNotificationRequest {
  readonly type: "Input" | "Output";
  readonly issuanceDate: string;
  readonly invoiceNumber: string;
  readonly invoiceValue: string;
  readonly items: readonly InvoiceItem[];
  readonly invoiceKey?: string | null;
  readonly invoiceUrl?: string | null;
  readonly courier?: string | null;
  readonly trackingNumber?: string | null;
  readonly trackingUrl?: string | null;
  readonly dispatchedDate?: string | null;
  readonly embeddedInvoice?: string | null;
}

export interface SendTrackingNumberRequest {
  readonly trackingNumber: string;
  readonly trackingUrl?: string;
  readonly courier?: string;
  readonly dispatchedDate?: string;
}

export interface TrackingEvent {
  readonly city: string;
  readonly date: string;
  readonly description: string;
  readonly state: string;
}

export interface UpdateTrackingStatusRequest {
  readonly isDelivered: boolean;
  readonly deliveredDate?: string;
  readonly events?: readonly TrackingEvent[];
}

export interface FeedConfigurationRequest {
  readonly filter: {
    readonly type: "FromWorkflow" | "FromOrders";
    readonly status?: readonly string[];
    readonly expression?: string;
    readonly disableSingleFire?: boolean;
  };
  readonly queue: {
    readonly MessageRetentionPeriodInSeconds?: number;
    readonly visibilityTimeoutInSeconds?: number;
  };
}

export interface HookConfigurationRequest {
  readonly filter: {
    readonly type: "FromWorkflow" | "FromOrders";
    readonly status?: readonly string[];
    readonly expression?: string;
    readonly disableSingleFire?: boolean;
  };
  readonly hook: {
    readonly url: string;
    readonly headers?: { readonly [key: string]: string };
  };
}

export interface FeedItem {
  readonly eventId: string;
  readonly handle: string;
  readonly domain: string;
  readonly state: string;
  readonly lastState: string;
  readonly orderId: string;
  readonly lastChange: string;
  readonly currentChange: string;
}

export interface CommitFeedRequest {
  readonly handles: readonly string[];
}

export interface JsonataRequest {
  readonly Document: string;
  readonly Expression: string;
}

export interface ConversationMessage {
  readonly id: string;
  readonly subject: string;
  readonly firstWords: string;
  readonly body: string;
  readonly hasAttachment: boolean;
  readonly attachmentNames: readonly string[];
  readonly date: string;
}

export interface PaymentTransaction {
  readonly status: string;
  readonly isActive: boolean;
  readonly transactionId: string;
  readonly merchantName: string;
  readonly payments: readonly Json[];
}

export interface ExportReportEntry {
  readonly id: string;
  readonly cancelled: boolean;
  readonly email: string;
  readonly hostUri: string;
  readonly query: string;
  readonly filter: string;
  readonly utcTime: string;
  readonly dateOfRequest: string;
  readonly startDate: string;
  readonly lasUpdateTime: string;
  readonly instanceId: string;
  readonly publishId: string;
  readonly linkToDownload: string;
  readonly completedDate: string;
  readonly rowsProcessed: number;
  readonly rowNumber: number;
}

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

const DEFAULT_BASE_URL = "https://vtex.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function safeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function pathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: PathParams, query?: QueryParams): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return pathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/checkout/pvt/configuration/window-to-change-seller", operationId: "GetWindowToChangeSeller" },
  { method: "POST", path: "/api/checkout/pvt/configuration/window-to-change-seller", operationId: "UpdateWindowToChangeSeller" },
  { method: "GET", path: "/api/oms/pvt/admin/reports/completed", operationId: "StatusCompleted" },
  { method: "GET", path: "/api/oms/pvt/admin/reports/inprogress", operationId: "StatusInProgress" },
  { method: "GET", path: "/api/oms/pvt/feed/orders/status", operationId: "Getfeedorderstatus" },
  { method: "GET", path: "/api/oms/pvt/orders", operationId: "ListOrders" },
  { method: "GET", path: "/api/oms/pvt/orders/{orderId}", operationId: "GetOrder" },
  { method: "POST", path: "/api/oms/pvt/orders/{orderId}/cancel", operationId: "CancelOrder" },
  { method: "POST", path: "/api/oms/pvt/orders/{orderId}/changes", operationId: "RegisterChange" },
  { method: "GET", path: "/api/oms/pvt/orders/{orderId}/conversation-message", operationId: "GetConversation" },
  { method: "POST", path: "/api/oms/pvt/orders/{orderId}/interactions", operationId: "AddLog" },
  { method: "POST", path: "/api/oms/pvt/orders/{orderId}/invoice", operationId: "InvoiceNotification" },
  { method: "PATCH", path: "/api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}", operationId: "Updatepartialinvoice.SendTrackingNumber" },
  { method: "PUT", path: "/api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}/tracking", operationId: "UpdateTrackingStatus" },
  { method: "GET", path: "/api/oms/pvt/orders/{orderId}/payment-transaction", operationId: "GetPaymenttransaction" },
  { method: "POST", path: "/api/oms/pvt/orders/{orderId}/payments/{paymentId}/payment-notification", operationId: "SendPaymentNotification" },
  { method: "POST", path: "/api/oms/pvt/orders/{orderId}/start-handling", operationId: "StartHandling" },
  { method: "GET", path: "/api/oms/user/orders", operationId: "Userorderslist" },
  { method: "GET", path: "/api/oms/user/orders/{orderId}", operationId: "Userorderdetails" },
  { method: "POST", path: "/api/orders/expressions/jsonata", operationId: "TestJSONataExpression" },
  { method: "GET", path: "/api/orders/feed", operationId: "Getfeedorderstatus1" },
  { method: "POST", path: "/api/orders/feed", operationId: "Commititemfeedorderstatus" },
  { method: "DELETE", path: "/api/orders/feed/config", operationId: "FeedConfigurationDelete" },
  { method: "GET", path: "/api/orders/feed/config", operationId: "GetFeedConfiguration" },
  { method: "POST", path: "/api/orders/feed/config", operationId: "FeedConfiguration" },
  { method: "DELETE", path: "/api/orders/hook/config", operationId: "DeleteHookConfiguration" },
  { method: "GET", path: "/api/orders/hook/config", operationId: "GetHookConfiguration" },
  { method: "POST", path: "/api/orders/hook/config", operationId: "HookConfiguration" },
];

export interface ListOrdersQuery {
  readonly orderBy?: string;
  readonly page?: number;
  readonly per_page?: number;
  readonly f_creationDate: string;
  readonly f_hasInputInvoice?: boolean;
  readonly q?: string;
  readonly utc?: number;
  readonly f_shippingEstimate?: string;
  readonly f_invoicedDate?: string;
  readonly f_authorizedDate?: string;
  readonly f_UtmSource?: string;
  readonly f_sellerNames?: string;
  readonly f_callCenterOperatorName?: string;
  readonly f_salesChannel?: string;
  readonly salesChannelId?: string;
  readonly f_affiliateId?: string;
  readonly f_status?: string;
  readonly incompleteOrders?: boolean;
  readonly f_paymentNames?: string;
  readonly f_RnB?: string;
  readonly searchField?: string;
  readonly f_isInstore?: boolean;
}

export interface UserOrdersQuery {
  readonly clientEmail: string;
  readonly page: string;
  readonly per_page: string;
}

export interface HookConfigQuery {
  readonly clientEmail?: string;
  readonly page?: string;
  readonly per_page?: string;
}

export class VtexOrdersClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = safeHeader(key, value);
    }
    if (config.appKey) headers["X-VTEX-API-AppKey"] = safeHeader("X-VTEX-API-AppKey", config.appKey);
    if (config.appToken) headers["X-VTEX-API-AppToken"] = safeHeader("X-VTEX-API-AppToken", config.appToken);
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, safeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`VTEX request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  getWindowToChangeSeller(): Promise<number> {
    return this.request<number>("GET", "/api/checkout/pvt/configuration/window-to-change-seller");
  }

  updateWindowToChangeSeller(window: WindowToChangeSeller): Promise<void> {
    return this.request<void>("POST", "/api/checkout/pvt/configuration/window-to-change-seller", undefined, { body: window });
  }

  statusCompleted(): Promise<ExportReportEntry[]> {
    return this.request<ExportReportEntry[]>("GET", "/api/oms/pvt/admin/reports/completed");
  }

  statusInProgress(): Promise<ExportReportEntry[]> {
    return this.request<ExportReportEntry[]>("GET", "/api/oms/pvt/admin/reports/inprogress");
  }

  getFeedOrderStatus(maxLot: string): Promise<Json> {
    return this.request<Json>("GET", "/api/oms/pvt/feed/orders/status", undefined, { query: { maxLot } });
  }

  listOrders(params: ListOrdersQuery): Promise<OrderListResponse> {
    return this.request<OrderListResponse>("GET", "/api/oms/pvt/orders", undefined, { query: { ...params } });
  }

  getOrder(orderId: string): Promise<Json> {
    return this.request<Json>("GET", "/api/oms/pvt/orders/{orderId}", { orderId });
  }

  cancelOrder(orderId: string, payload: CancelOrderRequest = {}): Promise<OrderReceipt> {
    return this.request<OrderReceipt>("POST", "/api/oms/pvt/orders/{orderId}/cancel", { orderId }, { body: payload });
  }

  registerChange(orderId: string, payload: RegisterChangeRequest): Promise<OrderReceipt> {
    return this.request<OrderReceipt>("POST", "/api/oms/pvt/orders/{orderId}/changes", { orderId }, { body: payload });
  }

  getConversation(orderId: string, reason?: string): Promise<ConversationMessage[]> {
    return this.request<ConversationMessage[]>("GET", "/api/oms/pvt/orders/{orderId}/conversation-message", { orderId }, {
      query: { reason },
    });
  }

  addLog(orderId: string, payload: AddLogRequest): Promise<void> {
    return this.request<void>("POST", "/api/oms/pvt/orders/{orderId}/interactions", { orderId }, { body: payload });
  }

  invoiceNotification(orderId: string, payload: InvoiceNotificationRequest): Promise<OrderReceipt> {
    return this.request<OrderReceipt>("POST", "/api/oms/pvt/orders/{orderId}/invoice", { orderId }, { body: payload });
  }

  sendTrackingNumber(orderId: string, invoiceNumber: string, payload: SendTrackingNumberRequest): Promise<OrderReceipt> {
    return this.request<OrderReceipt>(
      "PATCH",
      "/api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}",
      { orderId, invoiceNumber },
      { body: payload }
    );
  }

  updateTrackingStatus(orderId: string, invoiceNumber: string, payload: UpdateTrackingStatusRequest): Promise<OrderReceipt> {
    return this.request<OrderReceipt>(
      "PUT",
      "/api/oms/pvt/orders/{orderId}/invoice/{invoiceNumber}/tracking",
      { orderId, invoiceNumber },
      { body: payload }
    );
  }

  getPaymentTransaction(orderId: string): Promise<PaymentTransaction> {
    return this.request<PaymentTransaction>("GET", "/api/oms/pvt/orders/{orderId}/payment-transaction", { orderId });
  }

  sendPaymentNotification(orderId: string, paymentId: string): Promise<void> {
    return this.request<void>(
      "POST",
      "/api/oms/pvt/orders/{orderId}/payments/{paymentId}/payment-notification",
      { orderId, paymentId }
    );
  }

  startHandling(orderId: string): Promise<void> {
    return this.request<void>("POST", "/api/oms/pvt/orders/{orderId}/start-handling", { orderId });
  }

  userOrdersList(params: UserOrdersQuery): Promise<OrderListResponse> {
    return this.request<OrderListResponse>("GET", "/api/oms/user/orders", undefined, { query: { ...params } });
  }

  userOrderDetails(orderId: string, clientEmail: string): Promise<Json> {
    return this.request<Json>("GET", "/api/oms/user/orders/{orderId}", { orderId }, { query: { clientEmail } });
  }

  testJsonataExpression(payload: JsonataRequest): Promise<string> {
    return this.request<string>("POST", "/api/orders/expressions/jsonata", undefined, { body: payload });
  }

  getFeedItems(maxlot: string): Promise<FeedItem[]> {
    return this.request<FeedItem[]>("GET", "/api/orders/feed", undefined, { query: { maxlot } });
  }

  commitFeedItems(payload: CommitFeedRequest): Promise<Json> {
    return this.request<Json>("POST", "/api/orders/feed", undefined, { body: payload });
  }

  deleteFeedConfiguration(): Promise<void> {
    return this.request<void>("DELETE", "/api/orders/feed/config");
  }

  getFeedConfiguration(): Promise<Json> {
    return this.request<Json>("GET", "/api/orders/feed/config");
  }

  configureFeed(payload: FeedConfigurationRequest): Promise<void> {
    return this.request<void>("POST", "/api/orders/feed/config", undefined, { body: payload });
  }

  deleteHookConfiguration(): Promise<void> {
    return this.request<void>("DELETE", "/api/orders/hook/config");
  }

  getHookConfiguration(params: HookConfigQuery = {}): Promise<Json> {
    return this.request<Json>("GET", "/api/orders/hook/config", undefined, { query: { ...params } });
  }

  configureHook(payload: HookConfigurationRequest): Promise<Json> {
    return this.request<Json>("POST", "/api/orders/hook/config", undefined, { body: payload });
  }
}

export function createClient(config: ClientConfig = {}): VtexOrdersClient {
  return new VtexOrdersClient(config);
}
