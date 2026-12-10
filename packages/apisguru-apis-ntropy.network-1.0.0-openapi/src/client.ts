/**
 * Zero-dependency TypeScript SDK for the Ntropy Transaction API v1.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface BusinessBatchResult {
  labels?: string[];
  logo?: string;
  merchant?: string;
  transaction_id?: string;
  website?: string;
}

export interface ContactInfo {
  email?: string;
  phone?: string;
}

export interface LocationInfo {
  address?: string;
  city?: string;
  country?: string;
  lat?: number;
  lon?: number;
  postal_code?: string;
}

export interface RatingInfo {
  reviews?: number;
  value?: number;
}

export interface ConsumerBatchResult {
  contact?: ContactInfo;
  labels?: string[];
  location?: LocationInfo;
  logo?: string;
  merchant?: string;
  person?: string;
  rating?: RatingInfo;
  transaction_id?: string;
  website?: string;
}

export interface BusinessBatch {
  id?: string;
  progress?: number;
  results?: BusinessBatchResult[];
  status?: string;
  updated_at?: string;
}

export interface ConsumerBatch {
  id?: string;
  progress?: number;
  results?: ConsumerBatchResult[];
  status?: string;
  updated_at?: string;
}

export interface BatchParams {
  id: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/classifier/business/batch/{id}",
    operationId: "getABatchOfBusinessTransactionClassificationResults",
  },
  {
    method: "GET",
    path: "/classifier/consumer/batch/{id}",
    operationId: "getABatchOfConsumerTransactionClassificationResults",
  },
];

const DEFAULT_BASE_URL = "https://api.ntropy.network";

function toBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, params: Record<string, string | undefined>): string {
  const base = toBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const template = path.startsWith("/") ? path : `/${path}`;
  const filled = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
  if (/\{[^}]+\}/.test(filled)) {
    throw new Error("Unresolved path parameter");
  }
  const url = new URL(`${base.origin}${basePath}${filled}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function cleanHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NtropyClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, params: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, params);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, cleanHeader(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await sleep(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Get a batch of business transaction classification results (GET /classifier/business/batch/{id}). */
  async getBusinessBatch(params: BatchParams): Promise<BusinessBatch> {
    if (!params.id) {
      throw new Error("id is required");
    }
    return this.request<BusinessBatch>("GET", "/classifier/business/batch/{id}", { id: params.id });
  }

  /** Get a batch of consumer transaction classification results (GET /classifier/consumer/batch/{id}). */
  async getConsumerBatch(params: BatchParams): Promise<ConsumerBatch> {
    if (!params.id) {
      throw new Error("id is required");
    }
    return this.request<ConsumerBatch>("GET", "/classifier/consumer/batch/{id}", { id: params.id });
  }
}

export function createClient(options: ClientOptions = {}): NtropyClient {
  return new NtropyClient(options);
}
