/**
 * Zero-dependency TypeScript SDK for the Vonage/Nexmo Verify API
 * (`apisguru-apis-nexmo.com-verify-1.2.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController` — no runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/{format}", operationId: "verifyRequest" },
  { method: "POST", path: "/check/{format}", operationId: "verifyCheck" },
  { method: "POST", path: "/control/{format}", operationId: "verifyControl" },
  { method: "POST", path: "/network-unblock", operationId: "networkUnblock" },
  { method: "POST", path: "/psd2/{format}", operationId: "verifyRequestWithPSD2" },
  { method: "GET", path: "/search/{format}", operationId: "verifySearch" },
];

/** Response format path parameter (`json` or `xml`). */
export type Format = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

/** Error thrown for non-2xx responses or malformed JSON payloads. */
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

/** Shape shared by every Verify response envelope. */
export interface VerifyResponse {
  readonly status?: string;
  readonly request_id?: string;
  readonly error_text?: string;
  readonly command?: string;
  readonly network?: string;
  readonly unblocked_until?: string;
  readonly [key: string]: unknown;
}

/** Parameters for `POST /{format}` (`verifyRequest`). */
export interface VerifyRequestParams {
  api_key: string;
  api_secret: string;
  number: string;
  brand: string;
  country?: string;
  sender_id?: string;
  code_length?: 4 | 6;
  lg?: string;
  pin_code?: string;
  pin_expiry?: number;
  next_event_wait?: number;
  workflow_id?: number;
}

/** Parameters for `POST /check/{format}` (`verifyCheck`). */
export interface CheckParams {
  api_key: string;
  api_secret: string;
  request_id: string;
  code: string;
  ip_address?: string;
}

/** Parameters for `POST /control/{format}` (`verifyControl`). */
export interface ControlParams {
  api_key: string;
  api_secret: string;
  request_id: string;
  cmd: "cancel" | "trigger_next_event";
}

/** Parameters for `GET /search/{format}` (`verifySearch`). */
export interface SearchParams {
  api_key: string;
  api_secret: string;
  request_id?: string;
  request_ids?: readonly string[];
}

/** Parameters for `POST /psd2/{format}` (`verifyRequestWithPSD2`). */
export interface Psd2Params {
  api_key: string;
  api_secret: string;
  number: string;
  payee: string;
  amount: number;
  country?: string;
  code_length?: 4 | 6;
  lg?: string;
  pin_expiry?: number;
  next_event_wait?: number;
  workflow_id?: number;
}

/** Parameters for `POST /network-unblock` (`networkUnblock`). */
export interface NetworkUnblockParams {
  network: string;
  unblock_duration?: number;
}

const DEFAULT_BASE_URL = "https://api.nexmo.com/verify";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function formatPath(template: string, format: Format): string {
  return template.replace("{format}", format);
}

function acceptFor(format: Format | undefined): string {
  return format === "xml" ? "text/xml, application/json" : "application/json, text/xml";
}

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

function encodeForm(values: object): string {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(values as Record<string, unknown>)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      const list: unknown[] = value;
      for (const item of list) body.append(key, String(item));
    } else {
      body.set(key, String(value));
    }
  }
  return body.toString();
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  if (contentType.includes("xml") || text.trimStart().startsWith("<")) return text;
  try {
    return JSON.parse(text);
  } catch {
    if (ok && contentType.includes("json")) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Vonage Verify API.
 *
 * @example
 * const client = new OrchidClient();
 * const res = await client.verifyRequest("json", { api_key, api_secret, number, brand });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /{format}` — start a verification request. */
  async verifyRequest(format: Format, params: VerifyRequestParams, options: RequestOptions = {}): Promise<VerifyResponse> {
    return this.request<VerifyResponse>("POST", formatPath("/{format}", format), {
      format,
      form: params,
      signal: options.signal,
    });
  }

  /** `POST /check/{format}` — check a PIN against a verification request. */
  async verifyCheck(format: Format, params: CheckParams, options: RequestOptions = {}): Promise<VerifyResponse> {
    return this.request<VerifyResponse>("POST", formatPath("/check/{format}", format), {
      format,
      form: params,
      signal: options.signal,
    });
  }

  /** `POST /control/{format}` — cancel or advance a verification request. */
  async verifyControl(format: Format, params: ControlParams, options: RequestOptions = {}): Promise<VerifyResponse> {
    return this.request<VerifyResponse>("POST", formatPath("/control/{format}", format), {
      format,
      form: params,
      signal: options.signal,
    });
  }

  /** `GET /search/{format}` — look up past or in-flight verification requests. */
  async verifySearch(format: Format, params: SearchParams, options: RequestOptions = {}): Promise<VerifyResponse> {
    const { request_ids, ...rest } = params;
    return this.request<VerifyResponse>("GET", formatPath("/search/{format}", format), {
      format,
      query: { ...rest, request_ids },
      signal: options.signal,
    });
  }

  /** `POST /psd2/{format}` — PSD2 payment authorisation request. */
  async verifyRequestWithPSD2(format: Format, params: Psd2Params, options: RequestOptions = {}): Promise<VerifyResponse> {
    return this.request<VerifyResponse>("POST", formatPath("/psd2/{format}", format), {
      format,
      form: params,
      signal: options.signal,
    });
  }

  /** `POST /network-unblock` — request an unblock for a fraud-blocked network. */
  async networkUnblock(params: NetworkUnblockParams, options: RequestOptions = {}): Promise<VerifyResponse> {
    return this.request<VerifyResponse>("POST", "/network-unblock", {
      json: params,
      signal: options.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    call: {
      format?: Format;
      query?: Record<string, QueryValue>;
      form?: object;
      json?: object;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", acceptFor(call.format));

        let body: string | undefined;
        if (call.form !== undefined) {
          body = encodeForm(call.form);
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        } else if (call.json !== undefined) {
          body = JSON.stringify(call.json);
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) throw error;
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) throw lastError;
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
