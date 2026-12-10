/**
 * Zero-dependency TypeScript SDK for the Adyen Data Protection API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Error payload returned by the Data Protection API. */
export interface ServiceError {
  /** The error code mapped to the error message. */
  errorCode?: string;
  /** The category of the error. */
  errorType?: string;
  /** A short explanation of the issue. */
  message?: string;
  /** The PSP reference of the payment. */
  pspReference?: string;
  /** The HTTP response status. */
  status?: number;
}

/** Request body for a subject erasure request. */
export interface SubjectErasureByPspReferenceRequest {
  /**
   * Set this to true if you want to delete shopper-related data even if the
   * shopper has an existing recurring transaction.
   */
  forceErasure?: boolean;
  /** Your merchant account. */
  merchantAccount?: string;
  /** The PSP reference of the payment whose shopper data should be deleted. */
  pspReference?: string;
}

/** Outcome of a subject erasure request. */
export type SubjectErasureResult =
  | "ACTIVE_RECURRING_TOKEN_EXISTS"
  | "ALREADY_PROCESSED"
  | "PAYMENT_NOT_FOUND"
  | "SUCCESS";

/** Response body of a subject erasure request. */
export interface SubjectErasureResponse {
  /** The result of this operation. */
  result?: SubjectErasureResult;
}

export const DEFAULT_BASE_URL = "https://ca-test.adyen.com/ca/services/DataProtectionService/v1";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/requestSubjectErasure", operationId: "post-requestSubjectErasure" },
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

export class DataProtectionError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataProtectionError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new DataProtectionError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new DataProtectionError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new DataProtectionError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

export class DataProtectionClient {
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
              throw new DataProtectionError(`Malformed JSON response (${response.status})`, response.status, text);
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
        throw new DataProtectionError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (
          error instanceof DataProtectionError &&
          error.status !== 0 &&
          error.status < 500 &&
          error.status !== 429
        ) {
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

  /** Submit a subject erasure request for the shopper data of a payment. */
  requestSubjectErasure(body: SubjectErasureByPspReferenceRequest): Promise<SubjectErasureResponse> {
    return this.request<SubjectErasureResponse>("POST", "/requestSubjectErasure", body);
  }
}

export function createClient(config: SDKConfig = {}): DataProtectionClient {
  return new DataProtectionClient(config);
}
