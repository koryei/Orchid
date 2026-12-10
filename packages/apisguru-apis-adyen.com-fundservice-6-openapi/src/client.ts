/**
 * Zero-dependency TypeScript SDK for the Adyen Fund API (v6).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface Amount {
  currency: string;
  value: number;
}

export interface SplitAmount {
  currency?: string;
  value: number;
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

export interface TransactionListForAccount {
  accountCode: string;
  page: number;
}

export interface AccountHolderTransactionListRequest {
  accountHolderCode: string;
  transactionListsPerAccount?: TransactionListForAccount[];
  transactionStatuses?: TransactionStatus[];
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

export interface AccountHolderTransactionListResponse {
  accountTransactionLists?: AccountTransactionList[];
  invalidFields?: ErrorFieldType[];
  pspReference?: string;
  resultCode?: string;
}

export type SplitType =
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

export interface Split {
  account?: string;
  amount: SplitAmount;
  description?: string;
  reference?: string;
  type: SplitType;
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

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

export const DEFAULT_BASE_URL = "https://cal-test.adyen.com/cal/services/Fund/v6";

export interface SDKConfig {
  apiKey?: string;
  username?: string;
  password?: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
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

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

function encodeBasic(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

const RETRYABLE = new Set([429, 502, 503, 504]);

export class FundClient {
  private readonly config: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.config = config;
  }

  private async resolveAuth(): Promise<string | undefined> {
    if (this.config.getAuthHeader) {
      const custom = await this.config.getAuthHeader();
      if (custom) {
        return custom;
      }
    }
    if (this.config.username !== undefined && this.config.password !== undefined) {
      return encodeBasic(this.config.username, this.config.password);
    }
    return undefined;
  }

  private async request<T>(method: string, path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = this.config.timeoutMs ?? 15_000;
    const url = buildUrl(this.config.baseUrl ?? DEFAULT_BASE_URL, path);
    const auth = await this.resolveAuth();

    const headers = new Headers();
    headers.set("Content-Type", "application/json");
    headers.set("Accept", "application/json");
    if (this.config.headers) {
      for (const [key, value] of Object.entries(this.config.headers)) {
        headers.set(key, assertSafeHeader(value));
      }
    }
    if (this.config.apiKey) {
      headers.set("X-API-Key", assertSafeHeader(this.config.apiKey));
    }
    if (auth) {
      headers.set("Authorization", assertSafeHeader(auth));
    }

    let lastError: unknown = new ApiError("Request failed", 0, undefined);
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const composed = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;
      try {
        const response = await fetchFn(url.toString(), {
          method,
          headers,
          body: JSON.stringify(body),
          signal: composed,
        });
        const text = await response.text();
        let parsed: unknown;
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
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        const retryable = error instanceof ApiError ? error.status === 0 || RETRYABLE.has(error.status) : true;
        if (!retryable || attempt >= maxRetries) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** POST /accountHolderBalance */
  accountHolderBalance(
    request: AccountHolderBalanceRequest,
    signal?: AbortSignal
  ): Promise<AccountHolderBalanceResponse> {
    return this.request<AccountHolderBalanceResponse>("POST", "/accountHolderBalance", request, signal);
  }

  /** POST /accountHolderTransactionList */
  accountHolderTransactionList(
    request: AccountHolderTransactionListRequest,
    signal?: AbortSignal
  ): Promise<AccountHolderTransactionListResponse> {
    return this.request<AccountHolderTransactionListResponse>(
      "POST",
      "/accountHolderTransactionList",
      request,
      signal
    );
  }

  /** POST /debitAccountHolder */
  debitAccountHolder(
    request: DebitAccountHolderRequest,
    signal?: AbortSignal
  ): Promise<DebitAccountHolderResponse> {
    return this.request<DebitAccountHolderResponse>("POST", "/debitAccountHolder", request, signal);
  }

  /** POST /payoutAccountHolder */
  payoutAccountHolder(
    request: PayoutAccountHolderRequest,
    signal?: AbortSignal
  ): Promise<PayoutAccountHolderResponse> {
    return this.request<PayoutAccountHolderResponse>("POST", "/payoutAccountHolder", request, signal);
  }

  /** POST /refundFundsTransfer */
  refundFundsTransfer(
    request: RefundFundsTransferRequest,
    signal?: AbortSignal
  ): Promise<RefundFundsTransferResponse> {
    return this.request<RefundFundsTransferResponse>("POST", "/refundFundsTransfer", request, signal);
  }

  /** POST /refundNotPaidOutTransfers */
  refundNotPaidOutTransfers(
    request: RefundNotPaidOutTransfersRequest,
    signal?: AbortSignal
  ): Promise<RefundNotPaidOutTransfersResponse> {
    return this.request<RefundNotPaidOutTransfersResponse>(
      "POST",
      "/refundNotPaidOutTransfers",
      request,
      signal
    );
  }

  /** POST /setupBeneficiary */
  setupBeneficiary(
    request: SetupBeneficiaryRequest,
    signal?: AbortSignal
  ): Promise<SetupBeneficiaryResponse> {
    return this.request<SetupBeneficiaryResponse>("POST", "/setupBeneficiary", request, signal);
  }

  /** POST /transferFunds */
  transferFunds(request: TransferFundsRequest, signal?: AbortSignal): Promise<TransferFundsResponse> {
    return this.request<TransferFundsResponse>("POST", "/transferFunds", request, signal);
  }
}

export function createFundClient(config: SDKConfig = {}): FundClient {
  return new FundClient(config);
}
