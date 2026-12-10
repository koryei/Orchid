/**
 * Zero-dependency TypeScript SDK for the Adyen Recurring API (v49).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Amount {
  currency?: string;
  value?: number;
}

export interface Address {
  city?: string;
  country?: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
}

export interface Name {
  firstName?: string;
  lastName?: string;
}

export interface BankAccount {
  bankAccountNumber?: string;
  bankCity?: string;
  bankLocationId?: string;
  bankName?: string;
  bic?: string;
  countryCode?: string;
  iban?: string;
  ownerName?: string;
  taxId?: string;
}

export interface Card {
  cvc?: string;
  expiryMonth?: string;
  expiryYear?: string;
  holderName?: string;
  issueNumber?: string;
  number?: string;
  startMonth?: string;
  startYear?: string;
}

export type RecurringContract = "ONECLICK" | "RECURRING" | "PAYOUT";

export type TokenService = "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";

export interface Recurring {
  contract?: RecurringContract;
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: TokenService;
}

export interface TokenDetails {
  tokenData?: Record<string, string>;
  tokenDataType?: string;
}

export interface RecurringDetail {
  additionalData?: Record<string, string>;
  alias?: string;
  aliasType?: string;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  contractTypes?: string[];
  creationDate?: string;
  firstPspReference?: string;
  name?: string;
  paymentMethodVariant?: string;
  recurringDetailReference: string;
  shopperName?: Name;
  socialSecurityNumber?: string;
  tokenDetails?: TokenDetails;
  variant: string;
}

export interface RecurringDetailWrapper {
  RecurringDetail?: RecurringDetail;
}

export interface PermitRestriction {
  maxAmount?: Amount;
  singleTransactionLimit?: Amount;
  singleUse?: boolean;
}

export interface Permit {
  partnerId?: string;
  profileReference?: string;
  restriction?: PermitRestriction;
  resultKey?: string;
  validTillDate?: string;
}

export interface PermitResult {
  resultKey?: string;
  token?: string;
}

export interface CreatePermitRequest {
  merchantAccount: string;
  permits: Permit[];
  recurringDetailReference: string;
  shopperReference: string;
}

export interface CreatePermitResult {
  permitResultList?: PermitResult[];
  pspReference?: string;
}

export interface DisableRequest {
  contract?: string;
  merchantAccount: string;
  recurringDetailReference?: string;
  shopperReference: string;
}

export interface DisableResult {
  response?: string;
}

export interface NotifyShopperRequest {
  amount: Amount;
  billingDate?: string;
  billingSequenceNumber?: string;
  displayedReference?: string;
  merchantAccount: string;
  recurringDetailReference?: string;
  reference: string;
  shopperReference: string;
  storedPaymentMethodId?: string;
}

export interface NotifyShopperResult {
  displayedReference?: string;
  message?: string;
  pspReference?: string;
  reference?: string;
  resultCode?: string;
  shopperNotificationReference?: string;
  storedPaymentMethodId?: string;
}

export interface RecurringDetailsRequest {
  merchantAccount: string;
  recurring?: Recurring;
  shopperReference: string;
}

export interface RecurringDetailsResult {
  creationDate?: string;
  details?: RecurringDetailWrapper[];
  lastKnownShopperEmail?: string;
  shopperReference?: string;
}

export interface ScheduleAccountUpdaterRequest {
  additionalData?: Record<string, string>;
  card?: Card;
  merchantAccount: string;
  reference: string;
  selectedRecurringDetailReference?: string;
  shopperReference?: string;
}

export interface ScheduleAccountUpdaterResult {
  pspReference: string;
  result: string;
}

export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Recurring/v49";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/createPermit", operationId: "post-createPermit" },
  { method: "POST", path: "/disable", operationId: "post-disable" },
  { method: "POST", path: "/listRecurringDetails", operationId: "post-listRecurringDetails" },
  { method: "POST", path: "/notifyShopper", operationId: "post-notifyShopper" },
  { method: "POST", path: "/scheduleAccountUpdater", operationId: "post-scheduleAccountUpdater" },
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

export class RecurringError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RecurringError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new RecurringError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new RecurringError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new RecurringError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class RecurringClient {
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
              throw new RecurringError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new RecurringError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof RecurringError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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

  /** Create new permits linked to a recurring contract. */
  createPermit(body: CreatePermitRequest): Promise<CreatePermitResult> {
    return this.request<CreatePermitResult>("POST", "/createPermit", body);
  }

  /** Disable stored payment details. */
  disable(body: DisableRequest): Promise<DisableResult> {
    return this.request<DisableResult>("POST", "/disable", body);
  }

  /** Get stored payment details for a shopper. */
  listRecurringDetails(body: RecurringDetailsRequest): Promise<RecurringDetailsResult> {
    return this.request<RecurringDetailsResult>("POST", "/listRecurringDetails", body);
  }

  /** Ask the issuer to notify the shopper about an upcoming recurring payment. */
  notifyShopper(body: NotifyShopperRequest): Promise<NotifyShopperResult> {
    return this.request<NotifyShopperResult>("POST", "/notifyShopper", body);
  }

  /** Schedule running the Account Updater for a card or stored detail. */
  scheduleAccountUpdater(body: ScheduleAccountUpdaterRequest): Promise<ScheduleAccountUpdaterResult> {
    return this.request<ScheduleAccountUpdaterResult>("POST", "/scheduleAccountUpdater", body);
  }
}

export function createClient(config: SDKConfig = {}): RecurringClient {
  return new RecurringClient(config);
}
