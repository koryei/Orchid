/**
 * Zero-dependency TypeScript SDK for the Nexmo (Vonage) Conversion API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `true`/`false` (JSON) or `0`/`1` (curl) flag telling Nexmo the user replied. */
export type Delivered = boolean | 0 | 1;

export interface ConversionParams {
  /** The ID received in the response of the originating Verify, SMS or TTS request. */
  messageId: string;
  /** Set to true if the user replied to the message you sent, otherwise false. */
  delivered: Delivered;
  /** Call-to-action completion time in UTC, formatted `yyyy-MM-dd HH:mm:ss`. */
  timestamp: string;
}

export interface ClientOptions {
  apiKey?: string;
  apiSecret?: string;
  /** Pre-computed signature; used instead of `apiSecret` when provided. */
  signature?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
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
  { method: "POST", path: "/sms", operationId: "smsConversion" },
  { method: "POST", path: "/voice", operationId: "voiceConversion" },
];

const DEFAULT_BASE_URL = "https://api.nexmo.com/conversions";
const TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
const RETRYABLE = new Set([429, 502, 503, 504]);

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodeDelivered(delivered: Delivered): string {
  if (delivered === true) return "true";
  if (delivered === false) return "false";
  if (delivered === 0 || delivered === 1) return String(delivered);
  throw new Error("delivered must be true, false, 0 or 1");
}

function validateTimestamp(timestamp: string): string {
  if (!TIMESTAMP_PATTERN.test(timestamp)) {
    throw new Error("timestamp must match yyyy-MM-dd HH:mm:ss");
  }
  const [datePart, timePart] = timestamp.split(" ");
  const [year, month, day] = (datePart ?? "").split("-").map(Number);
  const [hour, minute, second] = (timePart ?? "").split(":").map(Number);
  const parsed = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1, hour, minute, second));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== (month ?? 1) - 1 ||
    parsed.getUTCDate() !== day ||
    parsed.getUTCHours() !== hour ||
    parsed.getUTCMinutes() !== minute ||
    parsed.getUTCSeconds() !== second
  ) {
    throw new Error("timestamp is not a valid calendar date/time");
  }
  return timestamp;
}

function validateMessageId(messageId: string): string {
  const trimmed = messageId.trim();
  if (trimmed.length === 0) {
    throw new Error("messageId must not be empty");
  }
  return trimmed;
}

export class ConversionClient {
  private readonly options: ClientOptions;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.options = options;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private buildQuery(params: ConversionParams): Record<string, string> {
    const query: Record<string, string> = {
      "message-id": validateMessageId(params.messageId),
      delivered: encodeDelivered(params.delivered),
      timestamp: validateTimestamp(params.timestamp),
    };
    const { apiKey, apiSecret, signature } = this.options;
    if (apiKey) query.api_key = apiKey;
    if (signature) query.sig = signature;
    else if (apiSecret) query.api_secret = apiSecret;
    return query;
  }

  private async request<T>(path: string, params: ConversionParams): Promise<T> {
    const url = buildUrl(this.options.baseUrl ?? DEFAULT_BASE_URL, path);
    for (const [key, value] of Object.entries(this.buildQuery(params))) {
      url.searchParams.set(key, value);
    }
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url.toString(), {
          method: "POST",
          headers,
          signal: controller.signal,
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
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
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

  /** Tell Nexmo whether your SMS message was successful (POST /sms). */
  async smsConversion(params: ConversionParams): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("/sms", params);
  }

  /** Tell Nexmo whether your voice call or text-to-speech was successful (POST /voice). */
  async voiceConversion(params: ConversionParams): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("/voice", params);
  }
}

export function createClient(options: ClientOptions = {}): ConversionClient {
  return new ConversionClient(options);
}
