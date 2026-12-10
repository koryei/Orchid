/**
 * Zero-dependency TypeScript SDK for the Vonage Redact API (v1.0.6).
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type RedactProduct =
  | "sms"
  | "voice"
  | "number-insight"
  | "verify"
  | "verify-sdk"
  | "messages";

export type RedactTransactionType = "inbound" | "outbound";

export interface RedactTransaction {
  /** The transaction ID to redact. */
  id: string;
  /** Product name that the ID provided relates to. */
  product: RedactProduct;
  /** Required if redacting SMS data. Defaults to "outbound". */
  type?: RedactTransactionType;
}

export interface ErrorDetail {
  type?: string;
  title?: string;
  detail?: string;
  instance?: string;
}

export interface ErrorUnauthorized {
  type?: string;
  error_title?: string;
}

export type ErrorPayload = ErrorDetail | ErrorUnauthorized;

export interface Credentials {
  apiKey: string;
  apiSecret: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  credentials?: Credentials;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface RedactResult {
  status: number;
  body: ErrorPayload | undefined;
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
  { method: "POST", path: "/transaction", operationId: "redact-message" },
];

const DEFAULT_BASE_URL = "https://api.nexmo.com/v1/redact";

const PRODUCTS: readonly RedactProduct[] = [
  "sms",
  "voice",
  "number-insight",
  "verify",
  "verify-sdk",
  "messages",
];

const TRANSACTION_TYPES: readonly RedactTransactionType[] = ["inbound", "outbound"];

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (rel.includes("..")) {
    throw new Error("Path traversal is not allowed");
  }
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeBasicAuth(credentials: Credentials): string {
  const raw = `${sanitizeHeaderValue(credentials.apiKey)}:${sanitizeHeaderValue(credentials.apiSecret)}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

function validateTransaction(transaction: RedactTransaction): RedactTransaction {
  if (!transaction || typeof transaction !== "object") {
    throw new Error("transaction payload is required");
  }
  if (typeof transaction.id !== "string" || transaction.id.length === 0) {
    throw new Error("transaction.id is required");
  }
  if (!PRODUCTS.includes(transaction.product)) {
    throw new Error(`Unsupported product: ${String(transaction.product)}`);
  }
  const type = transaction.type ?? "outbound";
  if (!TRANSACTION_TYPES.includes(type)) {
    throw new Error(`Unsupported transaction type: ${String(type)}`);
  }
  return { id: transaction.id, product: transaction.product, type };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RedactClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly credentials: Credentials | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.credentials = options.credentials;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request(
    method: string,
    path: string,
    body: unknown,
  ): Promise<RedactResult> {
    const url = buildUrl(this.baseUrl, path);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.credentials) {
        headers.set("Authorization", encodeBasicAuth(this.credentials));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: ErrorPayload | undefined = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as ErrorPayload;
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = { detail: text };
          }
        }
        if (response.ok) {
          return { status: response.status, body: parsed };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2000)
              : this.baseDelayMs * (attempt + 1);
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

  /** Redact a specific message transaction (POST /transaction). */
  async redactTransaction(transaction: RedactTransaction): Promise<RedactResult> {
    const payload = validateTransaction(transaction);
    return this.request("POST", "/transaction", payload);
  }
}

export function createClient(options: ClientOptions = {}): RedactClient {
  return new RedactClient(options);
}
