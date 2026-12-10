/**
 * Zero-dependency TypeScript SDK for the Adyen Fund API (v5).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Amount in minor units with an ISO 4217 currency code. */
export interface Amount {
  currency: string;
  value: number;
}

/** Amount of a single split, currency defaults to the payment currency. */
export interface SplitAmount {
  currency?: string;
  value: number;
}

/** One instruction describing how funds are distributed. */
export interface Split {
  account?: string;
  amount: SplitAmount;
  description?: string;
  reference?: string;
  type:
    | "BalanceAccount"
    | "Commission"
    | "Default"
    | "MarketPlace"
    | "PaymentFee"
    | "PaymentFeeAcquiring"
    | "PaymentFeeAdyen"
    | "PaymentFeeAdyenCommission"
    | "PaymentFeeAdyenMarkup"
    | "PaymentFeeInterchange"
    | "PaymentFeeSchemeFee"
    | "Remainder"
    | "Surcharge"
    | "Tip"
    | "VAT"
    | "Verification";
}

export interface FieldType {
  field?: string;
  fieldName?: string;
  shareholderCode?: string;
}

export interface ErrorFieldType {
  errorCode?: number;
  errorDescription?: string;
  fieldType?: FieldType;
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export interface DetailBalance {
  balance?: Amount[];
  onHoldBalance?: Amount[];
  pendingBalance?: Amount[];
}

export interface AccountDetailBalance {
  accountCode?: string;
  detailBalance?: DetailBalance;
}

export interface BankAccountDetail {
  accountNumber?: string;
  accountType?: string;
  bankAccountName?: string;
  bankAccountReference?: string;
  bankAccountUUID?: string;
  bankBicSwift?: string;
  bankCity?: string;
  bankCode?: string;
  bankName?: string;
  branchCode?: string;
  checkCode?: string;
  countryCode?: string;
  currencyCode?: string;
  iban?: string;
  ownerCity?: string;
  ownerCountryCode?: string;
  ownerDateOfBirth?: string;
  ownerHouseNumberOrName?: string;
  ownerName?: string;
  ownerNationality?: string;
  ownerPostalCode?: string;
  ownerState?: string;
  ownerStreet?: string;
  primaryAccount?: boolean;
  taxId?: string;
  urlForVerification?: string;
}

export type TransactionStatus =
  | "BalanceNotPaidOutTransfer"
  | "BalancePlatformSweep"
  | "BalancePlatformSweepReturned"
  | "Chargeback"
  | "ChargebackCorrection"
  | "ChargebackCorrectionReceived"
  | "ChargebackReceived"
  | "ChargebackReversed"
  | "ChargebackReversedCorrection"
  | "ChargebackReversedCorrectionReceived"
  | "ChargebackReversedReceived"
  | "Converted"
  | "CreditClosed"
  | "CreditFailed"
  | "CreditReversed"
  | "CreditReversedReceived"
  | "CreditSuspended"
  | "Credited"
  | "DebitFailed"
  | "DebitReversedReceived"
  | "Debited"
  | "DebitedReversed"
  | "DepositCorrectionCredited"
  | "DepositCorrectionDebited"
  | "Fee"
  | "FundTransfer"
  | "FundTransferReversed"
  | "InvoiceDeductionCredited"
  | "InvoiceDeductionDebited"
  | "ManualCorrected"
  | "ManualCorrectionCredited"
  | "ManualCorrectionDebited"
  | "MerchantPayin"
  | "MerchantPayinReversed"
  | "Payout"
  | "PayoutReversed"
  | "PendingCredit"
  | "PendingDebit"
  | "PendingFundTransfer"
  | "ReCredited"
  | "ReCreditedReceived"
  | "SecondChargeback"
  | "SecondChargebackCorrection"
  | "SecondChargebackCorrectionReceived"
  | "SecondChargebackReceived";

export interface Transaction {
  amount?: Amount;
  bankAccountDetail?: BankAccountDetail;
  captureMerchantReference?: string;
  capturePspReference?: string;
  creationDate?: string;
  description?: string;
  destinationAccountCode?: string;
  disputePspReference?: string;
  disputeReasonCode?: string;
  merchantReference?: string;
  paymentPspReference?: string;
  payoutPspReference?: string;
  pspReference?: string;
  sourceAccountCode?: string;
  transactionStatus?: TransactionStatus;
  transferCode?: string;
}

export interface AccountTransactionList {
  accountCode?: string;
  hasNextPage?: boolean;
  transactions?: Transaction[];
}

export interface TransactionListForAccount {
  accountCode: string;
  page: number;
}

export interface AccountHolderBalanceRequest {
  accountHolderCode: string;
}

export interface AccountHolderBalanceResponse {
  balancePerAccount?: AccountDetailBalance[];
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
  totalBalance?: DetailBalance;
}

export interface AccountHolderTransactionListRequest {
  accountHolderCode: string;
  transactionListsPerAccount?: TransactionListForAccount[];
  transactionStatuses?: TransactionStatus[];
}

export interface AccountHolderTransactionListResponse {
  accountTransactionLists?: AccountTransactionList[];
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export interface DebitAccountHolderRequest {
  accountHolderCode: string;
  amount: Amount;
  bankAccountUUID: string;
  description?: string;
  merchantAccount: string;
  splits: Split[];
}

export interface DebitAccountHolderResponse {
  accountHolderCode?: string;
  bankAccountUUID?: string;
  invalidFields?: ErrorFieldType[];
  merchantReferences?: string[];
  pspReference?: string;
  resultCode?: string;
}

export type PayoutSpeed = "INSTANT" | "SAME_DAY" | "STANDARD";

export interface PayoutAccountHolderRequest {
  accountCode: string;
  accountHolderCode: string;
  amount?: Amount;
  bankAccountUUID?: string;
  description?: string;
  merchantReference?: string;
  payoutMethodCode?: string;
  payoutSpeed?: PayoutSpeed;
}

export interface PayoutAccountHolderResponse {
  bankAccountUUID?: string;
  invalidFields?: ErrorFieldType[];
  merchantReference?: string;
  payoutSpeed?: PayoutSpeed;
  pspReference?: string;
  resultCode?: string;
}

export interface RefundFundsTransferRequest {
  amount: Amount;
  merchantReference?: string;
  originalReference: string;
}

export interface RefundFundsTransferResponse {
  invalidFields?: ErrorFieldType[];
  merchantReference?: string;
  message?: string;
  originalReference?: string;
  pspReference?: string;
  resultCode?: string;
}

export interface RefundNotPaidOutTransfersRequest {
  accountCode: string;
  accountHolderCode: string;
}

export interface RefundNotPaidOutTransfersResponse {
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export interface SetupBeneficiaryRequest {
  destinationAccountCode: string;
  merchantReference?: string;
  sourceAccountCode: string;
}

export interface SetupBeneficiaryResponse {
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export interface TransferFundsRequest {
  amount: Amount;
  destinationAccountCode: string;
  merchantReference?: string;
  sourceAccountCode: string;
  transferCode: string;
}

export interface TransferFundsResponse {
  invalidFields?: ErrorFieldType[];
  merchantReference?: string;
  pspReference?: string;
  resultCode?: string;
}

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Fund/v5";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/accountHolderBalance", operationId: "post-accountHolderBalance" },
  { method: "POST", path: "/accountHolderTransactionList", operationId: "post-accountHolderTransactionList" },
  { method: "POST", path: "/debitAccountHolder", operationId: "post-debitAccountHolder" },
  { method: "POST", path: "/payoutAccountHolder", operationId: "post-payoutAccountHolder" },
  { method: "POST", path: "/refundFundsTransfer", operationId: "post-refundFundsTransfer" },
  { method: "POST", path: "/refundNotPaidOutTransfers", operationId: "post-refundNotPaidOutTransfers" },
  { method: "POST", path: "/setupBeneficiary", operationId: "post-setupBeneficiary" },
  { method: "POST", path: "/transferFunds", operationId: "post-transferFunds" },
] as const;

export interface SDKConfig {
  /** Base URL of the service, defaults to the Adyen test endpoint. */
  baseUrl?: string;
  /** Static API key sent as `X-API-Key`. */
  apiKey?: string;
  /** Basic authentication credentials (`user:password`). */
  basicAuth?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

export class FundApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FundApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new FundApiError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new FundApiError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new FundApiError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FundApiClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private buildHeaders(body: unknown): { headers: Headers; payload: string | undefined } {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
      headers.set(key, headerValue(value, key));
    }
    if (this.cfg.apiKey) {
      headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
    } else if (this.cfg.basicAuth) {
      headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
    }
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }
    return { headers, payload };
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);

    for (let attempt = 0; ; attempt++) {
      const { headers, payload } = this.buildHeaders(body);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new FundApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new FundApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (error instanceof FundApiError && error.status !== 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Get the balances of an account holder. */
  accountHolderBalance(body: AccountHolderBalanceRequest): Promise<AccountHolderBalanceResponse> {
    return this.request<AccountHolderBalanceResponse>("POST", "/accountHolderBalance", body);
  }

  /** Get a list of transactions for an account holder's accounts. */
  accountHolderTransactionList(
    body: AccountHolderTransactionListRequest
  ): Promise<AccountHolderTransactionListResponse> {
    return this.request<AccountHolderTransactionListResponse>(
      "POST",
      "/accountHolderTransactionList",
      body
    );
  }

  /** Send a direct debit request to an account holder's bank account. */
  debitAccountHolder(body: DebitAccountHolderRequest): Promise<DebitAccountHolderResponse> {
    return this.request<DebitAccountHolderResponse>("POST", "/debitAccountHolder", body);
  }

  /** Pay out from an account to the account holder. */
  payoutAccountHolder(body: PayoutAccountHolderRequest): Promise<PayoutAccountHolderResponse> {
    return this.request<PayoutAccountHolderResponse>("POST", "/payoutAccountHolder", body);
  }

  /** Refund a funds transfer. */
  refundFundsTransfer(body: RefundFundsTransferRequest): Promise<RefundFundsTransferResponse> {
    return this.request<RefundFundsTransferResponse>("POST", "/refundFundsTransfer", body);
  }

  /** Refund all transactions of an account since the most recent payout. */
  refundNotPaidOutTransfers(
    body: RefundNotPaidOutTransfersRequest
  ): Promise<RefundNotPaidOutTransfersResponse> {
    return this.request<RefundNotPaidOutTransfersResponse>(
      "POST",
      "/refundNotPaidOutTransfers",
      body
    );
  }

  /** Designate a beneficiary account and transfer the benefactor's balance. */
  setupBeneficiary(body: SetupBeneficiaryRequest): Promise<SetupBeneficiaryResponse> {
    return this.request<SetupBeneficiaryResponse>("POST", "/setupBeneficiary", body);
  }

  /** Transfer funds between platform accounts. */
  transferFunds(body: TransferFundsRequest): Promise<TransferFundsResponse> {
    return this.request<TransferFundsResponse>("POST", "/transferFunds", body);
  }
}

export function createClient(config: SDKConfig = {}): FundApiClient {
  return new FundApiClient(config);
}
