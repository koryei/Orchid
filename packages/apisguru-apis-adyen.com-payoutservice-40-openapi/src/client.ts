/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (v40).
 *
 * Only Web Standards are used for transport: fetch, URL, Headers, AbortController.
 */

/** Free-form JSON object used for open Adyen payload sections. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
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
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error raised for every non-2xx response. */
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

/** Default Payout API test base URL taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v40";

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function delayFor(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Values accepted by `Recurring.contract`. */
export type RecurringContract = "ONECLICK" | "RECURRING" | "PAYOUT";

/** Values accepted by `Recurring.tokenService`. */
export type TokenService = "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";

/** Values accepted by `PayoutRequest.shopperInteraction`. */
export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

/** Values accepted by `PayoutResponse.resultCode`. */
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

/** Values accepted by `entityType` on store and submit requests. */
export type EntityType = "NaturalPerson" | "Company";

export interface Amount extends JsonObject {
  value: number;
  currency: string;
}

export interface Address extends JsonObject {
  street: string;
  houseNumberOrName: string;
  city: string;
  postalCode: string;
  country: string;
  stateOrProvince?: string;
}

export interface Name extends JsonObject {
  firstName: string;
  lastName: string;
}

export interface Card extends JsonObject {
  number?: string;
  expiryMonth?: string;
  expiryYear?: string;
  holderName?: string;
  cvc?: string;
  issueNumber?: string;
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
  contract?: RecurringContract;
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: TokenService;
}

export interface FundSource extends JsonObject {
  additionalData?: Record<string, string>;
  billingAddress?: Address;
  card?: Card;
  shopperEmail?: string;
  shopperName?: Name;
  telephoneNumber?: string;
}

export interface FraudCheckResult extends JsonObject {
  checkId: number;
  name: string;
  accountScore: number;
}

export interface FraudCheckResultWrapper extends JsonObject {
  FraudCheckResult?: FraudCheckResult;
}

export interface FraudResult extends JsonObject {
  accountScore: number;
  results?: FraudCheckResultWrapper[];
}

export interface ServiceError extends JsonObject {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export interface PayoutRequest extends JsonObject {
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
  shopperInteraction?: ShopperInteraction;
  shopperName?: Name;
  shopperReference?: string;
  telephoneNumber?: string;
}

export interface PayoutResponse extends JsonObject {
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

export interface ModifyRequest extends JsonObject {
  merchantAccount: string;
  originalReference: string;
  additionalData?: Record<string, string>;
}

export interface ModifyResponse extends JsonObject {
  pspReference: string;
  response: string;
  additionalData?: Record<string, string>;
}

export interface StoreDetailRequest extends JsonObject {
  merchantAccount: string;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  dateOfBirth: string;
  nationality: string;
  entityType: EntityType;
  additionalData?: Record<string, string>;
  bank?: BankAccount;
  billingAddress?: Address;
  card?: Card;
  fraudOffset?: number;
  selectedBrand?: string;
  shopperName?: Name;
  socialSecurityNumber?: string;
}

export interface StoreDetailResponse extends JsonObject {
  pspReference: string;
  recurringDetailReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
}

export interface StoreDetailAndSubmitRequest extends JsonObject {
  merchantAccount: string;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  dateOfBirth: string;
  nationality: string;
  entityType: EntityType;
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

export interface StoreDetailAndSubmitResponse extends JsonObject {
  pspReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
  refusalReason?: string;
}

export interface SubmitRequest extends JsonObject {
  merchantAccount: string;
  reference: string;
  amount: Amount;
  shopperEmail: string;
  shopperReference: string;
  recurring: Recurring;
  selectedRecurringDetailReference: string;
  additionalData?: Record<string, string>;
  dateOfBirth?: string;
  entityType?: EntityType;
  fraudOffset?: number;
  nationality?: string;
  shopperName?: Name;
  shopperStatement?: string;
  socialSecurityNumber?: string;
}

export interface SubmitResponse extends JsonObject {
  pspReference: string;
  resultCode: string;
  additionalData?: Record<string, string>;
  refusalReason?: string;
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
 * Client for the Adyen Payout API v40.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in
 * {@link PayoutServiceClient.request} so each endpoint method stays a one-liner.
 */
export class PayoutServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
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
    this.baseDelayMs = config.baseDelayMs ?? 50;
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
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(delayFor(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new PayoutApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof PayoutApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(delayFor(attempt, this.baseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new PayoutApiError(`Retries exhausted for ${method} ${path}`, 0, undefined);
  }

  /** Confirms a previously submitted payout (`POST /confirmThirdParty`). */
  confirmThirdParty(body: ModifyRequest, options?: RequestOptions): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/confirmThirdParty", body, options);
  }

  /** Cancels a previously submitted payout (`POST /declineThirdParty`). */
  declineThirdParty(body: ModifyRequest, options?: RequestOptions): Promise<ModifyResponse> {
    return this.request<ModifyResponse>("POST", "/declineThirdParty", body, options);
  }

  /** Makes an instant card payout (`POST /payout`). */
  payout(body: PayoutRequest, options?: RequestOptions): Promise<PayoutResponse> {
    return this.request<PayoutResponse>("POST", "/payout", body, options);
  }

  /** Stores payout details (`POST /storeDetail`). */
  storeDetail(body: StoreDetailRequest, options?: RequestOptions): Promise<StoreDetailResponse> {
    return this.request<StoreDetailResponse>("POST", "/storeDetail", body, options);
  }

  /** Stores details and submits a payout (`POST /storeDetailAndSubmitThirdParty`). */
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

  /** Submits a payout using stored details (`POST /submitThirdParty`). */
  submitThirdParty(body: SubmitRequest, options?: RequestOptions): Promise<SubmitResponse> {
    return this.request<SubmitResponse>("POST", "/submitThirdParty", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PayoutServiceClientConfig = {}): PayoutServiceClient {
  return new PayoutServiceClient(config);
}
