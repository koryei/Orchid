/**
 * Zero-dependency TypeScript SDK for the Adyen Payment API v30.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** An amount in minor units with its ISO 4217 currency code. */
export interface Amount {
  currency: string;
  value: number;
}

/** Result of a payment modification (capture, refund, cancel, ...). */
export interface ModificationResult {
  additionalData?: Record<string, string>;
  pspReference: string;
  response:
    | "[capture-received]"
    | "[cancel-received]"
    | "[refund-received]"
    | "[cancelOrRefund-received]"
    | "[adjustAuthorisation-received]"
    | "[donation-received]"
    | "[technical-cancel-received]"
    | "[voidPendingRefund-received]";
}

/** Error payload returned by the Payment API. */
export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** Card data container. */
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

/** Bank account data container. */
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

/** Postal address. */
export interface Address {
  city?: string;
  country?: string;
  houseNumberOrName?: string;
  postalCode?: string;
  stateOrProvince?: string;
  street?: string;
}

/** Shopper browser details, required for 3D Secure web flows. */
export interface BrowserInfo {
  acceptHeader: string;
  userAgent: string;
}

/** Recurring payment settings. */
export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

/** Data produced by an MPI during 3D Secure authentication. */
export interface ThreeDSecureData {
  authenticationResponse?: "Y" | "N" | "U" | "A";
  cavv?: string;
  cavvAlgorithm?: string;
  directoryResponse?: "A" | "C" | "D" | "I" | "N" | "R" | "U" | "Y";
  eci?: string;
  xid?: string;
}

/** Installment settings. */
export interface Installments {
  value: number;
}

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "POST", path: "/adjustAuthorisation", operationId: "post-adjustAuthorisation" },
  { method: "POST", path: "/authorise", operationId: "post-authorise" },
  { method: "POST", path: "/authorise3d", operationId: "post-authorise3d" },
  { method: "POST", path: "/cancel", operationId: "post-cancel" },
  { method: "POST", path: "/cancelOrRefund", operationId: "post-cancelOrRefund" },
  { method: "POST", path: "/capture", operationId: "post-capture" },
  { method: "POST", path: "/refund", operationId: "post-refund" },
  { method: "POST", path: "/technicalCancel", operationId: "post-technicalCancel" },
  { method: "POST", path: "/voidPendingRefund", operationId: "post-voidPendingRefund" },
];

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/Payment/v30";

/** Fields shared by every payment modification request. */
export interface ModificationBase {
  additionalData?: Record<string, string>;
  merchantAccount: string;
  modificationAmount?: Amount;
  originalMerchantReference?: string;
  originalReference?: string;
  reference?: string;
  tenderReference?: string;
  uniqueTerminalId?: string;
}

/** Request body for POST /adjustAuthorisation. */
export interface AdjustAuthorisationRequest extends ModificationBase {
  merchantAccount: string;
  modificationAmount: Amount;
  originalReference: string;
}

/** Request body for POST /cancel. */
export interface CancelRequest extends ModificationBase {
  merchantAccount: string;
  originalReference: string;
}

/** Request body for POST /cancelOrRefund. */
export interface CancelOrRefundRequest extends ModificationBase {
  merchantAccount: string;
  originalReference: string;
}

/** Request body for POST /capture. */
export interface CaptureRequest extends ModificationBase {
  merchantAccount: string;
  modificationAmount: Amount;
  originalReference: string;
}

/** Request body for POST /refund. */
export interface RefundRequest extends ModificationBase {
  merchantAccount: string;
  modificationAmount: Amount;
  originalReference: string;
}

/** Request body for POST /technicalCancel. */
export interface TechnicalCancelRequest extends ModificationBase {
  merchantAccount: string;
  originalMerchantReference: string;
}

/** Request body for POST /voidPendingRefund. */
export interface VoidPendingRefundRequest extends ModificationBase {
  merchantAccount: string;
}

/** Request body for POST /authorise. */
export interface PaymentRequest {
  additionalAmount?: Amount;
  additionalData?: Record<string, string>;
  amount: Amount;
  bankAccount?: BankAccount;
  billingAddress?: Address;
  browserInfo?: BrowserInfo;
  captureDelayHours?: number;
  card?: Card;
  dateOfBirth?: string;
  deliveryAddress?: Address;
  deliveryDate?: string;
  deviceFingerprint?: string;
  entityType?: "NaturalPerson" | "CompanyName";
  fraudOffset?: number;
  installments?: Installments;
  mcc?: string;
  merchantAccount: string;
  merchantOrderReference?: string;
  metadata?: Record<string, string>;
  mpiData?: ThreeDSecureData;
  nationality?: string;
  orderReference?: string;
  recurring?: Recurring;
  recurringProcessingModel?: "CardOnFile" | "Subscription" | "UnscheduledCardOnFile";
  reference: string;
  selectedBrand?: string;
  selectedRecurringDetailReference?: string;
  sessionId?: string;
  shopperEmail?: string;
  shopperIP?: string;
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperLocale?: string;
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
  store?: string;
  telephoneNumber?: string;
  totalsGroup?: string;
}

/** Request body for POST /authorise3d. */
export interface PaymentRequest3d {
  additionalAmount?: Amount;
  additionalData?: Record<string, string>;
  amount?: Amount;
  billingAddress?: Address;
  browserInfo?: BrowserInfo;
  captureDelayHours?: number;
  dateOfBirth?: string;
  deliveryAddress?: Address;
  deliveryDate?: string;
  deviceFingerprint?: string;
  fraudOffset?: number;
  installments?: Installments;
  mcc?: string;
  md: string;
  merchantAccount: string;
  merchantOrderReference?: string;
  metadata?: Record<string, string>;
  orderReference?: string;
  paResponse: string;
  recurring?: Recurring;
  recurringProcessingModel?: "CardOnFile" | "Subscription" | "UnscheduledCardOnFile";
  reference?: string;
  selectedBrand?: string;
  selectedRecurringDetailReference?: string;
  sessionId?: string;
  shopperEmail?: string;
  shopperIP?: string;
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperLocale?: string;
  shopperReference?: string;
  shopperStatement?: string;
  socialSecurityNumber?: string;
  store?: string;
  telephoneNumber?: string;
  totalsGroup?: string;
}

/** Result code values documented for a payment response. */
export type PaymentResultCode =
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

/** Fraud check outcome reported for a payment. */
export interface FraudResult {
  accountScore: number;
  results?: Array<{ FraudCheckResult?: { accountScore: number; checkId: number; name: string } }>;
}

/** Response body for POST /authorise and POST /authorise3d. */
export interface PaymentResult {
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
  resultCode?: PaymentResultCode;
}

/** Configuration for {@link PaymentClient}. */
export interface PaymentClientConfig {
  baseUrl?: string;
  apiKey?: string;
  username?: string;
  password?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Error thrown for non-successful HTTP responses. */
export class PaymentError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PaymentError";
    this.status = status;
    this.body = body;
  }
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new PaymentError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

/**
 * Client for the Adyen Payment API v30.
 * All transport uses Web Standards only, so it runs on any modern runtime.
 */
export class PaymentClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: PaymentClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiKey = config.apiKey;
    this.username = config.username;
    this.password = config.password;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Change the authorised amount of a payment. */
  async adjustAuthorisation(request: AdjustAuthorisationRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/adjustAuthorisation", request);
  }

  /** Create a payment authorisation. */
  async authorise(request: PaymentRequest): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise", request);
  }

  /** Complete a 3D Secure authorisation. */
  async authorise3d(request: PaymentRequest3d): Promise<PaymentResult> {
    return this.request<PaymentResult>("POST", "/authorise3d", request);
  }

  /** Cancel the authorisation hold on a payment. */
  async cancel(request: CancelRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/cancel", request);
  }

  /** Cancel a payment if not captured, otherwise refund it. */
  async cancelOrRefund(request: CancelOrRefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/cancelOrRefund", request);
  }

  /** Capture the authorisation hold on a payment. */
  async capture(request: CaptureRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/capture", request);
  }

  /** Refund a captured payment. */
  async refund(request: RefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/refund", request);
  }

  /** Cancel a payment using the original merchant reference. */
  async technicalCancel(request: TechnicalCancelRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/technicalCancel", request);
  }

  /** Cancel an unreferenced refund request before it completes. */
  async voidPendingRefund(request: VoidPendingRefundRequest): Promise<ModificationResult> {
    return this.request<ModificationResult>("POST", "/voidPendingRefund", request);
  }

  private buildUrl(path: string): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new PaymentError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new PaymentError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    return url;
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeader(name, value));
    }
    if (this.apiKey) {
      headers.set("X-API-Key", sanitizeHeader("X-API-Key", this.apiKey));
    } else if (this.username !== undefined && this.password !== undefined) {
      const basic = btoa(`${this.username}:${this.password}`);
      headers.set("Authorization", sanitizeHeader("Authorization", `Basic ${basic}`));
    }
    return headers;
  }

  private async request<T>(method: string, path: string, body: unknown): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    let lastError: unknown = new PaymentError("Request failed", 0, undefined);

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = this.buildHeaders();
      headers.set("Content-Type", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new PaymentError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const backoff = this.baseDelayMs * (attempt + 1);
          await delay(parseRetryAfter(response.headers.get("Retry-After"), backoff));
          continue;
        }
        throw new PaymentError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        clearTimeout(timer);
        if (error instanceof PaymentError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }
}
