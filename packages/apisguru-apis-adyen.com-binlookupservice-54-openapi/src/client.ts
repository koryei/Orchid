/**
 * Zero-dependency TypeScript SDK for the Adyen BinLookup API (v54).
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

export interface BinDetail {
  issuerCountry?: string;
}

export interface CardBin {
  bin?: string;
  commercial?: boolean;
  fundingSource?: string;
  fundsAvailability?: string;
  issuerBin?: string;
  issuingBank?: string;
  issuingCountry?: string;
  issuingCurrency?: string;
  paymentMethod?: string;
  payoutEligible?: string;
  summary?: string;
}

export interface CostEstimateAssumptions {
  assume3DSecureAuthenticated?: boolean;
  assumeLevel3Data?: boolean;
  installments?: number;
}

export interface MerchantDetails {
  countryCode?: string;
  enrolledIn3DSecure?: boolean;
  mcc?: string;
}

export interface Recurring {
  contract?: "ONECLICK" | "RECURRING" | "PAYOUT";
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";
}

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

export interface CostEstimateResponse {
  cardBin?: CardBin;
  costEstimateAmount?: Amount;
  costEstimateReference?: string;
  resultCode?: string;
  surchargeType?: string;
}

export interface DSPublicKeyDetail {
  brand?: string;
  directoryServerId?: string;
  fromSDKVersion?: string;
  publicKey?: string;
  rootCertificates?: string;
}

export interface ServiceError {
  additionalData?: Record<string, string>;
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export interface ThreeDS2CardRangeDetail {
  acsInfoInd?: string[];
  brandCode?: string;
  endRange?: string;
  startRange?: string;
  threeDS2Versions?: string[];
  threeDSMethodURL?: string;
}

export interface ThreeDSAvailabilityRequest {
  additionalData?: Record<string, string>;
  brands?: string[];
  cardNumber?: string;
  merchantAccount: string;
  recurringDetailReference?: string;
  shopperReference?: string;
}

export interface ThreeDSAvailabilityResponse {
  binDetails?: BinDetail;
  dsPublicKeys?: DSPublicKeyDetail[];
  threeDS1Supported?: boolean;
  threeDS2CardRangeDetails?: ThreeDS2CardRangeDetail[];
  threeDS2supported?: boolean;
}

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/BinLookup/v54";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/get3dsAvailability", operationId: "post-get3dsAvailability" },
  { method: "POST", path: "/getCostEstimate", operationId: "post-getCostEstimate" },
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

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new BinLookupError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new BinLookupError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new BinLookupError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class BinLookupClient {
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
              throw new BinLookupError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new BinLookupError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof BinLookupError && error.status !== 0 && error.status < 500 && error.status !== 429) {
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

  /** Check if 3D Secure is available for a BIN or card brand. */
  get3dsAvailability(body: ThreeDSAvailabilityRequest): Promise<ThreeDSAvailabilityResponse> {
    return this.request<ThreeDSAvailabilityResponse>("POST", "/get3dsAvailability", body);
  }

  /** Get a fees cost estimate for a transaction. */
  getCostEstimate(body: CostEstimateRequest): Promise<CostEstimateResponse> {
    return this.request<CostEstimateResponse>("POST", "/getCostEstimate", body);
  }
}

export function createClient(config: SDKConfig = {}): BinLookupClient {
  return new BinLookupClient(config);
}
