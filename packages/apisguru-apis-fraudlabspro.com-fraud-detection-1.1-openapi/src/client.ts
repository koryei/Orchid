/**
 * Zero-dependency TypeScript SDK for the FraudLabs Pro fraud detection API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ResponseFormat = "json" | "xml";

export type FeedbackAction = "APPROVE" | "REJECT" | "REJECT_BLACKLIST";

export interface ScreenOrderParams {
  ip: string;
  key: string;
  format?: ResponseFormat;
  last_name?: string;
  first_name?: string;
  bill_addr?: string;
  bill_city?: string;
  bill_state?: string;
  bill_country?: string;
  bill_zip_code?: string;
  ship_addr?: string;
  ship_city?: string;
  ship_state?: string;
  ship_country?: string;
  ship_zip_code?: string;
  email_domain?: string;
  user_phone?: string;
  email?: string;
  email_hash?: string;
  username_hash?: string;
  password_hash?: string;
  bin_no?: string;
  card_hash?: string;
  avs_result?: string;
  cvv_result?: string;
  user_order_id?: string;
  user_order_memo?: string;
  amount?: number;
  quantity?: number;
  currency?: string;
  department?: string;
  payment_mode?: string;
  flp_checksum?: string;
}

export interface FeedbackOrderParams {
  id: string;
  key: string;
  action: FeedbackAction;
  format?: ResponseFormat;
  notes?: string;
}

export interface FraudLabsStatus {
  fraudlabspro_error_code?: string;
  fraudlabspro_message?: string;
  [field: string]: string | number | undefined;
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
  { method: "POST", path: "/v1/order/screen", operationId: "post_v1_order_screen" },
  { method: "POST", path: "/v1/order/feedback", operationId: "post_v1_order_feedback" },
];

const DEFAULT_BASE_URL = "https://api.fraudlabspro.com";

type QueryValue = string | number | boolean | undefined;

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

export function buildUrl(baseUrl: string, path: string, query: Record<string, QueryValue>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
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

function requireValue(name: string, value: string): void {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
}

export class FraudLabsClient {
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

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>
  ): Promise<FraudLabsStatus> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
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
          return (parsed ?? {}) as FraudLabsStatus;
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

  /** Screen an order for payment fraud (POST /v1/order/screen). */
  async screenOrder(params: ScreenOrderParams): Promise<FraudLabsStatus> {
    requireValue("ip", params.ip);
    requireValue("key", params.key);
    const { ip, key, ...rest } = params;
    return this.request("POST", "/v1/order/screen", { ip, key, ...rest });
  }

  /** Feedback the status of an order transaction (POST /v1/order/feedback). */
  async feedbackOrder(params: FeedbackOrderParams): Promise<FraudLabsStatus> {
    requireValue("id", params.id);
    requireValue("key", params.key);
    requireValue("action", params.action);
    const { id, key, action, ...rest } = params;
    return this.request("POST", "/v1/order/feedback", { id, key, action, ...rest });
  }
}

export function createClient(options: ClientOptions = {}): FraudLabsClient {
  return new FraudLabsClient(options);
}
