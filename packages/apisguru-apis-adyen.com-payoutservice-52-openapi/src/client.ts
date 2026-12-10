/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (v52).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Amount in minor units with an ISO 4217 currency code. */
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

export interface FundSource {
  additionalData?: Record<string, string>;
  billingAddress?: Address;
  card?: Card;
  shopperEmail?: string;
  shopperName?: Name;
  telephoneNumber?: string;
}

export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

export type RecurringContract = "ONECLICK" | "RECURRING" | "PAYOUT";

export type TokenService = "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";

export type EntityType = "NaturalPerson" | "Company";

export interface Recurring {
  contract?: RecurringContract;
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: TokenService;
}

export interface FraudCheckResult {
  accountScore?: number;
  checkId?: number;
  name?: string;
}

export interface FraudCheckResultWrapper {
  FraudCheckResult?: FraudCheckResult;
}

export interface FraudResult {
  accountScore?: number;
  results?: FraudCheckResultWrapper[];
}

export type ResultCode =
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

export interface PayoutRequest {
  amount?: Amount;
  billingAddress?: Address;
  card?: Card;
  fraudOffset?: number;
  fundSource?: FundSource;
  merchantAccount?: string;
  recurring?: Recurring;
  reference?: string;
  selectedRecurringDetailReference?: string;
  shopperEmail?: string;
  shopperInteraction?: ShopperInteraction;
  shopperName?: Name;
  shopperReference?: string;
  telephoneNumber?: string;
}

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
  resultCode?: ResultCode;
}

export interface ModifyRequest {
  additionalData?: Record<string, string>;
  merchantAccount?: string;
  originalReference?: string;
}

export interface ModifyResponse {
  additionalData?: Record<string, string>;
  pspReference?: string;
  response?: string;
}

export interface StoreDetailRequest {
  additionalData?: Record<string, string>;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth?: string;
  entityType?: EntityType;
  fraudOffset?: number;
  merchantAccount?: string;
  nationality?: string;
  recurring?: Recurring;
  selectedBrand?: string;
  shopperEmail?: string;
  shopperName?: Name;
  shopperReference?: string;
  socialSecurityNumber?: string;
  telephoneNumber?: string;
}

export interface StoreDetailResponse {
  additionalData?: Record<string, string>;
  pspReference?: string;
  recurringDetailReference?: string;
  resultCode?: string;
}

export interface StoreDetailAndSubmitRequest {
  additionalData?: Record<string, string>;
  amount?: Amount;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth?: string;
  entityType?: EntityType;
  fraudOffset?: number;
  merchantAccount?: string;
  nationality?: string;
  recurring?: Recurring;
  reference?: string;
  selectedBrand?: string;
  shopperEmail?: string;
  shopperName?: Name;
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
  telephoneNumber?: string;
}

export interface StoreDetailAndSubmitResponse {
  additionalData?: Record<string, string>;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: string;
}

export interface SubmitRequest {
  additionalData?: Record<string, string>;
  amount?: Amount;
  dateOfBirth?: string;
  entityType?: EntityType;
  fraudOffset?: number;
  merchantAccount?: string;
  nationality?: string;
  recurring?: Recurring;
  reference?: string;
  selectedRecurringDetailReference?: string;
  shopperEmail?: string;
  shopperName?: Name;
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

export interface SubmitResponse {
  additionalData?: Record<string, string>;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: string;
}

export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v52";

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

export class PayoutClient {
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
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new PayoutError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof PayoutError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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

  /** Confirm a payout that was previously submitted. */
  confirmThirdParty(body: ModifyRequest): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/confirmThirdParty", body);
  }

  /** Cancel a payout that was previously submitted. */
  declineThirdParty(body: ModifyRequest): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/declineThirdParty", body);
  }

  /** Make an instant card payout. */
  payout(body: PayoutRequest): Promise<PayoutResponse> {
    return this.request<PayoutResponse>("POST", "/payout", body);
  }

  /** Store payout details under the PAYOUT recurring contract. */
  storeDetail(body: StoreDetailRequest): Promise<StoreDetailResponse> {
    return this.request<StoreDetailResponse>("POST", "/storeDetail", body);
  }

  /** Store payout details and submit a payout in one call. */
  storeDetailAndSubmitThirdParty(body: StoreDetailAndSubmitRequest): Promise<StoreDetailAndSubmitResponse> {
    return this.request<StoreDetailAndSubmitResponse>("POST", "/storeDetailAndSubmitThirdParty", body);
  }

  /** Submit a payout using previously stored payment details. */
  submitThirdParty(body: SubmitRequest): Promise<SubmitResponse> {
    return this.request<SubmitResponse>("POST", "/submitThirdParty", body);
  }
}

export function createClient(config: SDKConfig = {}): PayoutClient {
  return new PayoutClient(config);
}
