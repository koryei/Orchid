/**
 * Zero-dependency TypeScript SDK for the Adyen Payout API (v64).
 *
 * Transport is built exclusively on Web Standards: fetch, URL, Headers and
 * AbortController, so the SDK runs unchanged on Node 18+, Bun, Deno, workers
 * and browsers.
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

/** Per-call overrides accepted by every SDK method. */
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

/** Error thrown for every non-2xx response that is not retried away. */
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

/** Default test-environment base URL from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payout/v64";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const MAX_BACKOFF_MS = 2000;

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
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return Math.min(baseDelayMs * (attempt + 1), MAX_BACKOFF_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Recurring contract values accepted by the payout endpoints. */
export type RecurringContract = "ONECLICK" | "RECURRING" | "PAYOUT";

/** Token service values accepted by `recurring` containers. */
export type TokenService =
  | "VISATOKENSERVICE"
  | "MCTOKENSERVICE"
  | "AMEXTOKENSERVICE"
  | "TOKEN_SHARING";

/** Entity type of the payout subject. */
export type EntityType = "NaturalPerson" | "Company";

/** Sales channel of the payout. */
export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

/** Result codes returned by {@link PayoutResponse}. */
export type PayoutResultCode =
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

export interface Amount extends JsonObject {
  currency: string;
  value: number;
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
  holderName?: string;
  expiryMonth?: string;
  expiryYear?: string;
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
  resultCode?: PayoutResultCode;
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
  telephoneNumber?: string;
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
  telephoneNumber?: string;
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
 * Client for the Adyen Payout API v64.
 *
 * All transport concerns (URL resolution, header hygiene, timeouts, abort
 * signals and retry with backoff) live here so every endpoint method stays a
 * single typed delegation.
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
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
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

  /** Stores payout details under the `PAYOUT` contract (`POST /storeDetail`). */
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
