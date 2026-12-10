/**
 * Zero-dependency TypeScript SDK for the Adyen BinLookup API v52.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Monetary amount in minor units together with its ISO currency code. */
export interface Amount {
  currency?: string;
  value?: number;
}

/** Issuer details for a card BIN. */
export interface BinDetail {
  issuerCountry?: string;
}

/** Card BIN details returned by cost estimation. */
export interface CardBin {
  bin?: string;
  commercial?: boolean;
  fundingSource?: string;
  fundsAvailability?: string;
  issuingBank?: string;
  issuingCountry?: string;
  issuingCurrency?: string;
  paymentMethod?: string;
  payoutEligible?: string;
  summary?: string;
}

/** Assumptions made for the expected characteristics of the transaction. */
export interface CostEstimateAssumptions {
  assume3DSecureAuthenticated?: boolean;
  assumeLevel3Data?: boolean;
  installments?: number;
}

/** Additional data for merchants who do not use Adyen as the authorisation gateway. */
export interface MerchantDetails {
  countryCode?: string;
  enrolledIn3DSecure?: boolean;
  mcc?: string;
}

/** Recurring settings for the payment. */
export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

/** Request body for POST /getCostEstimate. */
export interface CostEstimateRequest {
  amount: Amount;
  assumptions?: CostEstimateAssumptions;
  cardNumber?: string;
  encryptedCardNumber?: string;
  merchantAccount: string;
  merchantDetails?: MerchantDetails;
  recurring?: Recurring;
  selectedRecurringDetailReference?: string;
  shopperInteraction?: "Ecommerce" | "ContAuth" | "Moto" | "POS";
  shopperReference?: string;
}

/** Response body for POST /getCostEstimate. */
export interface CostEstimateResponse {
  cardBin?: CardBin;
  costEstimateAmount?: Amount;
  costEstimateReference?: string;
  resultCode?: string;
  surchargeType?: string;
}

/** Directory Server public key details for 3D Secure 2. */
export interface DSPublicKeyDetail {
  brand?: string;
  directoryServerId?: string;
  fromSDKVersion?: string;
  publicKey?: string;
  rootCertificates?: string;
}

/** Brand and card range pair for 3D Secure 2. */
export interface ThreeDS2CardRangeDetail {
  acsInfoInd?: string[];
  brandCode?: string;
  endRange?: string;
  startRange?: string;
  threeDS2Version?: string;
  threeDSMethodURL?: string;
}

/** Request body for POST /get3dsAvailability. */
export interface ThreeDSAvailabilityRequest {
  additionalData?: Record<string, string>;
  brands?: string[];
  cardNumber?: string;
  merchantAccount: string;
  recurringDetailReference?: string;
  shopperReference?: string;
}

/** Response body for POST /get3dsAvailability. */
export interface ThreeDSAvailabilityResponse {
  binDetails?: BinDetail;
  dsPublicKeys?: DSPublicKeyDetail[];
  threeDS1Supported?: boolean;
  threeDS2CardRangeDetails?: ThreeDS2CardRangeDetail[];
  threeDS2supported?: boolean;
}

/** Error payload returned by the BinLookup API. */
export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = [
  { method: "POST", path: "/get3dsAvailability", operationId: "post-get3dsAvailability" },
  { method: "POST", path: "/getCostEstimate", operationId: "post-getCostEstimate" },
];

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/BinLookup/v52";

/** Configuration for {@link BinLookupClient}. */
export interface BinLookupClientConfig {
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
export class BinLookupError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BinLookupError";
    this.status = status;
    this.body = body;
  }
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new BinLookupError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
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
 * Client for the Adyen BinLookup API.
 * All transport uses Web Standards only, so it runs on any modern runtime.
 */
export class BinLookupClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: BinLookupClientConfig = {}) {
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

  /** Verifies whether 3D Secure is available for the specified BIN or card brand. */
  async get3dsAvailability(request: ThreeDSAvailabilityRequest): Promise<ThreeDSAvailabilityResponse> {
    return this.request<ThreeDSAvailabilityResponse>("POST", "/get3dsAvailability", request);
  }

  /** Pre-calculates interchange and scheme fee costs for a prospective payment. */
  async getCostEstimate(request: CostEstimateRequest): Promise<CostEstimateResponse> {
    return this.request<CostEstimateResponse>("POST", "/getCostEstimate", request);
  }

  private buildUrl(path: string): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new BinLookupError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new BinLookupError("URL origin mismatch (SSRF blocked)", 0, undefined);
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
    let lastError: unknown = new BinLookupError("Request failed", 0, undefined);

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
              throw new BinLookupError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new BinLookupError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        clearTimeout(timer);
        if (error instanceof BinLookupError && error.status >= 400 && error.status < 500 && error.status !== 429) {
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
