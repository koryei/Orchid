/**
 * Zero-dependency TypeScript SDK for the Adyen Transfers API (v2).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** An amount in minor units together with its ISO currency code. */
export interface Amount {
  currency: string;
  value: number;
}

export interface Address {
  city: string;
  country: string;
  houseNumberOrName: string;
  postalCode: string;
  stateOrProvince?: string;
  street: string;
}

export interface Name {
  firstName?: string;
  fullName?: string;
  infix?: string;
  lastName?: string;
}

export interface BankAccountInfo {
  address?: Address;
  iban?: string;
  ownerName?: Name;
}

export interface NameLocation {
  city?: string;
  country?: string;
  countryOfOrigin?: string;
  name?: string;
  rawData?: string;
  state?: string;
}

export interface MerchantData {
  acquirerId?: string;
  mcc?: string;
  merchantId?: string;
  nameLocation?: NameLocation;
  postalCode?: string;
}

export type BankPriority = "crossBorder" | "fast" | "instant" | "internal" | "regular" | "wire";

export interface Bank {
  priority?: BankPriority;
}

export interface CounterpartyInfo {
  balanceAccountId?: string;
  bankAccount?: BankAccountInfo;
  transferInstrumentId?: string;
}

export interface Counterparty extends CounterpartyInfo {
  merchant?: MerchantData;
}

export interface TransferInfo {
  amount: Amount;
  balanceAccountId?: string;
  bank?: Bank;
  counterparty: CounterpartyInfo;
  description?: string;
  paymentInstrumentId?: string;
  reference?: string;
  referenceForBeneficiary?: string;
}

export type TransferDirection = "incoming" | "outgoing";

export type TransferReason =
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

export interface Transfer {
  amount: Amount;
  balanceAccountId?: string;
  bank?: Bank;
  counterparty: Counterparty;
  description?: string;
  direction?: TransferDirection;
  id?: string;
  paymentInstrumentId?: string;
  reason?: TransferReason;
  reference?: string;
  referenceForBeneficiary?: string;
  status: string;
}

export type TransactionCategory =
  | "bank"
  | "card"
  | "grants"
  | "internal"
  | "issuedCard"
  | "migration"
  | "platformPayment"
  | "topUp"
  | "upgrade";

export interface Transaction {
  accountHolderId: string;
  amount: Amount;
  balanceAccountId: string;
  balancePlatform: string;
  bookingDate: string;
  category?: TransactionCategory;
  counterparty: Counterparty;
  createdAt: string;
  creationDate?: string;
  description?: string;
  id: string;
  instructedAmount?: Amount;
  paymentInstrumentId?: string;
  reference: string;
  referenceForBeneficiary?: string;
  status: "booked" | "pending";
  transferId?: string;
  type?: string;
  valueDate: string;
}

export interface Link {
  href?: string;
}

export interface Links {
  next?: Link;
  prev?: Link;
}

export interface TransactionSearchResponse {
  _links?: Links;
  data?: Transaction[];
}

export interface InvalidField {
  message: string;
  name: string;
  value: string;
}

export interface RestServiceError {
  detail: string;
  errorCode: string;
  instance?: string;
  invalidFields?: InvalidField[];
  requestId?: string;
  response?: Record<string, unknown>;
  status: number;
  title: string;
  type: string;
}

export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** Query parameters for `GET /transactions`. */
export interface GetTransactionsParams {
  balancePlatform?: string;
  paymentInstrumentId?: string;
  accountHolderId?: string;
  balanceAccountId?: string;
  cursor?: string;
  createdSince: string;
  createdUntil: string;
  limit?: number;
}

/** Optional header for `POST /transfers` when authenticating through SCA. */
export interface TransferRequestOptions {
  wwwAuthenticate?: string;
}

export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/btl/v2";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "GET", path: "/transactions", operationId: "get-transactions" },
  { method: "GET", path: "/transactions/{id}", operationId: "get-transactions-id" },
  { method: "POST", path: "/transfers", operationId: "post-transfers" },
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

export class TransfersError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TransfersError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new TransfersError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new TransfersError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new TransfersError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

/** Encodes a single path segment, rejecting traversal and control characters. */
function pathSegment(value: string): string {
  if (value.length === 0) {
    throw new TransfersError("Path parameter must not be empty", 0, undefined);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\") || /[\u0000-\u001f]/.test(value)) {
    throw new TransfersError("Invalid path parameter", 0, undefined);
  }
  return encodeURIComponent(value);
}

function applyQuery(url: URL, query: Record<string, string | number | undefined>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    url.searchParams.append(key, String(value));
  }
}

interface RequestOptions {
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  headers?: Record<string, string | undefined>;
}

export class TransfersClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = new URL(joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path));
    applyQuery(url, opts.query ?? {});
    const target = url.toString();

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
      for (const [key, value] of Object.entries(opts.headers ?? {})) {
        if (value !== undefined) headers.set(key, headerValue(value, key));
      }
      headers.set("Accept", "application/json");
      let payload: string | undefined;
      if (opts.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(target, {
          method,
          headers,
          ...(payload === undefined ? {} : { body: payload }),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new TransfersError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new TransfersError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof TransfersError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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

  /** Returns all the transactions related to a balance account, account holder, or balance platform. */
  getTransactions(params: GetTransactionsParams): Promise<TransactionSearchResponse> {
    return this.request<TransactionSearchResponse>("GET", "/transactions", {
      query: {
        balancePlatform: params.balancePlatform,
        paymentInstrumentId: params.paymentInstrumentId,
        accountHolderId: params.accountHolderId,
        balanceAccountId: params.balanceAccountId,
        cursor: params.cursor,
        createdSince: params.createdSince,
        createdUntil: params.createdUntil,
        limit: params.limit,
      },
    });
  }

  /** Returns a single transaction. */
  async getTransaction(id: string): Promise<Transaction> {
    return this.request<Transaction>("GET", `/transactions/${pathSegment(id)}`);
  }

  /** Starts a request to transfer funds to a balance account, transfer instrument, or bank account. */
  async transferFunds(body: TransferInfo, options: TransferRequestOptions = {}): Promise<Transfer> {
    return this.request<Transfer>("POST", "/transfers", {
      body,
      headers: { "WWW-Authenticate": options.wwwAuthenticate },
    });
  }
}

export function createClient(config: SDKConfig = {}): TransfersClient {
  return new TransfersClient(config);
}
