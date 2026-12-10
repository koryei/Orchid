/**
 * Zero-dependency TypeScript SDK for the Adyen Transfers API (TransferService v4).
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

/** Street address of a party. */
export interface Address {
  city?: string;
  country: string;
  line1?: string;
  line2?: string;
  postalCode?: string;
  stateOrProvince?: string;
}

/** Owner of a bank account. */
export interface PartyIdentification {
  address?: Address;
  dateOfBirth?: string;
  firstName?: string;
  fullName: string;
  lastName?: string;
  reference?: string;
  type?: "individual" | "organization" | "unknown";
}

/** The ultimate sender of the funds of a transfer (ultimate debtor). */
export interface UltimatePartyIdentification {
  address?: Address;
  dateOfBirth?: string;
  firstName?: string;
  fullName: string;
  lastName?: string;
  reference?: string;
  type?: "individual" | "organization" | "unknown";
}

/** Additional identification codes of the bank. */
export interface AdditionalBankIdentification {
  code?: string;
  type?: "gbSortCode" | "usRoutingNumber";
}

/** Bank account identification, discriminated by `type`. */
export interface BankAccountIdentification {
  type: string;
  accountNumber?: string;
  iban?: string;
  bic?: string;
  sortCode?: string;
  routingNumber?: string;
  bankCode?: string;
  branchNumber?: string;
  clearingCode?: string;
  clearingNumber?: string;
  bsbCode?: string;
  institutionNumber?: string;
  transitNumber?: string;
  accountType?: "checking" | "savings";
  additionalBankIdentification?: AdditionalBankIdentification;
}

/** Bank account details of a counterparty. */
export interface BankAccountV3 {
  accountHolder: PartyIdentification;
  accountIdentification: BankAccountIdentification;
}

/** The receiving party of a transfer. */
export interface CounterpartyInfoV3 {
  balanceAccountId?: string;
  bankAccount?: BankAccountV3;
  transferInstrumentId?: string;
}

/** Merchant name and location. */
export interface NameLocation {
  city?: string;
  country?: string;
  countryOfOrigin?: string;
  name?: string;
  rawData?: string;
  state?: string;
}

/** Merchant details attached to a transaction. */
export interface MerchantData {
  acquirerId?: string;
  mcc?: string;
  merchantId?: string;
  nameLocation?: NameLocation;
  postalCode?: string;
}

/** Counterparty as returned in transfers. */
export interface CounterpartyV3 {
  balanceAccountId?: string;
  bankAccount?: BankAccountV3;
  merchant?: MerchantData;
  transferInstrumentId?: string;
}

/** Counterparty used when requesting a capital grant. */
export interface Counterparty {
  accountHolderId?: string;
  balanceAccountId?: string;
  transferInstrumentId?: string;
}

/** Outstanding principal, fee and total in one currency. */
export interface CapitalBalance {
  currency: string;
  fee: number;
  principal: number;
  total: number;
}

/** Fee charged for a grant. */
export interface Fee {
  amount: Amount;
}

/** The 30-day repayment threshold configuration. */
export interface ThresholdRepayment {
  amount: Amount;
}

/** Repayment term configuration. */
export interface RepaymentTerm {
  estimatedDays: number;
  maximumDays?: number;
}

/** Repayment configuration of a grant. */
export interface Repayment {
  basisPoints: number;
  term?: RepaymentTerm;
  threshold?: ThresholdRepayment;
}

/** A grant reference with status and outstanding balances. */
export interface CapitalGrant {
  amount?: Amount;
  balances: CapitalBalance;
  counterparty?: Counterparty;
  fee?: Fee;
  grantAccountId: string;
  grantOfferId: string;
  id: string;
  repayment?: Repayment;
  status: "Pending" | "Active" | "Repaid";
}

/** Payload used to request a grant payout. */
export interface CapitalGrantInfo {
  counterparty?: Counterparty;
  grantAccountId: string;
  grantOfferId: string;
}

/** A list wrapper around grant references. */
export interface CapitalGrants {
  grants: CapitalGrant[];
}

/** Pagination link. */
export interface Link {
  href?: string;
}

/** Next/previous page links. */
export interface Links {
  next?: Link;
  prev?: Link;
}

/** A single validation error reported by the REST layer. */
export interface InvalidField {
  message: string;
  name: string;
  value: string;
}

/** Arbitrary JSON payload. */
export interface JSONObject {
  [key: string]: unknown;
}

/** Problem details returned on any non-2xx response. */
export interface RestServiceError {
  detail: string;
  errorCode: string;
  instance?: string;
  invalidFields?: InvalidField[];
  requestId?: string;
  response?: JSONObject;
  status: number;
  title: string;
  type: string;
}

/** Legacy error shape returned by the transfers endpoint. */
export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** Category data of a bank transfer. */
export interface BankCategoryData {
  priority?: "crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire";
  type?: "bank";
}

/** Category data of an internal transfer. */
export interface InternalCategoryData {
  modificationMerchantReference?: string;
  modificationPspReference?: string;
  type?: "internal";
}

/** Validation fact evaluated for an issued card transfer. */
export interface TransferNotificationValidationFact {
  result?: string;
  type?: string;
}

/** Metadata of a relayed authorisation. */
export interface RelayedAuthorisationData {
  metadata?: Record<string, string>;
  reference?: string;
}

/** Category data of a transfer initiated by an Adyen-issued card. */
export interface IssuedCard {
  authorisationType?: string;
  panEntryMode?: "chip" | "cof" | "contactless" | "ecommerce" | "magstripe" | "manual" | "token";
  processingType?:
    | "atmWithdraw"
    | "balanceInquiry"
    | "ecommerce"
    | "moto"
    | "pos"
    | "purchaseWithCashback"
    | "recurring"
    | "token";
  relayedAuthorisationData?: RelayedAuthorisationData;
  schemeTraceId?: string;
  schemeUniqueTransactionId?: string;
  type?: "issuedCard";
  validationFacts?: TransferNotificationValidationFact[];
}

/** Category data of a platform payment. */
export interface PlatformPayment {
  modificationMerchantReference?: string;
  modificationPspReference?: string;
  paymentMerchantReference?: string;
  platformPaymentType?:
    | "AcquiringFees"
    | "AdyenCommission"
    | "AdyenFees"
    | "AdyenMarkup"
    | "BalanceAccount"
    | "Commission"
    | "Default"
    | "Interchange"
    | "PaymentFee"
    | "Remainder"
    | "SchemeFee"
    | "TopUp"
    | "VAT";
  pspPaymentReference?: string;
  type?: "platformPayment";
}

/** Resource reference used in transfer responses. */
export interface ResourceReference {
  description?: string;
  id?: string;
  reference?: string;
}

/** Payment instrument used in a transfer. */
export interface PaymentInstrument {
  description?: string;
  id?: string;
  reference?: string;
  tokenType?: string;
}

/** Transfer details attached to a transaction. */
export interface TransferData {
  id?: string;
  reference: string;
}

/** A booked or pending balance account transaction. */
export interface Transaction {
  accountHolder: ResourceReference;
  amount: Amount;
  balanceAccount: ResourceReference;
  balancePlatform: string;
  bookingDate: string;
  creationDate?: string;
  id: string;
  status: "booked" | "pending";
  transfer?: TransferData;
  valueDate: string;
}

/** Cursor-paginated transaction search result. */
export interface TransactionSearchResponse {
  _links?: Links;
  data?: Transaction[];
}

/** The result of a transfer request. */
export interface Transfer {
  accountHolder?: ResourceReference;
  amount: Amount;
  balanceAccount?: ResourceReference;
  category: "bank" | "internal" | "issuedCard" | "platformPayment";
  categoryData?: BankCategoryData | InternalCategoryData | IssuedCard | PlatformPayment;
  counterparty: CounterpartyV3;
  creationDate?: string;
  description?: string;
  direction?: "incoming" | "outgoing";
  id?: string;
  paymentInstrument?: PaymentInstrument;
  reason?:
    | "amountLimitExceeded"
    | "approved"
    | "balanceAccountTemporarilyBlockedByTransactionRule"
    | "counterpartyAccountBlocked"
    | "counterpartyAccountClosed"
    | "counterpartyAccountNotFound"
    | "counterpartyAddressRequired"
    | "counterpartyBankTimedOut"
    | "counterpartyBankUnavailable"
    | "declinedByTransactionRule"
    | "error"
    | "notEnoughBalance"
    | "refusedByCounterpartyBank"
    | "routeNotFound"
    | "scaFailed"
    | "unknown";
  reference?: string;
  referenceForBeneficiary?: string;
  status: string;
}

/** Payload used to start a transfer. */
export interface TransferInfo {
  amount: Amount;
  balanceAccountId?: string;
  category: "bank" | "internal" | "issuedCard" | "platformPayment" | "card";
  counterparty: CounterpartyInfoV3;
  description?: string;
  paymentInstrumentId?: string;
  priority?: "crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire";
  reference?: string;
  referenceForBeneficiary?: string;
  ultimateParty?: UltimatePartyIdentification;
}

/** Payload used to return previously transferred funds. */
export interface ReturnTransferRequest {
  amount: Amount;
  reference?: string;
}

/** Result of a transfer return. */
export interface ReturnTransferResponse {
  id?: string;
  reference?: string;
  status?: "Authorised" | "Declined";
  transferId?: string;
}

/** Query parameters of the transaction search endpoint. */
export interface TransactionSearchQuery {
  balancePlatform?: string;
  paymentInstrumentId?: string;
  accountHolderId?: string;
  balanceAccountId?: string;
  cursor?: string;
  createdSince: string;
  createdUntil: string;
  limit?: number;
}

export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/btl/v4";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "GET", path: "/grants", operationId: "get-grants" },
  { method: "POST", path: "/grants", operationId: "post-grants" },
  { method: "GET", path: "/grants/{id}", operationId: "get-grants-id" },
  { method: "GET", path: "/transactions", operationId: "get-transactions" },
  { method: "GET", path: "/transactions/{id}", operationId: "get-transactions-id" },
  { method: "POST", path: "/transfers", operationId: "post-transfers" },
  {
    method: "POST",
    path: "/transfers/{transferId}/returns",
    operationId: "post-transfers-transferId-returns",
  },
];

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

export class TransferServiceError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TransferServiceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new TransferServiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new TransferServiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new TransferServiceError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

function buildQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      search.set(key, String(value));
    }
  }
  const serialized = search.toString();
  return serialized.length > 0 ? `?${serialized}` : "";
}

export class TransferServiceClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<T> {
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
      for (const [key, value] of Object.entries(extraHeaders ?? {})) {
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
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new TransferServiceError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new TransferServiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (
          error instanceof TransferServiceError &&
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

  /** Returns a list of grants with status and outstanding balances. */
  getGrants(query: { counterpartyAccountHolderId?: string } = {}): Promise<CapitalGrants> {
    return this.request<CapitalGrants>("GET", `/grants${buildQuery(query)}`);
  }

  /** Requests the payout of the selected grant offer. */
  postGrants(body: CapitalGrantInfo): Promise<CapitalGrant> {
    return this.request<CapitalGrant>("POST", "/grants", body);
  }

  /** Returns the details of a grant reference specified in the path. */
  getGrantById(id: string): Promise<CapitalGrant> {
    return this.request<CapitalGrant>("GET", `/grants/${encodePathSegment(id)}`);
  }

  /** Returns all transactions for a balance account, account holder or balance platform. */
  getTransactions(query: TransactionSearchQuery): Promise<TransactionSearchResponse> {
    const params: Record<string, string | number | undefined> = {
      balancePlatform: query.balancePlatform,
      paymentInstrumentId: query.paymentInstrumentId,
      accountHolderId: query.accountHolderId,
      balanceAccountId: query.balanceAccountId,
      cursor: query.cursor,
      createdSince: query.createdSince,
      createdUntil: query.createdUntil,
      limit: query.limit,
    };
    return this.request<TransactionSearchResponse>("GET", `/transactions${buildQuery(params)}`);
  }

  /** Returns a single transaction by id. */
  getTransactionById(id: string): Promise<Transaction> {
    return this.request<Transaction>("GET", `/transactions/${encodePathSegment(id)}`);
  }

  /** Starts a transfer of funds. */
  transferFunds(body: TransferInfo, options: { wwwAuthenticate?: string } = {}): Promise<Transfer> {
    const header = options.wwwAuthenticate;
    if (header === undefined) {
      return this.request<Transfer>("POST", "/transfers", body);
    }
    return this.request<Transfer>("POST", "/transfers", body, { "WWW-Authenticate": header });
  }

  /** Returns previously transferred funds without creating a new transfer id. */
  returnTransfer(transferId: string, body: ReturnTransferRequest): Promise<ReturnTransferResponse> {
    return this.request<ReturnTransferResponse>(
      "POST",
      `/transfers/${encodePathSegment(transferId)}/returns`,
      body
    );
  }
}

export function createClient(config: SDKConfig = {}): TransferServiceClient {
  return new TransferServiceClient(config);
}
