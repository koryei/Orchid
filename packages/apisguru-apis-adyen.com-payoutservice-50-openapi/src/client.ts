/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (v50).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A postal address. */
export interface Address {
  street: string;
  houseNumberOrName: string;
  city: string;
  postalCode: string;
  country: string;
  stateOrProvince?: string;
}

/** An amount in minor units plus its ISO currency code. */
export interface Amount {
  value: number;
  currency: string;
}

/** Bank account details used for payouts. */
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

/** Card details used for payouts. */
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

/** A person's name. */
export interface Name {
  firstName: string;
  lastName: string;
}

/** Recurring contract settings. */
export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

/** The person or entity funding the payout. */
export interface FundSource {
  additionalData?: Record<string, string>;
  billingAddress?: Address;
  card?: Card;
  shopperEmail?: string;
  shopperName?: Name;
  telephoneNumber?: string;
}

/** A single risk check result. */
export interface FraudCheckResult {
  accountScore: number;
  checkId: number;
  name: string;
}

/** Wrapper around a single risk check result. */
export interface FraudCheckResultWrapper {
  FraudCheckResult?: FraudCheckResult;
}

/** Aggregated fraud result. */
export interface FraudResult {
  accountScore: number;
  results?: FraudCheckResultWrapper[];
}

/** Request body for confirming or cancelling a payout. */
export interface ModifyRequest {
  merchantAccount: string;
  originalReference: string;
  additionalData?: Record<string, string>;
}

/** Response body for confirming or cancelling a payout. */
export interface ModifyResponse {
  pspReference: string;
  response: string;
  additionalData?: Record<string, string>;
}

/** Request body for an instant card payout. */
export interface PayoutRequest {
  merchantAccount: string;
  reference: string;
  amount: Amount;
  billingAddress?: Address;
  card?: Card;
  fraudOffset?: number;
  fundSource?: FundSource;
  recurring?: Recurring;
  selectedRecurringDetailReference?: string;
  shopperEmail?: string;
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperName?: Name;
  shopperReference?: string;
  telephoneNumber?: string;
}

/** Response body for an instant card payout. */
export interface PayoutResponse {
  additionalData?: Record<string, string>;
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  fraudResult?: FraudResult;
  issuerUrl?: string;
  md?: string;
  paRequest?: string;
  pspReference?: string;
  refusalReason?: string;
  resultCode?:
    | "AuthenticationFinished"
    | "AuthenticationNotRequired"
    | "Authorised"
    | "Cancelled"
    | "ChallengeShopper"
    | "Error"
    | "IdentifyShopper"
    | "PartiallyAuthorised"
    | "Pending"
    | "PresentToShopper"
    | "Received"
    | "RedirectShopper"
    | "Refused"
    | "Success";
}

/** Request body for storing payout details. */
export interface StoreDetailRequest {
  merchantAccount: string;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  dateOfBirth: string;
  nationality: string;
  entityType: "NaturalPerson" | "Company";
  additionalData?: Record<string, string>;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  fraudOffset?: number;
  selectedBrand?: string;
  shopperName?: Name;
  socialSecurityNumber?: string;
}

/** Response body for storing payout details. */
export interface StoreDetailResponse {
  pspReference: string;
  recurringDetailReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
}

/** Request body for storing details and submitting a payout in one call. */
export interface StoreDetailAndSubmitRequest {
  merchantAccount: string;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  dateOfBirth: string;
  nationality: string;
  entityType: "NaturalPerson" | "Company";
  reference: string;
  amount: Amount;
  additionalData?: Record<string, string>;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  fraudOffset?: number;
  selectedBrand?: string;
  shopperName?: Name;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

/** Response body for storing details and submitting a payout. */
export interface StoreDetailAndSubmitResponse {
  pspReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
  refusalReason?: string;
}

/** Request body for submitting a payout with stored details. */
export interface SubmitRequest {
  merchantAccount: string;
  reference: string;
  amount: Amount;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  selectedRecurringDetailReference: string;
  additionalData?: Record<string, string>;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "Company";
  fraudOffset?: number;
  nationality?: string;
  shopperName?: Name;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

/** Response body for submitting a payout. */
export interface SubmitResponse {
  pspReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
  refusalReason?: string;
}

/** Error payload returned by the API for non-2xx responses. */
export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v50";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/confirmThirdParty", operationId: "post-confirmThirdParty" },
  { method: "POST", path: "/declineThirdParty", operationId: "post-declineThirdParty" },
  { method: "POST", path: "/payout", operationId: "post-payout" },
  { method: "POST", path: "/storeDetail", operationId: "post-storeDetail" },
  { method: "POST", path: "/storeDetailAndSubmitThirdParty", operationId: "post-storeDetailAndSubmitThirdParty" },
  { method: "POST", path: "/submitThirdParty", operationId: "post-submitThirdParty" },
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

export class PayoutError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PayoutError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PayoutError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new PayoutError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new PayoutError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class PayoutClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
      headers.set(key, headerValue(value, key));
    }
    if (this.cfg.apiKey) {
      headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
    } else if (this.cfg.basicAuth) {
      headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(method: string, path: string, body: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch.bind(globalThis);
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    let attempt = 0;
    while (true) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, {
          method,
          headers: this.buildHeaders(payload !== undefined),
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
              throw new PayoutError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          attempt += 1;
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * attempt);
          continue;
        }
        throw new PayoutError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        const retryable =
          !(error instanceof PayoutError) || error.status === 0 || error.status === 429 || error.status >= 500;
        if (retryable && attempt < maxRetries) {
          attempt += 1;
          await sleep(baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  /** Confirms a previously submitted payout. */
  confirmThirdParty(body: ModifyRequest): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/confirmThirdParty", body);
  }

  /** Cancels a previously submitted payout. */
  declineThirdParty(body: ModifyRequest): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/declineThirdParty", body);
  }

  /** Makes an instant card payout. */
  payout(body: PayoutRequest): Promise<PayoutResponse> {
    return this.request<PayoutResponse>("POST", "/payout", body);
  }

  /** Stores payout details under the PAYOUT recurring contract. */
  storeDetail(body: StoreDetailRequest): Promise<StoreDetailResponse> {
    return this.request<StoreDetailResponse>("POST", "/storeDetail", body);
  }

  /** Stores payout details and submits a payout in one call. */
  storeDetailAndSubmitThirdParty(body: StoreDetailAndSubmitRequest): Promise<StoreDetailAndSubmitResponse> {
    return this.request<StoreDetailAndSubmitResponse>("POST", "/storeDetailAndSubmitThirdParty", body);
  }

  /** Submits a payout using previously stored payment details. */
  submitThirdParty(body: SubmitRequest): Promise<SubmitResponse> {
    return this.request<SubmitResponse>("POST", "/submitThirdParty", body);
  }
}

export function createClient(config: SDKConfig = {}): PayoutClient {
  return new PayoutClient(config);
}
