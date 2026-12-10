/**
 * Zero-dependency TypeScript SDK for the Erskine May API
 * (`apisguru-apis-parliament.uk-erskine-may-v1-openapi`).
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
  { method: "GET", path: "/api/Chapter/{chapterNumber}", operationId: "Chapter_Get" },
  { method: "GET", path: "/api/IndexTerm/browse", operationId: "IndexTerm_Browse" },
  { method: "GET", path: "/api/IndexTerm/{indexTermId}", operationId: "IndexTerm_Get" },
  { method: "GET", path: "/api/Part", operationId: "Part_GetAll" },
  { method: "GET", path: "/api/Part/{partNumber}", operationId: "Part_Get" },
  {
    method: "GET",
    path: "/api/Search/IndexTermSearchResults/{searchTerm}",
    operationId: "Search_IndexTermSearchResults",
  },
  { method: "GET", path: "/api/Search/Paragraph/{reference}", operationId: "Search_Paragraph" },
  {
    method: "GET",
    path: "/api/Search/ParagraphSearchResults/{searchTerm}",
    operationId: "Search_ParagraphSearchResults",
  },
  {
    method: "GET",
    path: "/api/Search/SectionSearchResults/{searchTerm}",
    operationId: "Search_SectionSearchResults",
  },
  { method: "GET", path: "/api/Section/{sectionId}", operationId: "Section_Get" },
  { method: "GET", path: "/api/Section/{sectionId},{step}", operationId: "Section_GetWithStep" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A section summary as returned inside chapters and sections. */
export interface SectionOverview {
  readonly id?: number;
  readonly subSections?: readonly SectionOverview[] | null;
  readonly title?: string | null;
  readonly titleChain?: string | null;
}

/** A chapter overview with its nested sections. */
export interface ChapterOverview {
  readonly description?: string | null;
  readonly number?: number;
  readonly partNumber?: number;
  readonly sections?: readonly SectionOverview[] | null;
  readonly title?: string | null;
}

/** A part of Erskine May with its chapters. */
export interface Part {
  readonly chapters?: readonly ChapterOverview[] | null;
  readonly description?: string | null;
  readonly number?: number;
  readonly title?: string | null;
}

/** A footnote attached to a section. */
export interface Footnote {
  readonly content?: string | null;
  readonly number?: string | null;
}

/** A cross-reference "see" link of an index term. */
export interface IndexTermSeeLink {
  readonly indexTermId?: number;
  readonly seeType?: string | null;
  readonly seeValue?: string | null;
}

/** A paragraph search hit. */
export interface ParagraphSearchResult {
  readonly chapterNumber?: number;
  readonly chapterTitle?: string | null;
  readonly paragraphReference?: string | null;
  readonly partNumber?: number;
  readonly searchResultText?: string | null;
  readonly sectionId?: number;
  readonly sectionTitle?: string | null;
  readonly sectionTitleChain?: string | null;
}

/** A full index term with children, references and see links. */
export interface IndexTerm {
  readonly childTerms?: readonly IndexTerm[] | null;
  readonly displayAs?: string | null;
  readonly id?: number;
  readonly parentTerm?: IndexTerm;
  readonly references?: readonly ParagraphSearchResult[] | null;
  readonly seeLinks?: readonly IndexTermSeeLink[] | null;
  readonly term?: string | null;
}

/** A flattened index term search hit. */
export interface IndexTermSearchResult {
  readonly displayAs?: string | null;
  readonly id?: number;
  readonly seeValue?: string | null;
}

/** A section search hit. */
export interface SectionSearchResult {
  readonly chapterNumber?: number;
  readonly chapterTitle?: string | null;
  readonly partNumber?: number;
  readonly sectionId?: number;
  readonly sectionTitle?: string | null;
  readonly sectionTitleChain?: string | null;
}

/** Common paging envelope shared by every search result payload. */
export interface SearchEnvelope<T> {
  readonly searchResults?: readonly T[] | null;
  readonly searchTerm?: string | null;
  readonly searchTerms?: readonly string[] | null;
  readonly skip?: number;
  readonly suggestedSearch?: string | null;
  readonly take?: number;
  readonly totalResults?: number;
}

/** Search envelope over index terms. */
export type IndexTermSearchEnvelope = SearchEnvelope<IndexTermSearchResult>;

/** Search envelope over paragraphs. */
export type ParagraphSearchEnvelope = SearchEnvelope<ParagraphSearchResult>;

/** Search envelope over sections. */
export type SectionSearchEnvelope = SearchEnvelope<SectionSearchResult>;

/** A full section with content, footnotes and sub-sections. */
export interface SectionDetail {
  readonly chapterNumber?: number;
  readonly chapterTitle?: string | null;
  readonly contentHtml?: string | null;
  readonly footnotes?: readonly Footnote[] | null;
  readonly id?: number;
  readonly isUpdated?: boolean;
  readonly parentSectionId?: number | null;
  readonly parentSectionTitle?: string | null;
  readonly partNumber?: number;
  readonly partTitle?: string | null;
  readonly subSections?: readonly SectionOverview[] | null;
  readonly title?: string | null;
  readonly titleChain?: string | null;
  readonly updatedDate?: string | null;
}

/** Paging parameters shared by every search endpoint. */
export interface PagingParams {
  /** Records to skip from the first record (default 0). */
  skip?: number;
  /** Records to return (default 20, maximum 20). */
  take?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the public Erskine May host. */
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

const DEFAULT_BASE_URL = "https://erskinemay-api.parliament.uk";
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

function encodeSegment(value: string | number): string {
  return encodeURIComponent(String(value));
}

function pagingQuery(params: PagingParams): Record<string, QueryValue> {
  return { skip: params.skip, take: params.take };
}

/**
 * Typed client for the Erskine May API.
 *
 * @example
 * const client = new OrchidClient();
 * const parts = await client.listParts();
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
    if (path.startsWith("//") || path.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET /api/Chapter/{chapterNumber}` — chapter overview by chapter number. */
  async getChapter(chapterNumber: number, options: RequestOptions = {}): Promise<ChapterOverview> {
    return this.request<ChapterOverview>("GET", `/api/Chapter/${encodeSegment(chapterNumber)}`, {}, options);
  }

  /** `GET /api/IndexTerm/browse` — index terms grouped by start letter. */
  async browseIndexTerms(
    params: PagingParams & { startLetter?: string } = {},
    options: RequestOptions = {}
  ): Promise<IndexTermSearchEnvelope> {
    return this.request<IndexTermSearchEnvelope>(
      "GET",
      "/api/IndexTerm/browse",
      { startLetter: params.startLetter, ...pagingQuery(params) },
      options
    );
  }

  /** `GET /api/IndexTerm/{indexTermId}` — a single index term by id. */
  async getIndexTerm(indexTermId: number, options: RequestOptions = {}): Promise<IndexTerm> {
    return this.request<IndexTerm>("GET", `/api/IndexTerm/${encodeSegment(indexTermId)}`, {}, options);
  }

  /** `GET /api/Part` — every part of Erskine May. */
  async listParts(options: RequestOptions = {}): Promise<readonly Part[]> {
    return this.request<readonly Part[]>("GET", "/api/Part", {}, options);
  }

  /** `GET /api/Part/{partNumber}` — a single part by part number. */
  async getPart(partNumber: number, options: RequestOptions = {}): Promise<Part> {
    return this.request<Part>("GET", `/api/Part/${encodeSegment(partNumber)}`, {}, options);
  }

  /** `GET /api/Search/IndexTermSearchResults/{searchTerm}` — index terms containing a term. */
  async searchIndexTerms(
    searchTerm: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<IndexTermSearchEnvelope> {
    return this.request<IndexTermSearchEnvelope>(
      "GET",
      `/api/Search/IndexTermSearchResults/${encodeSegment(searchTerm)}`,
      pagingQuery(params),
      options
    );
  }

  /** `GET /api/Search/Paragraph/{reference}` — section overview by paragraph reference. */
  async getParagraph(reference: string, options: RequestOptions = {}): Promise<SectionOverview> {
    return this.request<SectionOverview>(
      "GET",
      `/api/Search/Paragraph/${encodeSegment(reference)}`,
      {},
      options
    );
  }

  /** `GET /api/Search/ParagraphSearchResults/{searchTerm}` — paragraphs containing a term. */
  async searchParagraphs(
    searchTerm: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<ParagraphSearchEnvelope> {
    return this.request<ParagraphSearchEnvelope>(
      "GET",
      `/api/Search/ParagraphSearchResults/${encodeSegment(searchTerm)}`,
      pagingQuery(params),
      options
    );
  }

  /** `GET /api/Search/SectionSearchResults/{searchTerm}` — sections whose title contains a term. */
  async searchSections(
    searchTerm: string,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<SectionSearchEnvelope> {
    return this.request<SectionSearchEnvelope>(
      "GET",
      `/api/Search/SectionSearchResults/${encodeSegment(searchTerm)}`,
      pagingQuery(params),
      options
    );
  }

  /** `GET /api/Section/{sectionId}` — a full section by id. */
  async getSection(sectionId: number, options: RequestOptions = {}): Promise<SectionDetail> {
    return this.request<SectionDetail>("GET", `/api/Section/${encodeSegment(sectionId)}`, {}, options);
  }

  /** `GET /api/Section/{sectionId},{step}` — a section overview stepped from a section id. */
  async getSectionWithStep(
    sectionId: number,
    step: number,
    options: RequestOptions = {}
  ): Promise<SectionOverview> {
    return this.request<SectionOverview>(
      "GET",
      `/api/Section/${encodeSegment(sectionId)},${encodeSegment(step)}`,
      {},
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
