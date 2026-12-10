/**
 * Zero-dependency TypeScript SDK for the Vonage Reports API
 * (`apisguru-apis-nexmo.com-reports-2.2.2-openapi`).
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
  { method: "GET", path: "/v2/reports", operationId: "list-reports" },
  { method: "POST", path: "/v2/reports", operationId: "create-async-report" },
  { method: "GET", path: "/v2/reports/records", operationId: "get-records" },
  { method: "DELETE", path: "/v2/reports/{report_id}", operationId: "cancel-report" },
  { method: "GET", path: "/v2/reports/{report_id}", operationId: "get-report" },
  { method: "GET", path: "/v3/media/{file_id}", operationId: "download-report" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Products a report can be requested for. */
export type ReportProduct =
  | "SMS"
  | "VOICE-CALL"
  | "IN-APP-VOICE"
  | "WEBSOCKET-CALL"
  | "VERIFY-API"
  | "NUMBER-INSIGHT"
  | "MESSAGES"
  | "CONVERSATIONS"
  | "ASR";

/** Lifecycle states of a report request. */
export type ReportStatus = "PENDING" | "PROCESSING" | "SUCCESS" | "ABORTED" | "FAILED" | "TRUNCATED";

/** Products accepted by the synchronous records endpoint. */
export type RecordsProduct =
  | "SMS"
  | "VOICE-CALL"
  | "VOICE-FAILED"
  | "IN-APP-VOICE"
  | "WEBSOCKET-CALL"
  | "VERIFY-API"
  | "NUMBER-INSIGHT"
  | "MESSAGES"
  | "ASR"
  | "CONVERSATIONS"
  | "REPORTS-USAGE";

/** Direction of a communication. */
export type Direction = "inbound" | "outbound";

/** JSON body accepted by `POST /v2/reports`. */
export interface ReportRequest {
  readonly product: ReportProduct;
  readonly account_id: string;
  readonly date_start?: string;
  readonly date_end?: string;
  readonly callback_url?: string;
  readonly include_subaccounts?: boolean;
  readonly [field: string]: unknown;
}

/** Hyperlinks attached to a report resource. */
export interface ReportLinks {
  readonly self?: { readonly href?: string };
  readonly download_report?: { readonly href?: string };
}

/** A report resource as returned by the Reports API. */
export interface Report {
  readonly request_id: string;
  readonly request_status: ReportStatus;
  readonly product: ReportProduct;
  readonly account_id: string;
  readonly date_start?: string;
  readonly date_end?: string;
  readonly callback_url?: string;
  readonly include_subaccounts?: boolean;
  readonly receive_time?: string;
  readonly start_time?: string;
  readonly items_count?: number;
  readonly _links?: ReportLinks;
  readonly [field: string]: unknown;
}

/** Paginated report listing returned by `GET /v2/reports`. */
export interface ReportList {
  readonly items_count?: number;
  readonly reports?: readonly Report[];
  readonly self_link?: string;
}

/** Synchronous record payload returned by `GET /v2/reports/records`. */
export interface RecordsResponse {
  readonly request_id?: string;
  readonly request_status?: string;
  readonly account_id?: string;
  readonly product?: string;
  readonly direction?: Direction;
  readonly items_count?: number;
  readonly records?: readonly Record<string, unknown>[];
  readonly ids_not_found?: string;
  readonly currency?: string;
  readonly price?: number;
  readonly [field: string]: unknown;
}

/** Raw archive payload returned by `GET /v3/media/{file_id}`. */
export interface BinaryResponse {
  readonly status: number;
  readonly contentType: string;
  readonly bytes: Uint8Array;
}

/** Parameters accepted by {@link OrchidClient.listReports}. */
export interface ListReportsParams {
  account_id: string;
  status: string;
  date_from?: string;
  date_to?: string;
}

/** Parameters accepted by {@link OrchidClient.getRecords}. */
export interface GetRecordsParams {
  account_id: string;
  product: RecordsProduct;
  direction?: Direction;
  id?: string;
  date_start?: string;
  date_end?: string;
  include_message?: boolean;
  show_concatenated?: boolean;
  status?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Vonage Reports API server. */
  baseUrl?: string;
  /** Basic-auth API key (Vonage API key). */
  apiKey?: string;
  /** Basic-auth API secret (Vonage API secret). */
  apiSecret?: string;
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

const DEFAULT_BASE_URL = "https://api.nexmo.com";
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

function decodeJson(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function decodeErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function encodeBasicCredentials(key: string, secret: string): string {
  const raw = `${key}:${secret}`;
  const bytes = new TextEncoder().encode(raw);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return `Basic ${btoa(binary)}`;
}

/**
 * Typed client for the Vonage Reports API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, apiSecret });
 * const reports = await client.listReports({ account_id, status: "SUCCESS" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiSecret: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiSecret = options.apiSecret;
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

  /** `GET /v2/reports` — list reports filtered by account, status and date range. */
  async listReports(params: ListReportsParams, options: RequestOptions = {}): Promise<ReportList> {
    return this.requestJson<ReportList>(
      "GET",
      "/v2/reports",
      {
        account_id: params.account_id,
        status: params.status,
        date_from: params.date_from,
        date_to: params.date_to,
      },
      undefined,
      options
    );
  }

  /** `POST /v2/reports` — request an asynchronous report. */
  async createAsyncReport(body: ReportRequest, options: RequestOptions = {}): Promise<Report> {
    return this.requestJson<Report>("POST", "/v2/reports", {}, body, options);
  }

  /** `GET /v2/reports/records` — fetch usage records synchronously. */
  async getRecords(params: GetRecordsParams, options: RequestOptions = {}): Promise<RecordsResponse> {
    return this.requestJson<RecordsResponse>(
      "GET",
      "/v2/reports/records",
      {
        account_id: params.account_id,
        product: params.product,
        direction: params.direction,
        id: params.id,
        date_start: params.date_start,
        date_end: params.date_end,
        include_message: params.include_message,
        show_concatenated: params.show_concatenated,
        status: params.status,
      },
      undefined,
      options
    );
  }

  /** `DELETE /v2/reports/{report_id}` — cancel a pending or processing report. */
  async cancelReport(reportId: string, options: RequestOptions = {}): Promise<Report> {
    return this.requestJson<Report>(
      "DELETE",
      `/v2/reports/${encodeURIComponent(reportId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /v2/reports/{report_id}` — status and metadata of a report. */
  async getReport(reportId: string, options: RequestOptions = {}): Promise<Report> {
    return this.requestJson<Report>(
      "GET",
      `/v2/reports/${encodeURIComponent(reportId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /v3/media/{file_id}` — download the zipped CSV archive of a report. */
  async downloadReport(fileId: string, options: RequestOptions = {}): Promise<BinaryResponse> {
    const path = `/v3/media/${encodeURIComponent(fileId)}`;
    const response = await this.send("GET", path, {}, undefined, options);
    const buffer = await response.arrayBuffer();
    return {
      status: response.status,
      contentType: response.headers.get("Content-Type") ?? "application/octet-stream",
      bytes: new Uint8Array(buffer),
    };
  }

  private async requestJson<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, query, body, options);
    const text = await response.text();
    return decodeJson(text) as T;
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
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
        if (this.apiKey !== undefined && this.apiSecret !== undefined) {
          headers.set("Authorization", encodeBasicCredentials(this.apiKey, this.apiSecret));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const parsed = decodeErrorBody(await response.text());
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
