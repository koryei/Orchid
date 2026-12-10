/**
 * Zero-dependency TypeScript SDK for the Regulations.gov public API
 * (`apisguru-apis-data.gov-3.0-swagger`).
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
  { method: "GET", path: "/docket.{response_format}", operationId: "docket" },
  { method: "GET", path: "/document.{response_format}", operationId: "document" },
  { method: "GET", path: "/documents.{response_format}", operationId: "documents" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Serialization format accepted by every Regulations.gov endpoint. */
export type ResponseFormat = "json" | "xml";

/** Document type filter codes. */
export type DocumentType = "N" | "PR" | "FR" | "O" | "SR" | "PS";

/** Docket type filter codes. */
export type DocketType = "N" | "R";

/** Comment period state filter codes. */
export type CommentPeriod = "O" | "C";

/** Results-per-page values accepted by the documents search. */
export type ResultsPerPage = "10" | "25" | "100" | "500" | "1000";

/** Document category filter codes. */
export type DocumentCategory = "AD" | "AEP" | "BFS" | "CT" | "LES" | "EELS" | "EUMM" | "HCFP" | "PRE" | "ITT";

/** Document sort keys accepted by the documents search. */
export type SortBy =
  | "docketId"
  | "docId"
  | "title"
  | "postedDate"
  | "agency"
  | "documentType"
  | "submitterName"
  | "organization";

/** Sort direction accepted by the documents search. */
export type SortOrder = "ASC" | "DESC";

/** Docket payload returned by `GET /docket.{response_format}`. */
export interface DocketResponse {
  readonly docketId?: string;
  readonly title?: string;
  readonly agency?: string;
  readonly docketType?: string;
  readonly [key: string]: unknown;
}

/** Document payload returned by `GET /document.{response_format}`. */
export interface DocumentResponse {
  readonly documentId?: string;
  readonly title?: string;
  readonly docketId?: string;
  readonly [key: string]: unknown;
}

/** Search payload returned by `GET /documents.{response_format}`. */
export interface DocumentsResponse {
  readonly totalNumRecords?: number;
  readonly documents?: readonly Record<string, unknown>[];
  readonly [key: string]: unknown;
}

/** Parameters shared by every Regulations.gov operation. */
export interface CommonParams {
  /** Serialization format appended to the path (default `json`). */
  responseFormat?: ResponseFormat;
}

/** Parameters accepted by {@link OrchidClient.getDocket}. */
export interface DocketParams extends CommonParams {
  /** Docket identifier, e.g. `EPA-HQ-OAR-2011-0028`. */
  docketId: string;
}

/** Parameters accepted by {@link OrchidClient.getDocument}. */
export interface DocumentParams extends CommonParams {
  /** FDMS document identifier. */
  documentId?: string;
  /** Federal Register document number. */
  federalRegisterNumber?: string;
}

/** Parameters accepted by {@link OrchidClient.searchDocuments}. */
export interface DocumentsParams extends CommonParams {
  /** `1` returns only the document count, `0` returns documents too. */
  countsOnly?: 0 | 1;
  /** `1` accepts Regulations.gov encoded parameters, `0` does not. */
  encoded?: 0 | 1;
  /** Keyword(s). */
  s?: string;
  /** Document type filter. */
  dct?: DocumentType;
  /** Valid docket identifier. */
  dktid?: string;
  /** Docket type filter. */
  dkt?: DocketType;
  /** Comment period filter. */
  cp?: CommentPeriod;
  /** Federal agency filter (may be multiple, `+` separated). */
  a?: string;
  /** Results per page. */
  rpp?: ResultsPerPage;
  /** Page offset, starting at 0. */
  po?: number;
  /** Comment period closing soon, in days. */
  cs?: 0 | 3 | 15 | 30 | 90;
  /** Newly posted, in days. */
  np?: 0 | 3 | 15 | 30 | 90;
  /** Comment period start date (`MM/DD/YY`). */
  cmsd?: string;
  /** Comment period end date (`MM/DD/YY`). */
  cmd?: string;
  /** Creation date or date range (`MM/DD/YY-MM/DD/YY`). */
  crd?: string;
  /** Received date or date range (`MM/DD/YY-MM/DD/YY`). */
  rd?: string;
  /** Posted date or date range (`MM/DD/YY-MM/DD/YY`). */
  pd?: string;
  /** Document category filter. */
  cat?: DocumentCategory;
  /** Sort key; requires `so`. */
  sb?: SortBy;
  /** Sort order. */
  so?: SortOrder;
  /** Docket subtype. */
  dktst?: string;
  /** Docket sub-subtype. */
  dktst2?: string;
  /** Document subtype(s). */
  docst?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** API key sent as the `api_key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.data.gov/regulations/v3";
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
 * Typed client for the Regulations.gov public API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.REGULATIONS_GOV_API_KEY });
 * const docket = await client.getDocket({ docketId: "EPA-HQ-OAR-2011-0028" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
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

  /** `GET /docket.{response_format}` — docket information. */
  async getDocket(params: DocketParams, options: RequestOptions = {}): Promise<DocketResponse> {
    const path = this.formatPath("/docket.{response_format}", params.responseFormat);
    return this.request<DocketResponse>("GET", path, { docketId: params.docketId }, options);
  }

  /** `GET /document.{response_format}` — document information. */
  async getDocument(params: DocumentParams = {}, options: RequestOptions = {}): Promise<DocumentResponse> {
    const path = this.formatPath("/document.{response_format}", params.responseFormat);
    return this.request<DocumentResponse>(
      "GET",
      path,
      { documentId: params.documentId, federalRegisterNumber: params.federalRegisterNumber },
      options
    );
  }

  /** `GET /documents.{response_format}` — search for documents. */
  async searchDocuments(params: DocumentsParams = {}, options: RequestOptions = {}): Promise<DocumentsResponse> {
    const path = this.formatPath("/documents.{response_format}", params.responseFormat);
    const query: Record<string, QueryValue> = {
      countsOnly: params.countsOnly,
      encoded: params.encoded,
      s: params.s,
      dct: params.dct,
      dktid: params.dktid,
      dkt: params.dkt,
      cp: params.cp,
      a: params.a,
      rpp: params.rpp,
      po: params.po,
      cs: params.cs,
      np: params.np,
      cmsd: params.cmsd,
      cmd: params.cmd,
      crd: params.crd,
      rd: params.rd,
      pd: params.pd,
      cat: params.cat,
      sb: params.sb,
      so: params.so,
      dktst: params.dktst,
      dktst2: params.dktst2,
      docst: params.docst,
    };
    return this.request<DocumentsResponse>("GET", path, query, options);
  }

  private formatPath(template: string, format: ResponseFormat | undefined): string {
    return template.replace("{response_format}", format ?? "json");
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const params: Record<string, QueryValue> = { ...query, api_key: this.apiKey };
    const url = this.buildUrl(path, params);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
