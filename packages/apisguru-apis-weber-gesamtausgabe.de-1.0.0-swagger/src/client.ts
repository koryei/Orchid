/**
 * Zero-dependency TypeScript SDK for the WeGA API v1.0.0 (Weber-Gesamtausgabe
 * digital edition, `apisguru-apis-weber-gesamtausgabe.de-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * The OpenAPI document advertises the development server
 * `http://localhost:8080/exist/apps/WeGA-WebApp/api/v1`; the public deployment
 * lives at `https://weber-gesamtausgabe.de/api/v1` (the default here). Pass
 * `baseUrl` to point at either one.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the WeGA OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/application/newID", operationId: "getApplicationNewId" },
  { method: "GET", path: "/application/status", operationId: "getApplicationStatus" },
  { method: "GET", path: "/code/findByElement/{element}", operationId: "findCodeSamplesByElement" },
  { method: "GET", path: "/documents", operationId: "listDocuments" },
  { method: "GET", path: "/documents/findByAuthor/{authorID}", operationId: "findDocumentsByAuthor" },
  { method: "GET", path: "/documents/findByDate", operationId: "findDocumentsByDate" },
  { method: "GET", path: "/documents/findByMention/{docID}", operationId: "findDocumentsByMention" },
  { method: "GET", path: "/documents/{docID}", operationId: "getDocumentsById" },
  { method: "GET", path: "/facets/{facet}", operationId: "getFacet" },
  { method: "GET", path: "/search/entity", operationId: "searchEntity" },
];

/** The WeGA document types accepted by the `docType` query parameter. */
export const DOC_TYPES = [
  "biblio",
  "diaries",
  "documents",
  "letters",
  "news",
  "orgs",
  "persons",
  "places",
  "thematicCommentaries",
  "var",
  "works",
  "writings",
] as const;

/** A WeGA document type. */
export type DocType = (typeof DOC_TYPES)[number];

/** A document of the WeGA digital edition (`components.schemas.Document`). */
export interface Document {
  readonly docID?: string;
  readonly docType?: string;
  readonly title?: string;
  readonly uri?: string;
}

/** A code sample found by XML element (`components.schemas.CodeSample`). */
export interface CodeSample {
  readonly codeSample?: string;
  readonly docID?: string;
  readonly uri?: string;
}

/** A facet value of a result set (`components.schemas.Facet`). */
export interface Facet {
  readonly frequency?: number;
  readonly label?: string;
  readonly value?: string;
}

/** The error envelope returned by the API (`components.schemas.Error`). */
export interface WegaError {
  readonly code?: number;
  readonly fields?: string;
  readonly message?: string;
}

/** Status information about the running WeGA-WebApp (`GET /application/status`). */
export interface StatusInfo {
  readonly deployment?: string;
  readonly status?: string;
  readonly svnRevision?: number;
  readonly version?: string;
}

/** A freshly created WeGA ID (`GET /application/newID`). */
export interface NewIdInfo {
  readonly docID?: string;
  readonly docType?: string;
}

/** The facets that can be requested via `GET /facets/{facet}`. */
export type FacetName = "sender" | "addressee";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Paging and document-type filters shared by the list endpoints. */
export interface ListParams {
  /** Restrict the result set to these WeGA document types. */
  readonly docType?: readonly DocType[];
  /** Position of the first item to retrieve (starting from 1). */
  readonly offset?: number;
  /** Number of items to retrieve (200 max). */
  readonly limit?: number;
}

/** Parameters of `GET /application/newID`. */
export interface NewIdParams {
  readonly docType: readonly DocType[];
}

/** Parameters of `GET /documents/findByDate`. */
export interface FindByDateParams extends ListParams {
  /** The min date to search for (`YYYY-MM-DD`). */
  readonly fromDate: string;
  /** The max date to search for (`YYYY-MM-DD`). */
  readonly toDate?: string;
}

/** Parameters of `GET /code/findByElement/{element}`. */
export interface FindCodeParams extends ListParams {
  /** The element namespace, defaults to the TEI namespace. */
  readonly namespace?: string;
}

/** Parameters of `GET /facets/{facet}`. */
export interface FacetParams {
  /** The scope of the result set: `indices` or a WeGA ID. */
  readonly scope: string;
  /** The search term looked up in the facet's label. */
  readonly term?: string;
  /** Restrict the result set to these WeGA document types. */
  readonly docType: readonly DocType[];
  readonly offset?: number;
  readonly limit?: number;
}

/** Parameters of `GET /search/entity`. */
export interface SearchParams extends ListParams {
  /** The query string. */
  readonly q?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://weber-gesamtausgabe.de/api/v1`. */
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://weber-gesamtausgabe.de/api/v1";
const DEFAULT_TEI_NAMESPACE = "http://www.tei-c.org/ns/1.0";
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

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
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

function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      const list = value.filter((entry) => entry !== "");
      if (list.length > 0) {
        url.searchParams.set(key, list.join(","));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the WeGA API.
 *
 * @example
 * const client = new OrchidClient();
 * const documents = await client.listDocuments({ docType: ["letters"], limit: 5 });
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
    appendQuery(url, query);
    return url;
  }

  /** `GET /application/status` — health of the running WeGA-WebApp. */
  getStatus(options: RequestOptions = {}): Promise<StatusInfo> {
    return this.request<StatusInfo>("GET", "/application/status", undefined, options);
  }

  /** `GET /application/newID` — create a fresh WeGA ID for a document type. */
  createNewId(params: NewIdParams, options: RequestOptions = {}): Promise<NewIdInfo> {
    return this.request<NewIdInfo>("GET", "/application/newID", { docType: params.docType }, options);
  }

  /** `GET /documents` — list all documents of the WeGA digital edition. */
  listDocuments(params: ListParams = {}, options: RequestOptions = {}): Promise<Document[]> {
    return this.request<Document[]>("GET", "/documents", this.listQuery(params), options);
  }

  /** `GET /documents/findByAuthor/{authorID}` — documents by author. */
  findDocumentsByAuthor(
    authorID: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Document[]> {
    return this.request<Document[]>(
      "GET",
      `/documents/findByAuthor/${encodePathSegment(authorID)}`,
      this.listQuery(params),
      options
    );
  }

  /** `GET /documents/findByDate` — documents related to a date range. */
  findDocumentsByDate(params: FindByDateParams, options: RequestOptions = {}): Promise<Document[]> {
    return this.request<Document[]>(
      "GET",
      "/documents/findByDate",
      { ...this.listQuery(params), fromDate: params.fromDate, toDate: params.toDate },
      options
    );
  }

  /** `GET /documents/findByMention/{docID}` — documents referencing a docID. */
  findDocumentsByMention(
    docID: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<Document[]> {
    return this.request<Document[]>(
      "GET",
      `/documents/findByMention/${encodePathSegment(docID)}`,
      this.listQuery(params),
      options
    );
  }

  /** `GET /documents/{docID}` — documents by identifier. */
  getDocumentsById(docID: string, options: RequestOptions = {}): Promise<Document[]> {
    return this.request<Document[]>(
      "GET",
      `/documents/${encodePathSegment(docID)}`,
      undefined,
      options
    );
  }

  /** `GET /code/findByElement/{element}` — code samples by XML element. */
  findCodeSamplesByElement(
    element: string,
    params: FindCodeParams = {},
    options: RequestOptions = {}
  ): Promise<CodeSample[]> {
    return this.request<CodeSample[]>(
      "GET",
      `/code/findByElement/${encodePathSegment(element)}`,
      {
        ...this.listQuery(params),
        namespace: params.namespace ?? DEFAULT_TEI_NAMESPACE,
      },
      options
    );
  }

  /** `GET /facets/{facet}` — facet values (sender / addressee) of a result set. */
  getFacet(facet: FacetName, params: FacetParams, options: RequestOptions = {}): Promise<Facet[]> {
    return this.request<Facet[]>(
      "GET",
      `/facets/${encodePathSegment(facet)}`,
      {
        scope: params.scope,
        term: params.term,
        docType: params.docType,
        offset: params.offset,
        limit: params.limit,
      },
      options
    );
  }

  /** `GET /search/entity` — search for a WeGA entity by name or title. */
  searchEntity(params: SearchParams = {}, options: RequestOptions = {}): Promise<Document[]> {
    return this.request<Document[]>(
      "GET",
      "/search/entity",
      { ...this.listQuery(params), q: params.q },
      options
    );
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return { docType: params.docType, offset: params.offset, limit: params.limit };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);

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
