/**
 * Zero-dependency TypeScript SDK for the eBay Finances API (v1.15.0).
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

export interface FeeJurisdiction {
  regionName?: string;
  regionType?: string;
}

export interface Fee {
  amount?: Amount;
  feeJurisdiction?: FeeJurisdiction;
  feeMemo?: string;
  feeType?: string;
}

export interface OrderLineItem {
  feeBasisAmount?: Amount;
  lineItemId?: string;
  marketplaceFees?: Fee[];
}

export interface PayoutInstrument {
  accountLastFourDigits?: string;
  instrumentType?: string;
  nickname?: string;
}

export interface Payout {
  amount?: Amount;
  bankReference?: string;
  lastAttemptedPayoutDate?: string;
  payoutDate?: string;
  payoutId?: string;
  payoutInstrument?: PayoutInstrument;
  payoutMemo?: string;
  payoutStatus?: string;
  payoutStatusDescription?: string;
  totalAmount?: Amount;
  totalFee?: Amount;
  transactionCount?: number;
}

export interface Payouts {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  payouts?: Payout[];
  prev?: string;
  total?: number;
}

export interface PayoutSummaryResponse {
  amount?: Amount;
  payoutCount?: number;
  transactionCount?: number;
}

export interface SellerFundsSummaryResponse {
  availableFunds?: Amount;
  fundsOnHold?: Amount;
  processingFunds?: Amount;
  totalFunds?: Amount;
}

export interface Buyer {
  username?: string;
}

export interface Reference {
  referenceId?: string;
  referenceType?: string;
}

export interface Transaction {
  amount?: Amount;
  bookingEntry?: string;
  buyer?: Buyer;
  eBayCollectedTaxAmount?: Amount;
  feeJurisdiction?: FeeJurisdiction;
  feeType?: string;
  orderId?: string;
  orderLineItems?: OrderLineItem[];
  paymentsEntity?: string;
  payoutId?: string;
  references?: Reference[];
  salesRecordReference?: string;
  totalFeeAmount?: Amount;
  totalFeeBasisAmount?: Amount;
  transactionDate?: string;
  transactionId?: string;
  transactionMemo?: string;
  transactionStatus?: string;
  transactionType?: string;
}

export interface Transactions {
  href?: string;
  limit?: number;
  next?: string;
  offset?: number;
  prev?: string;
  total?: number;
  transactions?: Transaction[];
}

export interface TransactionSummaryResponse {
  adjustmentAmount?: Amount;
  adjustmentBookingEntry?: string;
  adjustmentCount?: number;
  balanceTransferAmount?: Amount;
  balanceTransferBookingEntry?: string;
  balanceTransferCount?: number;
  creditAmount?: Amount;
  creditBookingEntry?: string;
  creditCount?: number;
  disputeAmount?: Amount;
  disputeBookingEntry?: string;
  disputeCount?: number;
  loanRepaymentAmount?: Amount;
  loanRepaymentBookingEntry?: string;
  loanRepaymentCount?: number;
  nonSaleChargeAmount?: Amount;
  nonSaleChargeBookingEntry?: string;
  nonSaleChargeCount?: number;
  onHoldAmount?: Amount;
  onHoldBookingEntry?: string;
  onHoldCount?: number;
  refundAmount?: Amount;
  refundBookingEntry?: string;
  refundCount?: number;
  shippingLabelAmount?: Amount;
  shippingLabelBookingEntry?: string;
  shippingLabelCount?: number;
  transferAmount?: Amount;
  transferBookingEntry?: string;
  transferCount?: number;
  withdrawalAmount?: Amount;
  withdrawalBookingEntry?: string;
  withdrawalCount?: number;
}

export interface FundingSource {
  brand?: string;
  memo?: string;
  type?: string;
}

export interface BalanceAdjustment {
  adjustmentAmount?: Amount;
  adjustmentType?: string;
}

export interface Charge {
  cancellationId?: string;
  caseId?: string;
  chargeNetAmount?: Amount;
  inquiryId?: string;
  orderId?: string;
  paymentDisputeId?: string;
  refundId?: string;
  returnId?: string;
}

export interface TransferDetail {
  balanceAdjustment?: BalanceAdjustment;
  charges?: Charge[];
  totalChargeNetAmount?: Amount;
}

export interface Transfer {
  fundingSource?: FundingSource;
  transactionDate?: string;
  transferAmount?: Amount;
  transferDetail?: TransferDetail;
  transferId?: string;
}

export interface CommonQueryParams {
  filter?: string;
  limit?: string;
  offset?: string;
  sort?: string;
  marketplaceId?: string;
}

export interface GetPayoutParams extends CommonQueryParams {
  payoutId: string;
}

export interface GetTransferParams extends CommonQueryParams {
  transferId: string;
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
  { method: "GET", path: "/payout", operationId: "getPayouts" },
  { method: "GET", path: "/payout/{payout_Id}", operationId: "getPayout" },
  { method: "GET", path: "/payout_summary", operationId: "getPayoutSummary" },
  { method: "GET", path: "/seller_funds_summary", operationId: "getSellerFundsSummary" },
  { method: "GET", path: "/transaction", operationId: "getTransactions" },
  { method: "GET", path: "/transaction_summary", operationId: "getTransactionSummary" },
  { method: "GET", path: "/transfer/{transfer_Id}", operationId: "getTransfer" },
];

const DEFAULT_BASE_URL = "https://apiz.ebay.com/sell/finances/v1";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function sanitizePathParam(value: string): string {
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

interface RequestExtras {
  pathParams?: Record<string, string>;
  query?: Record<string, string | undefined>;
  marketplaceId?: string;
}

export class EbayFinancesClient {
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
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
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

  /** GET /payout — retrieves the details of one or more seller payouts. */
  getPayouts(params: CommonQueryParams = {}): Promise<Payouts> {
    return this.request<Payouts>("GET", "/payout", {
      query: { filter: params.filter, limit: params.limit, offset: params.offset, sort: params.sort },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /payout/{payout_Id} — retrieves details on a specific seller payout. */
  getPayout(params: GetPayoutParams): Promise<Payout> {
    if (!params.payoutId) {
      throw new Error("payoutId is required");
    }
    return this.request<Payout>("GET", "/payout/{payout_Id}", {
      pathParams: { payout_Id: params.payoutId },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /payout_summary — cumulative values for payouts in a particular state. */
  getPayoutSummary(params: CommonQueryParams = {}): Promise<PayoutSummaryResponse> {
    return this.request<PayoutSummaryResponse>("GET", "/payout_summary", {
      query: { filter: params.filter },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /seller_funds_summary — pending funds not yet distributed through a payout. */
  getSellerFundsSummary(params: CommonQueryParams = {}): Promise<SellerFundsSummaryResponse> {
    return this.request<SellerFundsSummaryResponse>("GET", "/seller_funds_summary", {
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /transaction — retrieves information about one or more monetary transactions. */
  getTransactions(params: CommonQueryParams = {}): Promise<Transactions> {
    return this.request<Transactions>("GET", "/transaction", {
      query: { filter: params.filter, limit: params.limit, offset: params.offset, sort: params.sort },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /transaction_summary — cumulative information for monetary transactions. */
  getTransactionSummary(params: CommonQueryParams = {}): Promise<TransactionSummaryResponse> {
    return this.request<TransactionSummaryResponse>("GET", "/transaction_summary", {
      query: { filter: params.filter },
      marketplaceId: params.marketplaceId,
    });
  }

  /** GET /transfer/{transfer_Id} — details regarding a TRANSFER transaction type. */
  getTransfer(params: GetTransferParams): Promise<Transfer> {
    if (!params.transferId) {
      throw new Error("transferId is required");
    }
    return this.request<Transfer>("GET", "/transfer/{transfer_Id}", {
      pathParams: { transfer_Id: params.transferId },
      marketplaceId: params.marketplaceId,
    });
  }
}

export function createClient(options: ClientOptions = {}): EbayFinancesClient {
  return new EbayFinancesClient(options);
}
