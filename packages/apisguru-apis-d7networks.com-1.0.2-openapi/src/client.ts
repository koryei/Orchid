/**
 * Zero-dependency TypeScript SDK for the D7 SMS Gateway API
 * (`apisguru-apis-d7networks.com-1.0.2-openapi`).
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
  { method: "GET", path: "/balance", operationId: "BalanceGet" },
  { method: "POST", path: "/send", operationId: "SendPost" },
  { method: "POST", path: "/sendbatch", operationId: "SendbatchPost" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP Basic credentials used by the D7 gateway. */
export interface BasicAuth {
  readonly username: string;
  readonly password: string;
}

/** Request body for `POST /send` (`SendSMSRequest`). */
export interface SendSMSRequest {
  /** Destination mobile number. */
  readonly to: number;
  /** Sender ID / number. */
  readonly from: string;
  /** Message content. */
  readonly content: string;
}

/** One message of a bulk request (`Message`). */
export interface Message {
  /** Destination numbers. */
  readonly to: readonly string[];
  /** Message content. */
  readonly content: string;
  /** Sender ID / number. */
  readonly from: string;
}

/** Request body for `POST /sendbatch` (`BulkSMSRequest`). */
export interface BulkSMSRequest {
  /** Batch message bodies. */
  readonly messages: readonly Message[];
}

/** Header pair required by the POST operations. */
export interface ContentHeaders {
  /** `Content-Type` header value (default `application/json`). */
  readonly contentType?: string;
  /** `Accept` header value (default `application/json`). */
  readonly accept?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** HTTP Basic credentials sent as an `Authorization` header. */
  auth?: BasicAuth;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://rest-api.d7networks.com/secure";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the D7 SMS Gateway API.
 *
 * @example
 * const client = new OrchidClient({ auth: { username: "user", password: "pass" } });
 * const balance = await client.getBalance();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly auth: BasicAuth | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth = options.auth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /balance` — check account balance. */
  async getBalance(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/balance", undefined, {}, options);
  }

  /** `POST /send` — send an SMS to a single recipient. */
  async sendSms(
    body: SendSMSRequest,
    headers: ContentHeaders = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/send", body, this.contentHeaders(headers), options);
  }

  /** `POST /sendbatch` — send bulk SMS to multiple recipients. */
  async sendBatch(
    body: BulkSMSRequest,
    headers: ContentHeaders = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request("POST", "/sendbatch", body, this.contentHeaders(headers), options);
  }

  private contentHeaders(headers: ContentHeaders): Record<string, string> {
    return {
      "Content-Type": headers.contentType ?? "application/json",
      Accept: headers.accept ?? "application/json",
    };
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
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
        if (this.auth) {
          const token = btoa(`${this.auth.username}:${this.auth.password}`);
          headers.set("Authorization", `Basic ${token}`);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", headers.get("Accept") ?? "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
