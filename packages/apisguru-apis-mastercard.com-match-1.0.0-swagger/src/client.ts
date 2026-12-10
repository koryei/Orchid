/**
 * Zero-dependency TypeScript SDK for the Mastercard MATCH API
 * (`apisguru-apis-mastercard.com-match-1.0.0-swagger`).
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
  { method: "POST", path: "/fraud/merchant/v3/add-merchant", operationId: "post_fraud_merchant_v3_add-merchant" },
  {
    method: "POST",
    path: "/fraud/merchant/v3/common/contact-details",
    operationId: "post_fraud_merchant_v3_common_contact-details",
  },
  {
    method: "POST",
    path: "/fraud/merchant/v3/retro/retro-inquiry-details",
    operationId: "post_fraud_merchant_v3_retro_retro-inquiry-details",
  },
  { method: "POST", path: "/fraud/merchant/v3/retro/retro-list", operationId: "post_fraud_merchant_v3_retro_retro-list" },
  {
    method: "POST",
    path: "/fraud/merchant/v3/termination-inquiry",
    operationId: "post_fraud_merchant_v3_termination-inquiry",
  },
  {
    method: "GET",
    path: "/fraud/merchant/v3/termination-inquiry/{IRN}",
    operationId: "get_fraud_merchant_v3_termination-inquiry_IRN",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON request/response payload of the MATCH API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object payload. */
export type JsonObject = { [key: string]: JsonValue };

/** Parameters accepted by {@link OrchidClient.addMerchant}. */
export interface AddMerchantParams {
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.getContactDetails}. */
export interface ContactDetailsParams {
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.getRetroInquiryDetails}. */
export interface RetroInquiryDetailsParams {
  acquirerId: string;
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.getRetroList}. */
export interface RetroListParams {
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.createTerminationInquiry}. */
export interface TerminationInquiryParams {
  pageOffset: number;
  pageLength: number;
  body: JsonObject;
}

/** Parameters accepted by {@link OrchidClient.getTerminationInquiry}. */
export interface TerminationInquiryHistoryParams {
  irn: string;
  pageOffset: number;
  pageLength: number;
  acquirerId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Static headers merged into every request. */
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

const DEFAULT_BASE_URL = "https://api.mastercard.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Mastercard MATCH API.
 *
 * @example
 * const client = new OrchidClient();
 * const summary = await client.getRetroList({ body: { RetroRequest: { AcquirerId: "1996" } } });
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /fraud/merchant/v3/add-merchant` — add a terminated merchant to MATCH. */
  async addMerchant(params: AddMerchantParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/fraud/merchant/v3/add-merchant", {}, params.body, options);
  }

  /** `POST /fraud/merchant/v3/common/contact-details` — acquirer contact information. */
  async getContactDetails(params: ContactDetailsParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/fraud/merchant/v3/common/contact-details", {}, params.body, options);
  }

  /** `POST /fraud/merchant/v3/retro/retro-inquiry-details` — retro inquiry details. */
  async getRetroInquiryDetails(
    params: RetroInquiryDetailsParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/fraud/merchant/v3/retro/retro-inquiry-details",
      { AcquirerId: params.acquirerId },
      params.body,
      options
    );
  }

  /** `POST /fraud/merchant/v3/retro/retro-list` — retro summary for an acquirer. */
  async getRetroList(params: RetroListParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/fraud/merchant/v3/retro/retro-list", {}, params.body, options);
  }

  /** `POST /fraud/merchant/v3/termination-inquiry` — paged termination inquiry. */
  async createTerminationInquiry(
    params: TerminationInquiryParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/fraud/merchant/v3/termination-inquiry",
      { PageOffset: params.pageOffset, PageLength: params.pageLength },
      params.body,
      options
    );
  }

  /** `GET /fraud/merchant/v3/termination-inquiry/{IRN}` — inquiry history results. */
  async getTerminationInquiry(
    params: TerminationInquiryHistoryParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const path = `/fraud/merchant/v3/termination-inquiry/${encodeURIComponent(params.irn)}`;
    return this.request<JsonObject>(
      "GET",
      path,
      { PageOffset: params.pageOffset, PageLength: params.pageLength, AcquirerId: params.acquirerId },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json");
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
