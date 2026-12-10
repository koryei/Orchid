/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (v49).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Adyen payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link PayoutServiceClient}. */
export interface PayoutServiceClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PayoutApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PayoutApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v49";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// ---------------------------------------------------------------------------
// Shared model pieces
// ---------------------------------------------------------------------------

export interface Amount extends JsonObject {
  currency?: string;
  value?: number;
}

export interface Address extends JsonObject {
  city?: string;
  country?: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
}

export interface Name extends JsonObject {
  firstName?: string;
  gender?: "MALE" | "FEMALE" | "UNKNOWN";
  infix?: string;
  lastName?: string;
}

export interface Card extends JsonObject {
  cvc?: string;
  expiryMonth?: string;
  expiryYear?: string;
  holderName?: string;
  issueNumber?: string;
  number?: string;
  startMonth?: string;
  startYear?: string;
}

export interface BankAccount extends JsonObject {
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

export interface Recurring extends JsonObject {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE";
}

export type AdditionalData = Record<string, string>;

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export interface ModifyRequest extends JsonObject {
  additionalData?: AdditionalData;
  merchantAccount: string;
  originalReference: string;
}

export interface PayoutRequest extends JsonObject {
  additionalData?: AdditionalData;
  amount: Amount;
  bankAccount?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "CompanyName";
  fraudOffset?: number;
  merchantAccount: string;
  nationality?: string;
  recurring?: Recurring;
  reference: string;
  selectedRecurringDetailReference?: string;
  shopperEmail?: string;
  shopperName?: Name;
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
  telephoneNumber?: string;
}

export interface StoreDetailRequest extends JsonObject {
  additionalData?: AdditionalData;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "Company";
  fraudOffset?: number;
  merchantAccount: string;
  nationality?: string;
  recurring: Recurring;
  selectedBrand?: string;
  shopperEmail: string;
  shopperName?: Name;
  shopperReference: string;
  socialSecurityNumber?: string;
}

export interface StoreDetailAndSubmitRequest extends JsonObject {
  additionalData?: AdditionalData;
  amount: Amount;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  dateOfBirth: string;
  entityType: "NaturalPerson" | "Company";
  fraudOffset?: number;
  merchantAccount: string;
  nationality: string;
  recurring: Recurring;
  reference: string;
  selectedBrand?: string;
  shopperEmail: string;
  shopperName?: Name;
  shopperReference: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

export interface SubmitRequest extends JsonObject {
  additionalData?: AdditionalData;
  amount: Amount;
  dateOfBirth?: string;
  entityType?: "NaturalPerson" | "Company";
  fraudOffset?: number;
  merchantAccount: string;
  nationality?: string;
  recurring: Recurring;
  reference: string;
  selectedRecurringDetailReference: string;
  shopperEmail: string;
  shopperName?: Name;
  shopperReference: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

export interface ModifyResponse extends JsonObject {
  additionalData?: AdditionalData;
  pspReference: string;
  response: string;
}

export interface PayoutResponse extends JsonObject {
  additionalData?: AdditionalData;
  authCode?: string;
  dccAmount?: Amount;
  dccSignature?: string;
  issuerUrl?: string;
  md?: string;
  paRequest?: string;
  pspReference?: string;
  refusalReason?: string;
  resultCode?:
    | "AuthenticationFinished"
    | "Authorised"
    | "Cancelled"
    | "ChallengeShopper"
    | "Error"
    | "IdentifyShopper"
    | "Pending"
    | "PresentToShopper"
    | "Received"
    | "RedirectShopper"
    | "Refused";
}

export interface StoreDetailResponse extends JsonObject {
  additionalData?: AdditionalData;
  pspReference: string;
  recurringDetailReference: string;
  resultCode: string;
}

export interface StoreDetailAndSubmitResponse extends JsonObject {
  additionalData?: AdditionalData;
  pspReference: string;
  refusalReason?: string;
  resultCode: string;
}

export interface SubmitResponse extends JsonObject {
  additionalData?: AdditionalData;
  pspReference: string;
  refusalReason?: string;
  resultCode: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/confirmThirdParty", operationId: "post-confirmThirdParty" },
  { method: "POST", path: "/declineThirdParty", operationId: "post-declineThirdParty" },
  { method: "POST", path: "/payout", operationId: "post-payout" },
  { method: "POST", path: "/storeDetail", operationId: "post-storeDetail" },
  {
    method: "POST",
    path: "/storeDetailAndSubmitThirdParty",
    operationId: "post-storeDetailAndSubmitThirdParty",
  },
  { method: "POST", path: "/submitThirdParty", operationId: "post-submitThirdParty" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Adyen Payout API v49.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class PayoutServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PayoutServiceClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PayoutApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof PayoutApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Confirms a previously submitted payout. */
  confirmThirdParty(body: ModifyRequest, options?: RequestOptions): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/confirmThirdParty", body, options);
  }

  /** Cancels a previously submitted payout. */
  declineThirdParty(body: ModifyRequest, options?: RequestOptions): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/declineThirdParty", body, options);
  }

  /** Pays out directly to a card or bank account. */
  payout(body: PayoutRequest, options?: RequestOptions): Promise<PayoutResponse> {
    return this.request<PayoutResponse>("POST", "/payout", body, options);
  }

  /** Stores payment details under the PAYOUT recurring contract. */
  storeDetail(body: StoreDetailRequest, options?: RequestOptions): Promise<StoreDetailResponse> {
    return this.request<StoreDetailResponse>("POST", "/storeDetail", body, options);
  }

  /** Submits a payout and stores its details for subsequent payouts. */
  storeDetailAndSubmitThirdParty(
    body: StoreDetailAndSubmitRequest,
    options?: RequestOptions
  ): Promise<StoreDetailAndSubmitResponse> {
    return this.request<StoreDetailAndSubmitResponse>(
      "POST",
      "/storeDetailAndSubmitThirdParty",
      body,
      options
    );
  }

  /** Submits a payout using previously stored payment details. */
  submitThirdParty(body: SubmitRequest, options?: RequestOptions): Promise<SubmitResponse> {
    return this.request<SubmitResponse>("POST", "/submitThirdParty", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PayoutServiceClientConfig = {}): PayoutServiceClient {
  return new PayoutServiceClient(config);
}
