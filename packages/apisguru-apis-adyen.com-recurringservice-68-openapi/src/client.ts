/**
 * Zero-dependency TypeScript SDK for the Adyen Recurring API (v68).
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

/** Configuration for {@link RecurringServiceClient}. */
export interface RecurringServiceClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RecurringApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RecurringApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default Adyen test endpoint for the Recurring service. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Recurring/v68";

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
// Schema types (components/schemas of the OpenAPI document)
// ---------------------------------------------------------------------------

export interface Address extends JsonObject {
  street: string;
  houseNumberOrName: string;
  city: string;
  country: string;
  postalCode: string;
  stateOrProvince?: string;
}

export interface Amount extends JsonObject {
  currency: string;
  value: number;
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

export interface Name extends JsonObject {
  firstName: string;
  lastName: string;
}

export interface Recurring extends JsonObject {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

export interface TokenDetails extends JsonObject {
  tokenData?: Record<string, string>;
  tokenDataType?: string;
}

export interface RecurringDetail extends JsonObject {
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
  networkTxReference?: string;
  paymentMethodVariant?: string;
  recurringDetailReference: string;
  shopperName?: Name;
  socialSecurityNumber?: string;
  tokenDetails?: TokenDetails;
  variant: string;
}

export interface PermitRestriction extends JsonObject {
  maxAmount?: Amount;
  singleTransactionLimit?: Amount;
  singleUse?: boolean;
}

export interface Permit extends JsonObject {
  partnerId?: string;
  profileReference?: string;
  restriction?: PermitRestriction;
  resultKey?: string;
  validTillDate?: string;
}

export interface PermitResult extends JsonObject {
  resultKey?: string;
  token?: string;
}

export interface ServiceError extends JsonObject {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

// ---------------------------------------------------------------------------
// Request / response bodies
// ---------------------------------------------------------------------------

export interface CreatePermitRequest extends JsonObject {
  merchantAccount: string;
  permits: Permit[];
  recurringDetailReference: string;
  shopperReference: string;
}

export interface CreatePermitResult extends JsonObject {
  permitResultList?: PermitResult[];
  pspReference?: string;
}

export interface DisableRequest extends JsonObject {
  merchantAccount: string;
  shopperReference: string;
  contract?: string;
  recurringDetailReference?: string;
}

export interface DisableResult extends JsonObject {
  response?: string;
}

export interface DisablePermitRequest extends JsonObject {
  merchantAccount: string;
  token: string;
}

export interface DisablePermitResult extends JsonObject {
  pspReference?: string;
  status?: string;
}

export interface RecurringDetailsRequest extends JsonObject {
  merchantAccount: string;
  shopperReference: string;
  recurring?: Recurring;
}

export interface RecurringDetailWrapper extends JsonObject {
  RecurringDetail?: RecurringDetail;
}

export interface RecurringDetailsResult extends JsonObject {
  creationDate?: string;
  details?: RecurringDetailWrapper[];
  lastKnownShopperEmail?: string;
  shopperReference?: string;
}

export interface NotifyShopperRequest extends JsonObject {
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

export interface NotifyShopperResult extends JsonObject {
  displayedReference?: string;
  message?: string;
  pspReference?: string;
  reference?: string;
  resultCode?: string;
  shopperNotificationReference?: string;
  storedPaymentMethodId?: string;
}

export interface ScheduleAccountUpdaterRequest extends JsonObject {
  additionalData?: Record<string, string>;
  card?: Card;
  merchantAccount: string;
  reference: string;
  selectedRecurringDetailReference?: string;
  shopperReference?: string;
}

export interface ScheduleAccountUpdaterResult extends JsonObject {
  pspReference: string;
  result: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/createPermit", operationId: "post-createPermit" },
  { method: "POST", path: "/disable", operationId: "post-disable" },
  { method: "POST", path: "/disablePermit", operationId: "post-disablePermit" },
  { method: "POST", path: "/listRecurringDetails", operationId: "post-listRecurringDetails" },
  { method: "POST", path: "/notifyShopper", operationId: "post-notifyShopper" },
  { method: "POST", path: "/scheduleAccountUpdater", operationId: "post-scheduleAccountUpdater" },
];

/**
 * Thin client for the Adyen Recurring API v68.
 *
 * All transport concerns (timeouts, abort signals, retry with backoff) live in
 * one place so each endpoint method stays a one-liner.
 */
export class RecurringServiceClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RecurringServiceClientConfig = {}) {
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
        throw new RecurringApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RecurringApiError) {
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

  /** Creates permits for a recurring contract, with optional restrictions. */
  createPermit(body: CreatePermitRequest, options?: RequestOptions): Promise<CreatePermitResult> {
    return this.request<CreatePermitResult>("POST", "/createPermit", body, options);
  }

  /** Disables stored payment details, either one detail or the whole contract. */
  disable(body: DisableRequest, options?: RequestOptions): Promise<DisableResult> {
    return this.request<DisableResult>("POST", "/disable", body, options);
  }

  /** Disables a permit that was previously linked to a recurring detail. */
  disablePermit(body: DisablePermitRequest, options?: RequestOptions): Promise<DisablePermitResult> {
    return this.request<DisablePermitResult>("POST", "/disablePermit", body, options);
  }

  /** Lists the stored payment details for a shopper. */
  listRecurringDetails(
    body: RecurringDetailsRequest,
    options?: RequestOptions
  ): Promise<RecurringDetailsResult> {
    return this.request<RecurringDetailsResult>("POST", "/listRecurringDetails", body, options);
  }

  /** Asks the issuer to notify the shopper about an upcoming recurring payment. */
  notifyShopper(body: NotifyShopperRequest, options?: RequestOptions): Promise<NotifyShopperResult> {
    return this.request<NotifyShopperResult>("POST", "/notifyShopper", body, options);
  }

  /** Schedules the card Account Updater for a stored or newly supplied card. */
  scheduleAccountUpdater(
    body: ScheduleAccountUpdaterRequest,
    options?: RequestOptions
  ): Promise<ScheduleAccountUpdaterResult> {
    return this.request<ScheduleAccountUpdaterResult>(
      "POST",
      "/scheduleAccountUpdater",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RecurringServiceClientConfig = {}): RecurringServiceClient {
  return new RecurringServiceClient(config);
}
