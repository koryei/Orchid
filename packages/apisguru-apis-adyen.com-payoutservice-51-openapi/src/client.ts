/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (Payout v51).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Additional or industry-specific name-value pairs. */
export type AdditionalDataMap = Record<string, string>;

export interface Amount {
  /** The three-character ISO currency code. */
  currency: string;
  /** The amount of the transaction, in minor units. */
  value: number;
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

export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

export interface FundSource {
  additionalData?: AdditionalDataMap;
  billingAddress?: Address;
  card?: Card;
  shopperEmail?: string;
  shopperName?: Name;
  telephoneNumber?: string;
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

export interface ServiceError {
  additionalData?: AdditionalDataMap;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export interface ModifyRequest {
  additionalData?: AdditionalDataMap;
  merchantAccount?: string;
  originalReference?: string;
}

export interface ModifyResponse {
  additionalData?: AdditionalDataMap;
  pspReference?: string;
  response?: string;
}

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
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperName?: Name;
  shopperReference?: string;
  telephoneNumber?: string;
}

export interface PayoutResponse {
  additionalData?: AdditionalDataMap;
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  fraudResult?: FraudResult;
  issuerUrl?: string;
  md?: string;
  paRequest?: string;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: string;
}

export interface StoreDetailRequest {
  additionalData?: AdditionalDataMap;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "Company";
  fraudOffset?: number;
  merchantAccount?: string;
  nationality?: string;
  recurring?: Recurring;
  selectedBrand?: string;
  shopperEmail?: string;
  shopperName?: Name;
  shopperReference?: string;
  socialSecurityNumber?: string;
}

export interface StoreDetailResponse {
  additionalData?: AdditionalDataMap;
  pspReference?: string;
  recurringDetailReference?: string;
  resultCode?: string;
}

export interface StoreDetailAndSubmitRequest {
  additionalData?: AdditionalDataMap;
  amount?: Amount;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "Company";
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
}

export interface StoreDetailAndSubmitResponse {
  additionalData?: AdditionalDataMap;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: string;
}

export interface SubmitRequest {
  additionalData?: AdditionalDataMap;
  amount?: Amount;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "Company";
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
  additionalData?: AdditionalDataMap;
  pspReference?: string;
  refusalReason?: string;
  resultCode?: string;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v51";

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

export class PayoutServiceError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PayoutServiceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PayoutServiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new PayoutServiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new PayoutServiceError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class PayoutServiceClient {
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
              throw new PayoutServiceError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new PayoutServiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof PayoutServiceError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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

  /** Confirm a payout. */
  confirmThirdParty(body: ModifyRequest): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/confirmThirdParty", body);
  }

  /** Cancel a payout. */
  declineThirdParty(body: ModifyRequest): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/declineThirdParty", body);
  }

  /** Make an instant card payout. */
  payout(body: PayoutRequest): Promise<PayoutResponse> {
    return this.request<PayoutResponse>("POST", "/payout", body);
  }

  /** Store payout details. */
  storeDetail(body: StoreDetailRequest): Promise<StoreDetailResponse> {
    return this.request<StoreDetailResponse>("POST", "/storeDetail", body);
  }

  /** Store details and submit a payout. */
  storeDetailAndSubmitThirdParty(body: StoreDetailAndSubmitRequest): Promise<StoreDetailAndSubmitResponse> {
    return this.request<StoreDetailAndSubmitResponse>("POST", "/storeDetailAndSubmitThirdParty", body);
  }

  /** Submit a payout. */
  submitThirdParty(body: SubmitRequest): Promise<SubmitResponse> {
    return this.request<SubmitResponse>("POST", "/submitThirdParty", body);
  }
}

export function createClient(config: SDKConfig = {}): PayoutServiceClient {
  return new PayoutServiceClient(config);
}
