/**
 * Zero-dependency TypeScript SDK for the VisibleThread API
 * (`apisguru-apis-visiblethread.com-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`. The SDK covers 100% of the operations declared in the
 * OpenAPI document, both Documents and Webscans services.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/dictionaries", operationId: "listDictionaries" },
  { method: "POST", path: "/dictionaries", operationId: "uploadDictionary" },
  { method: "GET", path: "/documents", operationId: "listDocuments" },
  { method: "POST", path: "/documents", operationId: "uploadDoc" },
  { method: "GET", path: "/documents/{docId}", operationId: "getDocById" },
  { method: "GET", path: "/searches", operationId: "listSearches" },
  { method: "POST", path: "/searches", operationId: "runSearch" },
  {
    method: "GET",
    path: "/searches/{docId}/{dictionaryId}",
    operationId: "getSearchResults",
  },
  { method: "GET", path: "/webscans", operationId: "listWebScans" },
  { method: "POST", path: "/webscans", operationId: "runScan" },
  { method: "GET", path: "/webscans/{scanId}", operationId: "getScanById" },
  {
    method: "GET",
    path: "/webscans/{scanId}/webUrls/{urlId}",
    operationId: "getScanUrlById",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Text span flagged by the readability analysis. */
export interface Adverb {
  readonly start?: number;
  readonly end?: number;
  readonly text?: string;
}

/** Hidden-verb span flagged by the readability analysis. */
export interface HiddenVerb {
  readonly start?: number;
  readonly end?: number;
  readonly noun?: string;
  readonly text?: string;
}

/** Long-sentence span flagged by the readability analysis. */
export interface LongSentence {
  readonly start?: number;
  readonly end?: number;
  readonly wordCount?: number;
}

/** Passive-voice span flagged by the readability analysis. */
export interface Passive {
  readonly start?: number;
  readonly end?: number;
  readonly passivePiece?: string;
  readonly verb?: string;
}

/** Very long sentence span flagged by the readability analysis. */
export interface VeryLongSentence {
  readonly start?: number;
  readonly end?: number;
  readonly wordCount?: number;
}

/** Per-paragraph readability statistics. */
export interface ParagraphStats {
  readonly adverbs?: readonly Adverb[];
  readonly hiddenVerbs?: readonly HiddenVerb[];
  readonly longSentences?: readonly LongSentence[];
  readonly passives?: readonly Passive[];
  readonly veryLongSentences?: readonly VeryLongSentence[];
  readonly [key: string]: unknown;
}

/** One analysed paragraph of a document or web page. */
export interface Paragraph {
  readonly paragraphCounter?: number;
  readonly paragraphIndex?: number;
  readonly stats?: ParagraphStats;
  readonly text?: string;
  readonly [key: string]: unknown;
}

/** Aggregate readability statistics for a document, page or scan. */
export interface Stats {
  readonly avgSentenceLength?: number;
  readonly fleschKincaidGradeLevel?: number;
  readonly fleschReadingLevel?: number;
  readonly longSentenceCount?: number;
  readonly passiveSentenceCount?: number;
  readonly sentenceCount?: number;
  readonly wordCount?: number;
  readonly [key: string]: unknown;
}

/** Settings controlling what counts as a long or very long sentence. */
export interface ScanSettings {
  readonly longSentenceWordCount?: number;
  readonly veryLongSentenceWordCount?: number;
}

/** Summary row of the document list. */
export interface DocumentListSummary {
  readonly id?: number;
  readonly name?: string;
}

/** Response returned after uploading a document. */
export interface NewDocumentResponse {
  readonly docId: number;
  readonly task: string;
  readonly scanSettings: ScanSettings;
}

/** Detailed analysis of an uploaded document. */
export interface DocumentResponseDetailed {
  readonly completed?: string;
  readonly eta?: string;
  readonly id?: number;
  readonly paragraphs?: readonly Paragraph[];
  readonly scanSettings?: ScanSettings;
  readonly started?: string;
  readonly stats?: Stats;
  readonly title?: string;
  readonly [key: string]: unknown;
}

/** Response returned while a document analysis is still running. */
export interface DocumentResponseNotReady {
  readonly eta?: string;
  readonly id?: number;
  readonly started?: string;
}

/** Body of a dictionary search request. */
export interface Search {
  readonly docId: number;
  readonly dictId: number;
}

/** One web URL submitted to a scan. */
export interface WebUrlInput {
  readonly url: string;
}

/** Body of a web scan request. */
export interface NewScan {
  readonly scanSettings?: ScanSettings;
  readonly title: string;
  readonly webUrls: readonly WebUrlInput[];
}

/** One web URL of a created scan, with its generated identifier. */
export interface ScanWebUrlRef {
  readonly id: number;
  readonly url: string;
}

/** Response returned after starting a web scan. */
export interface NewScanResponse {
  readonly id: number;
  readonly title: string;
  readonly webUrls: readonly ScanWebUrlRef[];
}

/** Header data of a scanned web URL. */
export interface WebUrlHeader {
  readonly id: number;
  readonly url: string;
}

/** Analysis of one scanned web URL. */
export interface Analysis {
  readonly stats?: Stats;
  readonly title?: string;
}

/** Full web URL entry of a scan. */
export interface WebUrl extends WebUrlHeader {
  readonly analysis?: Analysis;
}

/** Summary of a scan. */
export interface ScanSummary {
  readonly title: string;
  readonly webUrls: readonly WebUrlHeader[];
}

/** Detailed scan payload. */
export interface ScanDetailed {
  readonly stats: Stats;
  readonly title: string;
  readonly webUrls: readonly WebUrl[];
}

/** Summary row of the scan list. */
export interface ScanResponseSummary {
  readonly completed?: string;
  readonly eta?: string;
  readonly id?: number;
  readonly scan?: ScanSummary;
  readonly started?: string;
}

/** Detailed scan response. */
export interface ScanResponseDetailed {
  readonly completed?: string;
  readonly eta?: string;
  readonly id?: number;
  readonly scan?: ScanDetailed;
  readonly started?: string;
}

/** Response returned while a web scan is still running. */
export interface WebResponseNotReady {
  readonly eta?: string;
  readonly id?: number;
  readonly started?: string;
}

/** Detailed results for one scanned web URL. */
export interface WebUrlDetail {
  readonly paragraphs?: readonly Paragraph[];
  readonly stats?: Stats;
  readonly title?: string;
  readonly url?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `apiKey` header. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** Options for multipart document and dictionary uploads. */
export interface UploadOptions extends RequestOptions {
  /** File name reported to the server (defaults to the blob type name). */
  fileName?: string;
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

const DEFAULT_BASE_URL = "https://api.visiblethread.com/api/v1";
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

/** Request payload accepted by the internal transport. */
interface RequestPayload {
  readonly query?: Record<string, QueryValue>;
  readonly json?: unknown;
  readonly form?: FormData;
}

/**
 * Typed client for the VisibleThread API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VT_API_KEY });
 * const scans = await client.listWebScans();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Render a path template, percent-encoding every parameter value. */
  buildPath(template: string, params: Record<string, string | number> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
  }

  /** `GET /dictionaries` — list the dictionaries of the account. */
  listDictionaries(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/dictionaries", { query: {} }, options);
  }

  /** `POST /dictionaries` — upload a CSV dictionary. */
  uploadDictionary(file: Blob, options: UploadOptions = {}): Promise<unknown> {
    const form = new FormData();
    form.append("file", file, options.fileName ?? "dictionary.csv");
    return this.request<unknown>("POST", "/dictionaries", { form }, options);
  }

  /** `GET /documents` — list the uploaded documents. */
  listDocuments(options: RequestOptions = {}): Promise<readonly DocumentListSummary[]> {
    return this.request<readonly DocumentListSummary[]>("GET", "/documents", { query: {} }, options);
  }

  /** `POST /documents` — upload a document for readability analysis. */
  uploadDocument(
    file: Blob,
    params: {
      longSentenceWordCount?: number;
      veryLongSentenceWordCount?: number;
    } = {},
    options: UploadOptions = {}
  ): Promise<NewDocumentResponse> {
    const form = new FormData();
    form.append("file", file, options.fileName ?? "document.txt");
    if (params.longSentenceWordCount !== undefined) {
      form.append("longSentenceWordCount", String(params.longSentenceWordCount));
    }
    if (params.veryLongSentenceWordCount !== undefined) {
      form.append("veryLongSentenceWordCount", String(params.veryLongSentenceWordCount));
    }
    return this.request<NewDocumentResponse>("POST", "/documents", { form }, options);
  }

  /** `GET /documents/{docId}` — analysis of a previously uploaded document. */
  getDocumentById(
    docId: number,
    options: RequestOptions = {}
  ): Promise<DocumentResponseDetailed | DocumentResponseNotReady> {
    return this.request<DocumentResponseDetailed | DocumentResponseNotReady>(
      "GET",
      this.buildPath("/documents/{docId}", { docId }),
      { query: {} },
      options
    );
  }

  /** `GET /searches` — list the searches performed so far. */
  listSearches(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/searches", { query: {} }, options);
  }

  /** `POST /searches` — run a dictionary search on a document. */
  runSearch(body: Search, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("POST", "/searches", { json: body }, options);
  }

  /** `GET /searches/{docId}/{dictionaryId}` — results of a dictionary search. */
  getSearchResults(
    docId: number,
    dictionaryId: number,
    matchingOnly: boolean,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      this.buildPath("/searches/{docId}/{dictionaryId}", { docId, dictionaryId }),
      { query: { matchingOnly } },
      options
    );
  }

  /** `GET /webscans` — list the web scans of the account. */
  listWebScans(options: RequestOptions = {}): Promise<readonly ScanResponseSummary[]> {
    return this.request<readonly ScanResponseSummary[]>("GET", "/webscans", { query: {} }, options);
  }

  /** `POST /webscans` — start a web scan. */
  runScan(body: NewScan, options: RequestOptions = {}): Promise<NewScanResponse> {
    return this.request<NewScanResponse>("POST", "/webscans", { json: body }, options);
  }

  /** `GET /webscans/{scanId}` — results of a previously started scan. */
  getScanById(
    scanId: number,
    options: RequestOptions = {}
  ): Promise<ScanResponseDetailed | WebResponseNotReady> {
    return this.request<ScanResponseDetailed | WebResponseNotReady>(
      "GET",
      this.buildPath("/webscans/{scanId}", { scanId }),
      { query: {} },
      options
    );
  }

  /** `GET /webscans/{scanId}/webUrls/{urlId}` — details for one scanned URL. */
  getScanUrlById(scanId: number, urlId: number, options: RequestOptions = {}): Promise<WebUrlDetail> {
    return this.request<WebUrlDetail>(
      "GET",
      this.buildPath("/webscans/{scanId}/webUrls/{urlId}", { scanId, urlId }),
      { query: {} },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    payload: RequestPayload,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, payload.query);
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
        if (this.apiKey !== undefined) {
          headers.set("apiKey", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        let body: BodyInit | undefined;
        if (payload.form !== undefined) {
          body = payload.form;
        } else if (payload.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(payload.json);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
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
