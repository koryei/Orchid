/**
 * Zero-dependency TypeScript SDK for the eBay Fulfillment API (v1.20.0).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Amount {
  value?: string;
  currency?: string;
  convertedFromValue?: string;
  convertedFromCurrency?: string;
  exchangeRate?: string;
}

export interface SimpleAmount {
  value?: string;
  currency?: string;
}

export interface ErrorParameter {
  name?: string;
  value?: string;
}

export interface ApiErrorPayload {
  category?: string;
  domain?: string;
  subdomain?: string;
  errorId?: number;
  message?: string;
  longMessage?: string;
  inputRefIds?: string[];
  outputRefIds?: string[];
  parameters?: ErrorParameter[];
}

export interface Address {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  stateOrProvince?: string;
  postalCode?: string;
  countryCode?: string;
  county?: string;
}

export interface PhoneNumber {
  phoneNumber?: string;
}

export interface Phone {
  countryCode?: string;
  number?: string;
}

export interface ExtendedContact {
  companyName?: string;
  contactAddress?: Address;
  email?: string;
  fullName?: string;
  primaryPhone?: PhoneNumber;
}

export interface Buyer {
  username?: string;
  buyerRegistrationAddress?: ExtendedContact;
}

export interface LineItemReference {
  lineItemId?: string;
  quantity?: number;
}

export interface ShippingFulfillment {
  fulfillmentId?: string;
  lineItems?: LineItemReference[];
  shipmentTrackingNumber?: string;
  shippedDate?: string;
  shippingCarrierCode?: string;
}

export interface ShippingFulfillmentDetails {
  lineItems?: LineItemReference[];
  shippedDate?: string;
  shippingCarrierCode?: string;
  trackingNumber?: string;
}

export interface ShippingFulfillmentPagedCollection {
  fulfillments?: ShippingFulfillment[];
  total?: number;
  warnings?: ApiErrorPayload[];
}

export interface OrderLineItems {
  itemId?: string;
  lineItemId?: string;
}

export interface Order {
  orderId?: string;
  legacyOrderId?: string;
  creationDate?: string;
  lastModifiedDate?: string;
  orderFulfillmentStatus?: string;
  orderPaymentStatus?: string;
  sellerId?: string;
  buyer?: Buyer;
  lineItems?: OrderLineItems[];
  fulfillmentHrefs?: string[];
}

export interface OrderSearchPagedCollection {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  orders?: Order[];
  prev?: string;
  total?: number;
  warnings?: ApiErrorPayload[];
}

export interface RefundItem {
  lineItemId?: string;
  refundAmount?: SimpleAmount;
}

export interface IssueRefundRequest {
  comment?: string;
  orderLevelRefundAmount?: SimpleAmount;
  reasonForRefund?: string;
  refundItems?: RefundItem[];
}

export interface Refund {
  refundId?: string;
  refundStatus?: string;
}

export interface TrackingInfo {
  shipmentTrackingNumber?: string;
  shippingCarrierCode?: string;
}

export interface FileEvidence {
  fileId?: string;
}

export interface FileInfo {
  fileId?: string;
  fileType?: string;
  name?: string;
  uploadedDate?: string;
}

export interface ReturnAddress {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  country?: string;
  county?: string;
  fullName?: string;
  postalCode?: string;
  primaryPhone?: Phone;
  stateOrProvince?: string;
}

export interface AcceptPaymentDisputeRequest {
  returnAddress?: ReturnAddress;
  revision?: number;
}

export interface ContestPaymentDisputeRequest {
  note?: string;
  returnAddress?: ReturnAddress;
  revision?: number;
}

export interface AddEvidencePaymentDisputeRequest {
  evidenceType?: string;
  files?: FileEvidence[];
  lineItems?: OrderLineItems[];
}

export interface AddEvidencePaymentDisputeResponse {
  evidenceId?: string;
}

export interface UpdateEvidencePaymentDisputeRequest {
  evidenceId?: string;
  evidenceType?: string;
  files?: FileEvidence[];
  lineItems?: OrderLineItems[];
}

export interface DisputeAmount {
  value?: string;
  currency?: string;
  convertedFromValue?: string;
  convertedFromCurrency?: string;
  exchangeRate?: string;
}

export interface MonetaryTransaction {
  amount?: DisputeAmount;
  date?: string;
  reason?: string;
  type?: string;
}

export interface PaymentDisputeActivity {
  activityDate?: string;
  activityType?: string;
  actor?: string;
}

export interface PaymentDisputeActivityHistory {
  activity?: PaymentDisputeActivity[];
}

export interface PaymentDispute {
  paymentDisputeId?: string;
  orderId?: string;
  buyerUsername?: string;
  openDate?: string;
  closedDate?: string;
  respondByDate?: string;
  paymentDisputeStatus?: string;
  reason?: string;
  sellerResponse?: string;
  availableChoices?: string[];
  revision?: number;
  note?: string;
  amount?: SimpleAmount;
  monetaryTransactions?: MonetaryTransaction[];
}

export interface PaymentDisputeSummary {
  paymentDisputeId?: string;
  orderId?: string;
  buyerUsername?: string;
  openDate?: string;
  closedDate?: string;
  respondByDate?: string;
  paymentDisputeStatus?: string;
  reason?: string;
  amount?: SimpleAmount;
}

export interface DisputeSummaryResponse {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  total?: number;
  paymentDisputeSummaries?: PaymentDisputeSummary[];
}

export interface CommonQueryParams {
  marketplaceId?: string;
}

export interface GetOrdersParams extends CommonQueryParams {
  fieldGroups?: string;
  filter?: string;
  limit?: string;
  offset?: string;
  orderIds?: string;
}

export interface GetOrderParams extends CommonQueryParams {
  orderId: string;
  fieldGroups?: string;
}

export interface GetShippingFulfillmentsParams extends CommonQueryParams {
  orderId: string;
}

export interface CreateShippingFulfillmentParams extends CommonQueryParams {
  orderId: string;
  body: ShippingFulfillmentDetails;
}

export interface GetShippingFulfillmentParams extends CommonQueryParams {
  orderId: string;
  fulfillmentId: string;
}

export interface IssueRefundParams extends CommonQueryParams {
  orderId: string;
  body?: IssueRefundRequest;
}

export interface GetPaymentDisputeParams extends CommonQueryParams {
  paymentDisputeId: string;
}

export interface AcceptPaymentDisputeParams extends CommonQueryParams {
  paymentDisputeId: string;
  body?: AcceptPaymentDisputeRequest;
}

export interface GetPaymentDisputeActivityParams extends CommonQueryParams {
  paymentDisputeId: string;
}

export interface AddEvidenceParams extends CommonQueryParams {
  paymentDisputeId: string;
  body?: AddEvidencePaymentDisputeRequest;
}

export interface ContestPaymentDisputeParams extends CommonQueryParams {
  paymentDisputeId: string;
  body?: ContestPaymentDisputeRequest;
}

export interface FetchEvidenceContentParams extends CommonQueryParams {
  paymentDisputeId: string;
  evidenceId: string;
  fileId: string;
}

export interface UpdateEvidenceParams extends CommonQueryParams {
  paymentDisputeId: string;
  body?: UpdateEvidencePaymentDisputeRequest;
}

export interface UploadEvidenceFileParams extends CommonQueryParams {
  paymentDisputeId: string;
  file: Blob | Uint8Array | string;
  fileName?: string;
}

export interface GetPaymentDisputeSummariesParams extends CommonQueryParams {
  orderId?: string;
  buyerUsername?: string;
  openDateFrom?: string;
  openDateTo?: string;
  paymentDisputeStatus?: string;
  limit?: string;
  offset?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/order", operationId: "getOrders" },
  { method: "GET", path: "/order/{orderId}", operationId: "getOrder" },
  { method: "GET", path: "/order/{orderId}/shipping_fulfillment", operationId: "getShippingFulfillments" },
  { method: "POST", path: "/order/{orderId}/shipping_fulfillment", operationId: "createShippingFulfillment" },
  {
    method: "GET",
    path: "/order/{orderId}/shipping_fulfillment/{fulfillmentId}",
    operationId: "getShippingFulfillment",
  },
  { method: "POST", path: "/order/{order_id}/issue_refund", operationId: "issueRefund" },
  { method: "GET", path: "/payment_dispute/{payment_dispute_id}", operationId: "getPaymentDispute" },
  { method: "POST", path: "/payment_dispute/{payment_dispute_id}/accept", operationId: "acceptPaymentDispute" },
  { method: "GET", path: "/payment_dispute/{payment_dispute_id}/activity", operationId: "getActivities" },
  { method: "POST", path: "/payment_dispute/{payment_dispute_id}/add_evidence", operationId: "addEvidence" },
  { method: "POST", path: "/payment_dispute/{payment_dispute_id}/contest", operationId: "contestPaymentDispute" },
  {
    method: "GET",
    path: "/payment_dispute/{payment_dispute_id}/fetch_evidence_content",
    operationId: "fetchEvidenceContent",
  },
  { method: "POST", path: "/payment_dispute/{payment_dispute_id}/update_evidence", operationId: "updateEvidence" },
  {
    method: "POST",
    path: "/payment_dispute/{payment_dispute_id}/upload_evidence_file",
    operationId: "uploadEvidenceFile",
  },
  { method: "GET", path: "/payment_dispute_summary", operationId: "getPaymentDisputeSummaries" },
];

const DEFAULT_BASE_URL = "https://apiz.ebay.com/sell/fulfillment/v1";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    /%2e/i.test(raw) ||
    /[\r\n]/.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function toBlobPart(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

interface RequestExtras {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  body?: unknown;
  form?: FormData;
  marketplaceId?: string;
  raw?: boolean;
}

export class EbayFulfillmentClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, extras: RequestExtras = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, path, extras.pathParams ?? {}, extras.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (extras.marketplaceId) {
        headers.set("X-EBAY-C-MARKETPLACE-ID", sanitizeHeaderValue(extras.marketplaceId));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
      }
      let payload: BodyInit | undefined;
      if (extras.form) {
        payload = extras.form;
      } else if (extras.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(extras.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        if (extras.raw && response.ok) {
          return text as T;
        }
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** GET /order — searches for and retrieves one or more orders. */
  getOrders(params: GetOrdersParams = {}): Promise<OrderSearchPagedCollection> {
    return this.request<OrderSearchPagedCollection>("GET", "/order", {
      query: {
        fieldGroups: params.fieldGroups,
        filter: params.filter,
        limit: params.limit,
        offset: params.offset,
        orderIds: params.orderIds,
      },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /order/{orderId} — retrieves the contents of a single order. */
  getOrder(params: GetOrderParams): Promise<Order> {
    return this.request<Order>("GET", "/order/{orderId}", {
      pathParams: { orderId: params.orderId },
      query: { fieldGroups: params.fieldGroups },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /order/{orderId}/shipping_fulfillment — lists the order's shipping fulfillments. */
  getShippingFulfillments(params: GetShippingFulfillmentsParams): Promise<ShippingFulfillmentPagedCollection> {
    return this.request<ShippingFulfillmentPagedCollection>("GET", "/order/{orderId}/shipping_fulfillment", {
      pathParams: { orderId: params.orderId },
      marketplaceId: params.marketplaceId,
    });
  }

  /** POST /order/{orderId}/shipping_fulfillment — creates a shipping fulfillment for a package. */
  createShippingFulfillment(params: CreateShippingFulfillmentParams): Promise<Record<string, never>> {
    return this.request<Record<string, never>>("POST", "/order/{orderId}/shipping_fulfillment", {
      pathParams: { orderId: params.orderId },
      body: params.body,
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /order/{orderId}/shipping_fulfillment/{fulfillmentId} — retrieves one fulfillment. */
  getShippingFulfillment(params: GetShippingFulfillmentParams): Promise<ShippingFulfillment> {
    return this.request<ShippingFulfillment>("GET", "/order/{orderId}/shipping_fulfillment/{fulfillmentId}", {
      pathParams: { orderId: params.orderId, fulfillmentId: params.fulfillmentId },
      marketplaceId: params.marketplaceId,
    });
  }

  /** POST /order/{order_id}/issue_refund — issues a full or partial refund for an order. */
  issueRefund(params: IssueRefundParams): Promise<Refund> {
    return this.request<Refund>("POST", "/order/{order_id}/issue_refund", {
      pathParams: { order_id: params.orderId },
      body: params.body,
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /payment_dispute/{payment_dispute_id} — retrieves detailed information on a payment dispute. */
  getPaymentDispute(params: GetPaymentDisputeParams): Promise<PaymentDispute> {
    return this.request<PaymentDispute>("GET", "/payment_dispute/{payment_dispute_id}", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      marketplaceId: params.marketplaceId,
    });
  }

  /** POST /payment_dispute/{payment_dispute_id}/accept — accepts a payment dispute. */
  acceptPaymentDispute(params: AcceptPaymentDisputeParams): Promise<void> {
    return this.request<void>("POST", "/payment_dispute/{payment_dispute_id}/accept", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      body: params.body,
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /payment_dispute/{payment_dispute_id}/activity — retrieves the activity log of a payment dispute. */
  getActivities(params: GetPaymentDisputeActivityParams): Promise<PaymentDisputeActivityHistory> {
    return this.request<PaymentDisputeActivityHistory>("GET", "/payment_dispute/{payment_dispute_id}/activity", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      marketplaceId: params.marketplaceId,
    });
  }

  /** POST /payment_dispute/{payment_dispute_id}/add_evidence — adds a new evidence set to a dispute. */
  addEvidence(params: AddEvidenceParams): Promise<AddEvidencePaymentDisputeResponse> {
    return this.request<AddEvidencePaymentDisputeResponse>(
      "POST",
      "/payment_dispute/{payment_dispute_id}/add_evidence",
      {
        pathParams: { payment_dispute_id: params.paymentDisputeId },
        body: params.body,
        marketplaceId: params.marketplaceId,
      }
    );
  }

  /** POST /payment_dispute/{payment_dispute_id}/contest — contests a payment dispute. */
  contestPaymentDispute(params: ContestPaymentDisputeParams): Promise<void> {
    return this.request<void>("POST", "/payment_dispute/{payment_dispute_id}/contest", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      body: params.body,
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /payment_dispute/{payment_dispute_id}/fetch_evidence_content — retrieves an evidence file. */
  fetchEvidenceContent(params: FetchEvidenceContentParams): Promise<string> {
    return this.request<string>("GET", "/payment_dispute/{payment_dispute_id}/fetch_evidence_content", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      query: { evidence_id: params.evidenceId, file_id: params.fileId },
      marketplaceId: params.marketplaceId,
      raw: true,
    });
  }

  /** POST /payment_dispute/{payment_dispute_id}/update_evidence — updates an existing evidence set. */
  updateEvidence(params: UpdateEvidenceParams): Promise<void> {
    return this.request<void>("POST", "/payment_dispute/{payment_dispute_id}/update_evidence", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      body: params.body,
      marketplaceId: params.marketplaceId,
    });
  }

  /** POST /payment_dispute/{payment_dispute_id}/upload_evidence_file — uploads one evidence file. */
  uploadEvidenceFile(params: UploadEvidenceFileParams): Promise<FileEvidence> {
    const form = new FormData();
    const name = params.fileName ?? "evidence.png";
    const file = params.file;
    if (typeof file === "string") {
      form.append("file", new Blob([file]), name);
    } else if (file instanceof Uint8Array) {
      form.append("file", new Blob([toBlobPart(file)]), name);
    } else {
      form.append("file", file, name);
    }
    return this.request<FileEvidence>("POST", "/payment_dispute/{payment_dispute_id}/upload_evidence_file", {
      pathParams: { payment_dispute_id: params.paymentDisputeId },
      form,
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /payment_dispute_summary — retrieves payment disputes filed against the seller. */
  getPaymentDisputeSummaries(params: GetPaymentDisputeSummariesParams = {}): Promise<DisputeSummaryResponse> {
    return this.request<DisputeSummaryResponse>("GET", "/payment_dispute_summary", {
      query: {
        order_id: params.orderId,
        buyer_username: params.buyerUsername,
        open_date_from: params.openDateFrom,
        open_date_to: params.openDateTo,
        payment_dispute_status: params.paymentDisputeStatus,
        limit: params.limit,
        offset: params.offset,
      },
      marketplaceId: params.marketplaceId,
    });
  }
}

export function createClient(options: ClientOptions = {}): EbayFulfillmentClient {
  return new EbayFulfillmentClient(options);
}
