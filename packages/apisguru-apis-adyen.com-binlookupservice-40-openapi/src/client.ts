import type {
  CostEstimateRequest,
  CostEstimateResponse,
  ServiceError,
  ThreeDSAvailabilityRequest,
  ThreeDSAvailabilityResponse,
} from "./types.js";

export type {
  Amount,
  CardBin,
  CostEstimateAssumptions,
  CostEstimateRequest,
  CostEstimateResponse,
  DSPublicKeyDetail,
  MerchantDetails,
  Recurring,
  RecurringContract,
  ServiceError,
  ShopperInteraction,
  ThreeDS2CardRangeDetail,
  ThreeDSAvailabilityRequest,
  ThreeDSAvailabilityResponse,
  TokenService,
} from "./types.js";

/** One operation of the BinLookup API, as declared in the OpenAPI document. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every (METHOD, path) pair published by the BinLookup v40 OpenAPI document. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/get3dsAvailability", operationId: "post-get3dsAvailability" },
  { method: "POST", path: "/getCostEstimate", operationId: "post-getCostEstimate" },
] as const;

/** Configuration accepted by {@link BinLookupClient}. */
export interface BinLookupClientConfig {
  /** Base URL of the API, defaults to the Adyen test BinLookup v40 endpoint. */
  baseUrl?: string;
  /** API key sent as the X-API-Key header. */
  apiKey?: string;
  /** Credentials sent as a Basic Authorization header. */
  username?: string;
  password?: string;
  /** Extra headers applied to every request. */
  headers?: Record<string, string>;
  /** Request timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
  /** Number of retries for retryable failures (429, 5xx, network), defaults to 2. */
  maxRetries?: number;
  /** Base backoff delay in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Custom fetch implementation, defaults to the global fetch. */
  fetch?: typeof fetch;
}

/** Error thrown for non successful HTTP responses. */
export class BinLookupApiError extends Error {
  readonly status: number;
  readonly body: ServiceError | string | undefined;

  constructor(message: string, status: number, body: ServiceError | string | undefined) {
    super(message);
    this.name = "BinLookupApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API base URL taken from the OpenAPI servers entry. */
export const DEFAULT_BASE_URL = "https://pal-test.adyen.com/pal/servlet/BinLookup/v40";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Header value must not contain CR or LF characters");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL origin does not match the configured base URL");
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Zero-dependency TypeScript client for the Adyen BinLookup v40 API.
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
export class BinLookupClient {
  private readonly baseUrl: string;
  private readonly headers: Headers;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: BinLookupClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = new Headers();
    this.headers.set("Accept", "application/json");
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      this.headers.set(key, assertSafeHeaderValue(value));
    }
    if (config.apiKey) {
      this.headers.set("X-API-Key", assertSafeHeaderValue(config.apiKey));
    } else if (config.username !== undefined) {
      const credentials = `${config.username}:${config.password ?? ""}`;
      this.headers.set("Authorization", `Basic ${btoa(credentials)}`);
    }
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
  }

  /** Low level JSON request helper used by every typed method. */
  async request<TResponse>(method: string, path: string, body?: unknown): Promise<TResponse> {
    const url = resolveUrl(this.baseUrl, path);
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers(this.headers);
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as TResponse;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        throw new BinLookupApiError(
          `BinLookup request failed with status ${response.status}`,
          response.status,
          typeof parsed === "string" ? parsed : (parsed as ServiceError | undefined)
        );
      } catch (error) {
        clearTimeout(timer);
        lastError = error;
        if (error instanceof BinLookupApiError && !RETRYABLE_STATUS.has(error.status)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
    throw lastError;
  }

  /**
   * Check if 3D Secure is available.
   * `POST /get3dsAvailability` (operationId `post-get3dsAvailability`).
   */
  get3dsAvailability(body: ThreeDSAvailabilityRequest): Promise<ThreeDSAvailabilityResponse> {
    return this.request<ThreeDSAvailabilityResponse>("POST", "/get3dsAvailability", body);
  }

  /**
   * Get a fees cost estimate.
   * `POST /getCostEstimate` (operationId `post-getCostEstimate`).
   */
  getCostEstimate(body: CostEstimateRequest): Promise<CostEstimateResponse> {
    return this.request<CostEstimateResponse>("POST", "/getCostEstimate", body);
  }
}
