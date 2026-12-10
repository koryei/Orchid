/**
 * Zero-dependency TypeScript SDK for the Vonage (Nexmo) Numbers API v1.0.20.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Country {
  /** Two character country code in ISO 3166-1 alpha-2 format. */
  country: string;
}

export interface OwnedNumber {
  country?: string;
  features?: string[];
  messagesCallbackType?: string;
  messagesCallbackValue?: string;
  moHttpUrl?: string;
  msisdn?: string;
  type?: string;
  voiceCallbackType?: string;
  voiceCallbackValue?: string;
}

export interface InboundNumbers {
  count?: number;
  numbers?: OwnedNumber[];
}

export interface AvailableNumber {
  cost?: string;
  country?: string;
  features?: string[];
  msisdn?: string;
  type?: string;
}

export interface AvailableNumbers {
  count?: number;
  numbers?: AvailableNumber[];
}

export interface ResponseStatus {
  "error-code"?: string;
  "error-code-label"?: string;
}

export interface NumberDetails {
  country: string;
  msisdn: string;
  target_api_key?: string;
}

export interface NumberDetailsUpdate {
  app_id?: string;
  country: string;
  msisdn: string;
  messagesCallbackType?: "app";
  messagesCallbackValue?: string;
  moHttpUrl?: string;
  moSmppSysType?: string;
  voiceCallbackType?: "sip" | "tel" | "app";
  voiceCallbackValue?: string;
  voiceStatusCallback?: string;
}

export type NumberType = "landline" | "mobile-lvn" | "landline-toll-free";

export type NumberFeatures =
  | "SMS"
  | "VOICE"
  | "SMS,VOICE"
  | "MMS"
  | "SMS,MMS"
  | "VOICE,MMS"
  | "SMS,MMS,VOICE";

export type SearchPattern = 0 | 1 | 2;

export interface ListOwnedNumbersParams {
  application_id?: string;
  has_application?: boolean;
  country?: string;
  pattern?: string;
  search_pattern?: SearchPattern;
  size?: number;
  index?: number;
}

export interface SearchAvailableNumbersParams {
  country: string;
  type?: NumberType;
  pattern?: string;
  search_pattern?: SearchPattern;
  features?: NumberFeatures;
  size?: number;
  index?: number;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  apiSecret?: string;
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
  { method: "GET", path: "/account/numbers", operationId: "getOwnedNumbers" },
  { method: "POST", path: "/number/buy", operationId: "buyANumber" },
  { method: "POST", path: "/number/cancel", operationId: "cancelANumber" },
  { method: "GET", path: "/number/search", operationId: "getAvailableNumbers" },
  { method: "POST", path: "/number/update", operationId: "updateANumber" },
];

const DEFAULT_BASE_URL = "https://rest.nexmo.com";

type QueryValue = string | number | boolean | undefined;

function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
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
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function encodeForm(body: Record<string, QueryValue>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(body)) {
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  return params.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class NumbersClient {
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey ?? "";
    this.apiSecret = options.apiSecret ?? "";
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private authQuery(): Record<string, QueryValue> {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error("apiKey and apiSecret are required");
    }
    return { api_key: this.apiKey, api_secret: this.apiSecret };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body?: Record<string, QueryValue>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, { ...this.authQuery(), ...query });
    const payload = body ? encodeForm(body) : undefined;
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) init.body = payload;
        const response = await this.fetchFn(url, init);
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
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** List the numbers you own (GET /account/numbers). */
  async listOwnedNumbers(params: ListOwnedNumbersParams = {}): Promise<InboundNumbers> {
    return this.request<InboundNumbers>("GET", "/account/numbers", {
      application_id: params.application_id,
      has_application: params.has_application,
      country: params.country,
      pattern: params.pattern,
      search_pattern: params.search_pattern,
      size: params.size,
      index: params.index,
    });
  }

  /** Buy a number (POST /number/buy). */
  async buyNumber(details: NumberDetails): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/number/buy", {}, {
      country: details.country,
      msisdn: details.msisdn,
      target_api_key: details.target_api_key,
    });
  }

  /** Cancel a number (POST /number/cancel). */
  async cancelNumber(details: NumberDetails): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/number/cancel", {}, {
      country: details.country,
      msisdn: details.msisdn,
      target_api_key: details.target_api_key,
    });
  }

  /** Search available numbers (GET /number/search). */
  async searchAvailableNumbers(params: SearchAvailableNumbersParams): Promise<AvailableNumbers> {
    return this.request<AvailableNumbers>("GET", "/number/search", {
      country: params.country,
      type: params.type,
      pattern: params.pattern,
      search_pattern: params.search_pattern,
      features: params.features,
      size: params.size,
      index: params.index,
    });
  }

  /** Update a number (POST /number/update). */
  async updateNumber(details: NumberDetailsUpdate): Promise<ResponseStatus> {
    return this.request<ResponseStatus>("POST", "/number/update", {}, {
      app_id: details.app_id,
      country: details.country,
      msisdn: details.msisdn,
      messagesCallbackType: details.messagesCallbackType,
      messagesCallbackValue: details.messagesCallbackValue,
      moHttpUrl: details.moHttpUrl,
      moSmppSysType: details.moSmppSysType,
      voiceCallbackType: details.voiceCallbackType,
      voiceCallbackValue: details.voiceCallbackValue,
      voiceStatusCallback: details.voiceStatusCallback,
    });
  }
}

export function createClient(options: ClientOptions = {}): NumbersClient {
  return new NumbersClient(options);
}
