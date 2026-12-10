/**
 * Zero-dependency TypeScript SDK for the Adyen Fund API (v3).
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

export interface SplitAmount {
  currency?: string;
  value: number;
}

/** Instruction describing how funds are distributed between accounts. */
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

export interface AmountWrapper {
  Amount?: Amount;
}

export interface DetailBalance {
  balance?: AmountWrapper[];
  pendingBalance?: AmountWrapper[];
}

export interface AccountDetailBalance {
  accountCode?: string;
  detailBalance?: DetailBalance;
}

export interface AccountDetailBalanceWrapper {
  AccountDetailBalance?: AccountDetailBalance;
}

export interface AccountHolderBalanceRequest {
  accountHolderCode: string;
}

export interface AccountHolderBalanceResponse {
  balancePerAccount?: AccountDetailBalanceWrapper[];
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
  totalBalance?: DetailBalance;
}

export interface TransactionListForAccount {
  accountCode: string;
  page: number;
}

export interface TransactionListForAccountWrapper {
  TransactionListForAccount?: TransactionListForAccount;
}

export interface AccountHolderTransactionListRequest {
  accountHolderCode: string;
  transactionListsPerAccount?: TransactionListForAccountWrapper[];
  transactionStatuses?: string[];
}

export interface BankAccountDetail {
  accountNumber?: string;
  accountType?: string;
  bankAccountName?: string;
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
  transactionStatus?: string;
  transferCode?: string;
}

export interface TransactionWrapper {
  Transaction?: Transaction;
}

export interface AccountTransactionList {
  accountCode?: string;
  hasNextPage?: boolean;
  transactions?: TransactionWrapper[];
}

export interface AccountTransactionListWrapper {
  AccountTransactionList?: AccountTransactionList;
}

export interface AccountHolderTransactionListResponse {
  accountTransactionLists?: AccountTransactionListWrapper[];
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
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
  merchantReferences?: string[];
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface PayoutAccountHolderRequest {
  accountCode: string;
  accountHolderCode: string;
  amount?: Amount;
  bankAccountUUID?: string;
  description?: string;
  merchantReference?: string;
}

export interface PayoutAccountHolderResponse {
  bankAccountUUID?: string;
  merchantReference?: string;
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface RefundFundsTransferRequest {
  amount: Amount;
  merchantReference?: string;
  originalReference: string;
}

export interface RefundFundsTransferResponse {
  merchantReference?: string;
  message?: string;
  originalReference?: string;
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface RefundNotPaidOutTransfersRequest {
  accountCode: string;
  accountHolderCode: string;
}

export interface RefundNotPaidOutTransfersResponse {
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface SetupBeneficiaryRequest {
  destinationAccountCode: string;
  merchantReference?: string;
  sourceAccountCode: string;
}

export interface SetupBeneficiaryResponse {
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface TransferFundsRequest {
  amount: Amount;
  destinationAccountCode: string;
  merchantReference?: string;
  sourceAccountCode: string;
  transferCode: string;
}

export interface TransferFundsResponse {
  merchantReference?: string;
  pspReference?: string;
  resultCode?: string;
  submittedAsync?: boolean;
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Fund/v3";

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

export class FundServiceError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FundServiceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new FundServiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new FundServiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new FundServiceError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class FundServiceClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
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

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new FundServiceError(`Malformed JSON response (${response.status})`, response.status, text);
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
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new FundServiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (
          error instanceof FundServiceError &&
          error.status !== 0 &&
          error.status < 500 &&
          error.status !== 429
        ) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Get the balances of an account holder, grouped per account and currency. */
  accountHolderBalance(body: AccountHolderBalanceRequest): Promise<AccountHolderBalanceResponse> {
    return this.request<AccountHolderBalanceResponse>("POST", "/accountHolderBalance", body);
  }

  /** Get a pageable list of transactions for an account holder's accounts. */
  accountHolderTransactionList(
    body: AccountHolderTransactionListRequest
  ): Promise<AccountHolderTransactionListResponse> {
    return this.request<AccountHolderTransactionListResponse>("POST", "/accountHolderTransactionList", body);
  }

  /** Send a direct debit request to an account holder's bank account. */
  debitAccountHolder(body: DebitAccountHolderRequest): Promise<DebitAccountHolderResponse> {
    return this.request<DebitAccountHolderResponse>("POST", "/debitAccountHolder", body);
  }

  /** Pay out a specified amount from an account to the account holder's bank account. */
  payoutAccountHolder(body: PayoutAccountHolderRequest): Promise<PayoutAccountHolderResponse> {
    return this.request<PayoutAccountHolderResponse>("POST", "/payoutAccountHolder", body);
  }

  /** Refund funds previously transferred from one account to another. */
  refundFundsTransfer(body: RefundFundsTransferRequest): Promise<RefundFundsTransferResponse> {
    return this.request<RefundFundsTransferResponse>("POST", "/refundFundsTransfer", body);
  }

  /** Refund all transactions of an account since the most recent payout. */
  refundNotPaidOutTransfers(
    body: RefundNotPaidOutTransfersRequest
  ): Promise<RefundNotPaidOutTransfersResponse> {
    return this.request<RefundNotPaidOutTransfersResponse>("POST", "/refundNotPaidOutTransfers", body);
  }

  /** Designate a beneficiary account and transfer the benefactor's current balance. */
  setupBeneficiary(body: SetupBeneficiaryRequest): Promise<SetupBeneficiaryResponse> {
    return this.request<SetupBeneficiaryResponse>("POST", "/setupBeneficiary", body);
  }

  /** Transfer funds between platform accounts. */
  transferFunds(body: TransferFundsRequest): Promise<TransferFundsResponse> {
    return this.request<TransferFundsResponse>("POST", "/transferFunds", body);
  }
}

export function createClient(config: SDKConfig = {}): FundServiceClient {
  return new FundServiceClient(config);
}
