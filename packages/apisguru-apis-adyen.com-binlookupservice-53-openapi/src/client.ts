/**
 * Zero-dependency TypeScript SDK for the Adyen BinLookup API (v53).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface Amount {
  currency: string;
  value: number;
}

export interface BinDetail {
  issuerCountry?: string;
}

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

export type ShopperInteraction = "Ecommerce" | "ContAuth" | "Moto" | "POS";

export type RecurringContract = "ONECLICK" | "RECURRING" | "PAYOUT";

export type TokenService = "VISATOKENSERVICE" | "MCTOKENSERVICE" | "AMEXTOKENSERVICE" | "TOKEN_SHARING";

export interface Recurring {
  contract?: RecurringContract;
  recurringDetailName?: string;
  recurringExpiry?: string;
  recurringFrequency?: string;
  tokenService?: TokenService;
}

export interface CostEstimateRequest {
  amount: Amount;
  merchantAccount: string;
  assumptions?: CostEstimateAssumptions;
  cardNumber?: string;
  encryptedCardNumber?: string;
  merchantDetails?: MerchantDetails;
  recurring?: Recurring;
  selectedRecurringDetailReference?: string;
  shopperInteraction?: ShopperInteraction;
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
  merchantAccount: string;
  additionalData?: Record<string, string>;
  brands?: string[];
  cardNumber?: string;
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

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/get3dsAvailability", operationId: "post-get3dsAvailability" },
  { method: "POST", path: "/getCostEstimate", operationId: "post-getCostEstimate" },
] as const;

export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/BinLookup/v53";

export interface SDKConfig {
  apiKey?: string;
  username?: string;
  password?: string;
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function assertSafeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function buildUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

function encodeBasic(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

export class BinLookupClient {
  private readonly config: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.config = config;
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.config.getAuthHeader) {
      return this.config.getAuthHeader();
    }
    if (this.config.apiKey) {
      return undefined;
    }
    if (this.config.username !== undefined && this.config.password !== undefined) {
      return encodeBasic(this.config.username, this.config.password);
    }
    return undefined;
  }

  private async request<T>(method: string, path: string, body: unknown, signal?: AbortSignal): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = this.config.timeoutMs ?? 15_000;
    const url = buildUrl(this.config.baseUrl ?? DEFAULT_BASE_URL, path);
    const auth = await this.authHeader();

    let lastError: unknown = new ApiError("Request failed", 0, undefined);
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Content-Type", "application/json");
      headers.set("Accept", "application/json");
      if (this.config.headers) {
        for (const [key, value] of Object.entries(this.config.headers)) {
          headers.set(key, assertSafeHeader(value));
        }
      }
      if (this.config.apiKey) {
        headers.set("X-API-Key", assertSafeHeader(this.config.apiKey));
      }
      if (auth) {
        headers.set("Authorization", assertSafeHeader(auth));
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const composed = signal ? AbortSignal.any([controller.signal, signal]) : controller.signal;
      try {
        const response = await fetchFn(url.toString(), {
          method,
          headers,
          body: JSON.stringify(body),
          signal: composed,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status > 0 && error.status < 500 && error.status !== 429) {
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

  /** POST /get3dsAvailability */
  async get3dsAvailability(
    request: ThreeDSAvailabilityRequest,
    signal?: AbortSignal
  ): Promise<ThreeDSAvailabilityResponse> {
    return this.request<ThreeDSAvailabilityResponse>("POST", "/get3dsAvailability", request, signal);
  }

  /** POST /getCostEstimate */
  async getCostEstimate(request: CostEstimateRequest, signal?: AbortSignal): Promise<CostEstimateResponse> {
    return this.request<CostEstimateResponse>("POST", "/getCostEstimate", request, signal);
  }
}

export function createBinLookupClient(config: SDKConfig = {}): BinLookupClient {
  return new BinLookupClient(config);
}
