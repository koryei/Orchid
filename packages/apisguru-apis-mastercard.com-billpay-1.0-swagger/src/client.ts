/**
 * Zero-dependency TypeScript SDK for the Mastercard Bill Payment Validator API
 * (`apisguru-apis-mastercard.com-billpay-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/isRoutingValid", operationId: "validateRouting" },
];

/** Media type used by every request and response of this API. */
export const CONTENT_TYPE = "application/JSON";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link BillPayClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Account validation payload carried by {@link BillPayRequest} and {@link BillPayResponse}. */
export interface BillPayAccountValidation {
  /** Consumer account number (8-22 characters). */
  AccountNumber?: string;
  /** Biller ID (maximum 10 characters). */
  BillerId?: string;
  /** Consumer identifier populated in the message. */
  CustomerIdentifier1?: string;
  /** Consumer identifier populated in the message. */
  CustomerIdentifier2?: string;
  /** Consumer identifier populated in the message. */
  CustomerIdentifier3?: string;
  /** Consumer identifier populated in the message. */
  CustomerIdentifier4?: string;
  /** Processing status text (0-120 characters), e.g. `Successful`. */
  ResponseString?: string;
  /** Originator RPPS ID (maximum 8 characters). */
  RppsId?: string;
  /** Transaction amount, e.g. `250.00`. */
  TransactionAmount?: string;
}

/** Request body of `POST /isRoutingValid`. */
export interface BillPayRequest {
  BillPayAccountValidation?: BillPayAccountValidation;
}

/** Successful response body of `POST /isRoutingValid`. */
export interface BillPayResponse {
  BillPayAccountValidation?: BillPayAccountValidation;
}

/** A single validation error entry. */
export interface BillPayError {
  /** Identifies the reason for the error. */
  ReasonCode?: string;
  /** Unique identifier of the field in error, or `System`. */
  Source?: string;
}

/** Error collection wrapper. */
export interface Errors {
  Error?: BillPayError[];
}

/** Default (unexpected error) response body. */
export interface ErrorResponse {
  Errors?: Errors;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.mastercard.com/billpayAPI/v1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Mastercard Bill Payment Validator API.
 *
 * @example
 * const client = new BillPayClient({ accessToken: process.env.MC_TOKEN });
 * const result = await client.validateRouting({
 *   BillPayAccountValidation: { RppsId: "99887761", BillerId: "9998887771", AccountNumber: "1234567890" },
 * });
 */
export class BillPayClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /**
   * `POST /isRoutingValid` — validates a potential RPPS transaction against the
   * biller's account masks, check digits and registered processing parameters.
   */
  async validateRouting(
    request: BillPayRequest,
    options: RequestOptions = {}
  ): Promise<BillPayResponse> {
    return this.send<BillPayResponse>("POST", "/isRoutingValid", request, options);
  }

  private async send<T>(
    method: string,
    path: string,
    body: BillPayRequest,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", CONTENT_TYPE);
        headers.set("Content-Type", CONTENT_TYPE);
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new BillPayClient(options)`. */
export function createClient(options: ClientOptions = {}): BillPayClient {
  return new BillPayClient(options);
}
