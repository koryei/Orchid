/**
 * Zero-dependency TypeScript SDK for the ChannelShipper & Royal Mail Public API
 * (`apisguru-apis-royalmail.com-click-and-drop-1.0.0-swagger`).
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
  { method: "GET", path: "/orders", operationId: "GetOrdersAsync" },
  { method: "POST", path: "/orders", operationId: "CreateOrdersAsync" },
  { method: "GET", path: "/orders/full", operationId: "GetOrdersWithDetailsAsync" },
  { method: "PUT", path: "/orders/status", operationId: "UpdateOrdersStatusAsync" },
  { method: "DELETE", path: "/orders/{orderIdentifiers}", operationId: "DeleteOrdersAsync" },
  { method: "GET", path: "/orders/{orderIdentifiers}", operationId: "GetSpecificOrdersAsync" },
  { method: "GET", path: "/orders/{orderIdentifiers}/full", operationId: "GetSpecificOrdersWithDetailsAsync" },
  { method: "GET", path: "/orders/{orderIdentifiers}/label", operationId: "GetOrdersLabelAsync" },
  { method: "GET", path: "/version", operationId: "GetVersionAsync" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ISO-8601 date-time string. */
export type DateTime = string;

/** Address used for recipients, senders and billing. */
export interface AddressRequest {
  addressLine1: string;
  city: string;
  countryCode: string;
  addressLine2?: string;
  addressLine3?: string;
  companyName?: string;
  county?: string;
  fullName?: string;
  postcode?: string;
}

/** Recipient of a shipment, either inline or referenced from the address book. */
export interface RecipientDetailsRequest {
  address?: AddressRequest;
  addressBookReference?: string;
  emailAddress?: string;
  phoneNumber?: string;
}

/** Sender details of a shipment. */
export interface SenderDetailsRequest {
  emailAddress?: string;
  phoneNumber?: string;
  tradingName?: string;
}

/** Billing details, required when billing must differ from the shipping address. */
export interface BillingDetailsRequest {
  address?: AddressRequest;
  emailAddress?: string;
  phoneNumber?: string;
}

/** Physical dimensions of a package in millimetres. */
export interface DimensionsRequest {
  heightInMms: number;
  widthInMms: number;
  depthInMms: number;
}

/** Customs declaration categories accepted for a product item. */
export type CustomsDeclarationCategory =
  | "none"
  | "gift"
  | "commercialSample"
  | "documents"
  | "other"
  | "returnedGoods"
  | "saleOfGoods"
  | "mixedContent";

/** One product item contained in a package. */
export interface ProductItemRequest {
  quantity: number;
  SKU?: string;
  customsCode?: string;
  customsDeclarationCategory?: CustomsDeclarationCategory;
  customsDescription?: string;
  extendedCustomsDescription?: string;
  name?: string;
  originCountryCode?: string;
  requiresExportLicence?: boolean;
  unitValue?: number;
  unitWeightInGrams?: number;
}

/** One package of an order. */
export interface ShipmentPackageRequest {
  weightInGrams: number;
  packageFormatIdentifier: string;
  contents?: ProductItemRequest[];
  customPackageFormatIdentifier?: string;
  dimensions?: DimensionsRequest;
}

/** Free-form key/value tag attached to an order. */
export interface TagRequest {
  key?: string;
  value?: string;
}

/** Postage service selection and delivery options. */
export interface PostageDetailsRequest {
  AIRNumber?: string;
  IOSSNumber?: string;
  carrierName?: string;
  commercialInvoiceDate?: DateTime;
  commercialInvoiceNumber?: string;
  consequentialLoss?: number;
  department?: string;
  guaranteedSaturdayDelivery?: boolean;
  isLocalCollect?: boolean;
  receiveEmailNotification?: boolean;
  receiveSmsNotification?: boolean;
  requestSignatureUponDelivery?: boolean;
  requiresExportLicense?: boolean;
  safePlace?: string;
  sendNotificationsTo?: "sender" | "recipient" | "billing";
  serviceCode?: string;
  serviceRegisterCode?: string;
}

/** Label generation options for a created order. */
export interface LabelGenerationRequest {
  includeLabelInResponse: boolean;
  includeCN?: boolean;
  includeReturnsLabel?: boolean;
}

/** A single order to create. */
export interface CreateOrderRequest {
  recipient: RecipientDetailsRequest;
  orderDate: DateTime;
  subtotal: number;
  shippingCostCharged: number;
  total: number;
  billing?: BillingDetailsRequest;
  currencyCode?: string;
  customsDutyCosts?: number;
  label?: LabelGenerationRequest;
  orderReference?: string;
  otherCosts?: number;
  packages?: ShipmentPackageRequest[];
  plannedDespatchDate?: DateTime;
  postageDetails?: PostageDetailsRequest;
  sender?: SenderDetailsRequest;
  specialInstructions?: string;
  tags?: TagRequest[];
}

/** Batch request creating one or more orders. */
export interface CreateOrdersRequest {
  items: CreateOrderRequest[];
}

/** Error raised while generating the label of a created order. */
export interface CreateOrderLabelErrorResponse {
  message?: string;
}

/** Field level validation error. */
export interface OrderFieldResponse {
  fieldName?: string;
  value?: string;
}

/** Validation error for a single order. */
export interface CreateOrderErrorResponse {
  errorCode?: number;
  errorMessage?: string;
  fields?: OrderFieldResponse[];
}

/** Order that could not be created, with its errors. */
export interface FailedOrderResponse {
  errors?: CreateOrderErrorResponse[];
  order?: CreateOrderRequest;
}

/** Result of a single created order. */
export interface CreateOrderResponse {
  orderIdentifier: number;
  createdOn: DateTime;
  label?: string;
  labelErrors?: CreateOrderLabelErrorResponse[];
  manifestedOn?: DateTime;
  orderDate?: DateTime;
  orderReference?: string;
  printedOn?: DateTime;
  shippedOn?: DateTime;
  trackingNumber?: string;
}

/** Result of a create-orders batch. */
export interface CreateOrdersResponse {
  createdOrders?: CreateOrderResponse[];
  errorsCount?: number;
  failedOrders?: FailedOrderResponse[];
  successCount?: number;
}

/** Summary of one order. */
export interface GetOrderInfoResource {
  orderIdentifier: number;
  createdOn: DateTime;
  manifestedOn?: DateTime;
  orderDate?: DateTime;
  orderReference?: string;
  printedOn?: DateTime;
  shippedOn?: DateTime;
  trackingNumber?: string;
}

/** Page of order summaries. */
export interface GetOrdersResponse {
  continuationToken?: string;
  orders?: GetOrderInfoResource[];
}

/** One order line of a detailed order. */
export interface GetOrderLineResult {
  quantity: number;
  SKU?: string;
  customsCode?: string;
  lineTotal?: number;
  name?: string;
  unitValue?: number;
}

/** Postal address of a detailed order. */
export interface GetPostalDetailsResult {
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  city?: string;
  companyName?: string;
  countryCode?: string;
  county?: string;
  emailAddress?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  postcode?: string;
  title?: string;
}

/** Shipping details of a detailed order. */
export interface GetShippingDetailsResult {
  shippingCost: number;
  guaranteedSaturdayDelivery?: boolean;
  isLocalCollect?: boolean;
  receiveEmailNotification?: boolean;
  receiveSmsNotification?: boolean;
  requestSignatureUponDelivery?: boolean;
  serviceCode?: string;
  shippingCarrier?: string;
  shippingService?: string;
  shippingTrackingStatus?: string;
  trackingNumber?: string;
}

/** Tag of a detailed order. */
export interface GetTagDetailsResult {
  key?: string;
  value?: string;
}

/** Full details of one order. */
export interface GetOrderDetailsResource {
  subtotal: number;
  shippingCostCharged: number;
  orderDiscount: number;
  total: number;
  weightInGrams: number;
  shippingDetails: GetShippingDetailsResult;
  shippingInfo: GetPostalDetailsResult;
  billingInfo: GetPostalDetailsResult;
  orderLines: GetOrderLineResult[];
  AIRNumber?: string;
  accountBatchNumber?: string;
  channel?: string;
  channelShippingMethod?: string;
  commercialInvoiceDate?: DateTime;
  commercialInvoiceNumber?: string;
  createdOn?: DateTime;
  currencyCode?: string;
  department?: string;
  despatchedByOtherCourierOn?: DateTime;
  manifestedOn?: DateTime;
  marketplaceTypeName?: string;
  orderDate?: DateTime;
  orderIdentifier?: number;
  orderReference?: string;
  orderStatus?: string;
  packageSize?: string;
  pickerSpecialInstructions?: string;
  postageAppliedOn?: DateTime;
  printedOn?: DateTime;
  requiresExportLicense?: boolean;
  shippedOn?: DateTime;
  specialInstructions?: string;
  tags?: GetTagDetailsResult[];
  tradingName?: string;
}

/** Page of detailed orders. */
export interface GetOrdersDetailsResponse {
  continuationToken?: string;
  orders?: GetOrderDetailsResource[];
}

/** Status values accepted when updating an order. */
export type OrderStatusUpdate = "new" | "despatchedByOtherCourier" | "despatched";

/** Status change for a single order. */
export interface UpdateOrderStatusRequest {
  orderIdentifier?: number;
  orderReference?: string;
  status?: OrderStatusUpdate;
  despatchDate?: DateTime;
  shippingCarrier?: string;
  shippingService?: string;
  trackingNumber?: string;
}

/** Batch status change request. */
export interface UpdateOrdersStatusRequest {
  items?: UpdateOrderStatusRequest[];
}

/** Error preventing one order from being updated. */
export interface OrderUpdateError {
  code?: string;
  message?: string;
  orderIdentifier?: number;
  orderReference?: string;
  status?: string;
}

/** Successfully updated order. */
export interface UpdatedOrderInfo {
  orderIdentifier?: number;
  orderReference?: string;
  status?: string;
}

/** Result of a status update batch. */
export interface UpdateOrderStatusResponse {
  errors?: OrderUpdateError[];
  updatedOrders?: UpdatedOrderInfo[];
}

/** Deleted order summary. */
export interface DeletedOrderInfo {
  orderIdentifier?: number;
  orderInfo?: string;
  orderReference?: string;
}

/** Error raised for one order during a delete. */
export interface OrderErrorInfo {
  code?: string;
  message?: string;
  orderIdentifier?: number;
  orderReference?: string;
}

/** Result of a delete-orders call. */
export interface DeleteOrdersResource {
  deletedOrders?: DeletedOrderInfo[];
  errors?: OrderErrorInfo[];
}

/** Per-order error returned by retrieve calls. */
export interface OrderErrorResponse {
  accountOrderNumber?: number;
  channelOrderReference?: string;
  code?: string;
  message?: string;
}

/** Generic API error envelope. */
export interface ErrorResponse {
  message: string;
  code?: string;
  details?: string;
}

/** API version information. */
export interface GetVersionResource {
  releaseDate: DateTime;
  build?: string;
  commit?: string;
  release?: string;
}

/** Document kinds that can be rendered for an order. */
export type DocumentType = "postageLabel" | "despatchNote" | "CN22" | "CN23";

/** Query parameters of the paged order listings. */
export interface OrdersQueryParams {
  pageSize?: number;
  startDateTime?: DateTime;
  endDateTime?: DateTime;
  continuationToken?: string;
}

/** Query parameters of the label endpoint. */
export interface LabelQueryParams {
  documentType: DocumentType;
  includeReturnsLabel?: boolean;
  includeCN?: boolean;
}

/** Binary document returned by the label endpoint. */
export interface LabelDocument {
  contentType: string;
  bytes: Uint8Array;
}

/** Order identifiers, either as the documented raw path value or as a list. */
export type OrderIdentifiers = string | number | readonly (string | number)[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root including the `/api/v1` server prefix. */
  baseUrl?: string;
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

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://api.parcel.royalmail.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafePathValue(value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (value.includes("..")) {
    throw new Error("Path traversal is not allowed in path parameters");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function retryDelayMs(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Render the `orderIdentifiers` path parameter.
 *
 * A single number or a raw string is used verbatim (the documented format is
 * `"reference";1001;"Reference%3BWith%3BSpecial%3BSymbols!"`). An array is
 * rendered as `;`-separated values where strings are percent-encoded and
 * wrapped in double quotes and numbers are emitted as integers.
 */
export function formatOrderIdentifiers(value: OrderIdentifiers): string {
  if (typeof value === "number") {
    if (!Number.isInteger(value)) {
      throw new Error("orderIdentifiers numbers must be integers");
    }
    return String(value);
  }
  if (typeof value === "string") {
    if (value.length === 0) {
      throw new Error("orderIdentifiers must not be empty");
    }
    return assertSafePathValue(value);
  }
  if (value.length === 0) {
    throw new Error("orderIdentifiers must not be empty");
  }
  return value
    .map((entry) =>
      typeof entry === "number" ? String(entry) : `"${encodeURIComponent(assertSafePathValue(entry))}"`
    )
    .join(";");
}

/**
 * Typed client for the ChannelShipper & Royal Mail Public API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: "Bearer token" } });
 * const version = await client.getVersion();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Build a concrete path, substituting `{name}` placeholders. */
  buildPath(path: string, params: Record<string, string> = {}): string {
    return path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return value;
    });
  }

  /** `GET /orders` — retrieve a pageable list of orders. */
  async getOrders(params: OrdersQueryParams = {}, options: RequestOptions = {}): Promise<GetOrdersResponse> {
    return this.request<GetOrdersResponse>("GET", "/orders", this.pageQuery(params), undefined, options);
  }

  /** `POST /orders` — create one or more orders. */
  async createOrders(body: CreateOrdersRequest, options: RequestOptions = {}): Promise<CreateOrdersResponse> {
    return this.request<CreateOrdersResponse>("POST", "/orders", {}, body, options);
  }

  /** `GET /orders/full` — retrieve a pageable list of orders with details. */
  async getOrdersWithDetails(
    params: OrdersQueryParams = {},
    options: RequestOptions = {}
  ): Promise<GetOrdersDetailsResponse> {
    return this.request<GetOrdersDetailsResponse>("GET", "/orders/full", this.pageQuery(params), undefined, options);
  }

  /** `PUT /orders/status` — set the status of one or more orders. */
  async updateOrdersStatus(
    body: UpdateOrdersStatusRequest,
    options: RequestOptions = {}
  ): Promise<UpdateOrderStatusResponse> {
    return this.request<UpdateOrderStatusResponse>("PUT", "/orders/status", {}, body, options);
  }

  /** `DELETE /orders/{orderIdentifiers}` — delete orders and invalidate their labels. */
  async deleteOrders(
    orderIdentifiers: OrderIdentifiers,
    options: RequestOptions = {}
  ): Promise<DeleteOrdersResource> {
    return this.request<DeleteOrdersResource>(
      "DELETE",
      this.orderPath("/orders/{orderIdentifiers}", orderIdentifiers),
      {},
      undefined,
      options
    );
  }

  /** `GET /orders/{orderIdentifiers}` — retrieve specific orders. */
  async getSpecificOrders(
    orderIdentifiers: OrderIdentifiers,
    options: RequestOptions = {}
  ): Promise<GetOrderInfoResource[]> {
    return this.request<GetOrderInfoResource[]>(
      "GET",
      this.orderPath("/orders/{orderIdentifiers}", orderIdentifiers),
      {},
      undefined,
      options
    );
  }

  /** `GET /orders/{orderIdentifiers}/full` — retrieve details of specific orders. */
  async getSpecificOrdersWithDetails(
    orderIdentifiers: OrderIdentifiers,
    options: RequestOptions = {}
  ): Promise<GetOrderDetailsResource[]> {
    return this.request<GetOrderDetailsResource[]>(
      "GET",
      this.orderPath("/orders/{orderIdentifiers}/full", orderIdentifiers),
      {},
      undefined,
      options
    );
  }

  /** `GET /orders/{orderIdentifiers}/label` — render labels and documents as a PDF. */
  async getOrdersLabel(
    orderIdentifiers: OrderIdentifiers,
    params: LabelQueryParams,
    options: RequestOptions = {}
  ): Promise<LabelDocument> {
    const response = await this.send(
      "GET",
      this.orderPath("/orders/{orderIdentifiers}/label", orderIdentifiers),
      {
        documentType: params.documentType,
        includeReturnsLabel: params.includeReturnsLabel,
        includeCN: params.includeCN,
      },
      undefined,
      options
    );
    const contentType = response.headers.get("Content-Type") ?? "application/octet-stream";
    const buffer = await response.arrayBuffer();
    return { contentType, bytes: new Uint8Array(buffer) };
  }

  /** `GET /version` — get API version details. */
  async getVersion(options: RequestOptions = {}): Promise<GetVersionResource> {
    return this.request<GetVersionResource>("GET", "/version", {}, undefined, options);
  }

  private orderPath(template: string, orderIdentifiers: OrderIdentifiers): string {
    return this.buildPath(template, { orderIdentifiers: formatOrderIdentifiers(orderIdentifiers) });
  }

  private pageQuery(params: OrdersQueryParams): Record<string, QueryValue> {
    return {
      pageSize: params.pageSize,
      startDateTime: params.startDateTime,
      endDateTime: params.endDateTime,
      continuationToken: params.continuationToken,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const text = await response.text();
    if (text.length === 0) {
      return undefined as unknown as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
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

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseJson(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(response, attempt, this.baseDelayMs));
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
