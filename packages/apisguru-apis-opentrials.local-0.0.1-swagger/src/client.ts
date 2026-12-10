/**
 * Zero-dependency TypeScript SDK for the OpenTrials API
 * (`apisguru-apis-opentrials.local-0.0.1-swagger`).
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
  { method: "GET", path: "/conditions/{id}", operationId: "getCondition" },
  { method: "GET", path: "/document_categories", operationId: "listDocumentCategories" },
  { method: "GET", path: "/documents", operationId: "listDocuments" },
  { method: "GET", path: "/documents/{id}", operationId: "getDocument" },
  { method: "GET", path: "/fda_applications", operationId: "listFDAApplications" },
  { method: "GET", path: "/fda_applications/{id}", operationId: "getFDAApplication" },
  { method: "GET", path: "/interventions/{id}", operationId: "getIntervention" },
  { method: "GET", path: "/organisations/{id}", operationId: "getOrganisation" },
  { method: "GET", path: "/persons/{id}", operationId: "getPerson" },
  { method: "GET", path: "/publications/{id}", operationId: "getPublication" },
  { method: "GET", path: "/search", operationId: "searchTrials" },
  { method: "GET", path: "/search/autocomplete/{in}", operationId: "autocomplete" },
  { method: "GET", path: "/search/fda_documents", operationId: "searchFDADocuments" },
  { method: "GET", path: "/sources", operationId: "list" },
  { method: "GET", path: "/trials/{id}", operationId: "getTrial" },
  { method: "GET", path: "/trials/{id}/records", operationId: "getRecords" },
  { method: "GET", path: "/trials/{trialId}/records/{id}", operationId: "getRecord" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Entity reference with an OpenTrials API URL, shared by most resources. */
export interface EntityRef {
  readonly id: string;
  readonly name: string;
  readonly url: string;
}

/** A condition returned by `GET /conditions/{id}`. */
export type Condition = EntityRef;

/** Intervention, organisation and person all share the reference shape. */
export type Intervention = EntityRef & { readonly type?: "drug" | "procedure" | "other" };
export type Organisation = EntityRef;
export type Person = EntityRef;

/** A document category returned by `GET /document_categories`. */
export interface DocumentCategory {
  readonly id: number;
  readonly name: string;
  readonly group?: string;
}

/** A data source returned by `GET /sources`. */
export interface Source {
  readonly id: string;
  readonly name: string;
  readonly source_url?: string;
  readonly terms_and_conditions_url?: string;
  readonly type?: "register" | "journal" | "other";
}

/** Summary of a trial, embedded in document and record payloads. */
export interface TrialSummary {
  readonly id: string;
  readonly url: string;
  readonly public_title: string;
}

/** Summary of a document, embedded in trial payloads. */
export interface DocumentSummary {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly document_category: DocumentCategory;
  readonly source_url?: string;
  readonly source_id?: string;
  readonly trials?: readonly TrialSummary[];
}

/** Full document returned by `GET /documents/{id}`. */
export interface Document extends DocumentSummary {
  readonly source?: Source;
}

/** A publication returned by `GET /publications/{id}`. */
export interface Publication {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly abstract: string;
  readonly source: Source;
  readonly source_url: string;
  readonly authors?: readonly string[];
  readonly journal?: string;
  readonly slug?: string;
  readonly date?: string;
  readonly created_at?: string;
  readonly updated_at?: string;
}

/** FDA approval nested inside an FDA application. */
export interface FDAApproval {
  readonly id: string;
  readonly action_date: string;
  readonly supplement_number: number;
  readonly type: string;
  readonly notes?: string;
}

/** An FDA application returned by `GET /fda_applications`. */
export interface FDAApplication {
  readonly id: string;
  readonly url: string;
  readonly drug_name?: string;
  readonly active_ingredients?: string;
  readonly type?: string;
  readonly organisation?: Organisation;
  readonly fda_approvals?: readonly FDAApproval[];
}

/** A raw record of a trial, returned by `GET /trials/{id}/records`. */
export interface TrialRecord {
  readonly id: string;
  readonly url: string;
  readonly trial_id: string;
  readonly trial_url: string;
  readonly source: Source;
  readonly source_url: string;
  readonly public_title: string;
  readonly created_at: string;
  readonly updated_at: string;
  readonly source_id?: string;
  readonly is_primary?: boolean;
  readonly last_verification_date?: string;
  readonly recruitment_status?: "recruiting" | "not_recruiting" | "unknown" | "other";
  readonly status?: "ongoing" | "withdrawn" | "suspended" | "terminated" | "complete" | "unknown" | "other";
  readonly identifiers?: Readonly<Record<string, unknown>>;
}

/** Summary of a record, embedded in trial payloads. */
export interface RecordSummary {
  readonly id: string;
  readonly url: string;
  readonly source_id: string;
  readonly is_primary?: boolean;
  readonly last_verification_date?: string;
}

/** A trial returned by `GET /trials/{id}`. */
export interface Trial {
  readonly id: string;
  readonly url: string;
  readonly public_title: string;
  readonly locations: readonly unknown[];
  readonly interventions: readonly Intervention[];
  readonly persons: readonly unknown[];
  readonly organisations: readonly unknown[];
  readonly records: readonly RecordSummary[];
  readonly publications: readonly unknown[];
  readonly sources: readonly Source[];
  readonly risks_of_bias: readonly unknown[];
  readonly brief_summary?: string;
  readonly source_id?: string;
  readonly status?: "ongoing" | "withdrawn" | "suspended" | "terminated" | "complete" | "unknown" | "other";
  readonly recruitment_status?: "recruiting" | "not_recruiting" | "unknown" | "other";
  readonly gender?: "both" | "male" | "female";
  readonly has_published_results?: boolean;
  readonly target_sample_size?: number;
  readonly study_phase?: readonly string[];
  readonly conditions?: readonly Condition[];
  readonly documents?: readonly DocumentSummary[];
  readonly registration_date?: string;
  readonly completion_date?: string;
  readonly results_exemption_date?: string;
  readonly age_range?: { readonly min_age?: string; readonly max_age?: string };
  readonly identifiers?: Readonly<Record<string, unknown>>;
}

/** A single autocomplete suggestion. */
export interface AutocompleteResult {
  readonly id: string;
  readonly name: string;
}

/** Paginated list envelope used by every collection endpoint. */
export interface PaginatedList<T> {
  readonly total_count: number;
  readonly items: readonly T[];
}

/** `GET /document_categories` payload. */
export type DocumentCategoryList = PaginatedList<DocumentCategory>;

/** `GET /documents` payload. */
export type DocumentList = PaginatedList<DocumentSummary>;

/** `GET /fda_applications` payload. */
export type FDAApplicationList = PaginatedList<FDAApplication>;

/** `GET /sources` payload is a bare array of sources. */
export type SourceList = readonly Source[];

/** `GET /trials/{id}/records` payload is a bare array of records. */
export type RecordList = readonly TrialRecord[];

/** `GET /search` payload. */
export type TrialSearchResults = PaginatedList<Trial>;

/** `GET /search/autocomplete/{in}` payload. */
export type AutocompleteResults = PaginatedList<AutocompleteResult>;

/** FDA document search hit (document summary with a full file). */
export type FDADocumentSearchResult = DocumentSummary;

/** `GET /search/fda_documents` payload. */
export type FDADocumentSearchResults = PaginatedList<FDADocumentSearchResult>;

/** Standard error body returned by the `default` responses. */
export interface ErrorResponse {
  readonly message: string;
}

/** Pagination parameters shared by every collection endpoint. */
export interface PageParams {
  /** The page number (1-indexed). */
  page?: number;
  /** Number of items per page (10-100). */
  per_page?: number;
}

/** Parameters accepted by `GET /search`. */
export interface SearchTrialsParams extends PageParams {
  /** ElasticSearch query string, e.g. `public_title:(depressive OR depression)`. */
  q?: string;
}

/** Parameters accepted by `GET /search/autocomplete/{in}`. */
export interface AutocompleteParams extends PageParams {
  /** The entity type to search for; the API only supports `location`. */
  in: "location";
  /** The search query. */
  q?: string;
}

/** Parameters accepted by `GET /search/fda_documents`. */
export interface SearchFDADocumentsParams extends PageParams {
  /** ElasticSearch query string applied to the document metadata. */
  q?: string;
  /** ElasticSearch simple query string applied to the document text. */
  text?: string;
}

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

const DEFAULT_BASE_URL = "https://opentrials.local/v1";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_token: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the OpenTrials API.
 *
 * @example
 * const client = new OrchidClient();
 * const sources = await client.listSources();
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
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const parsedBase = new URL(base);
    if (url.origin !== parsedBase.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = parsedBase.pathname.replace(/\/+$/, "");
    if (basePath.length > 0 && url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) {
      throw new Error("Path escapes API base (path traversal blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /conditions/{id}` — condition details. */
  getCondition(id: string, options: RequestOptions = {}): Promise<Condition> {
    return this.request<Condition>("GET", fillPath("/conditions/{id}", { id }), {}, options);
  }

  /** `GET /document_categories` — every document category. */
  listDocumentCategories(options: RequestOptions = {}): Promise<DocumentCategoryList> {
    return this.request<DocumentCategoryList>("GET", "/document_categories", {}, options);
  }

  /** `GET /documents` — paginated documents. */
  listDocuments(params: PageParams = {}, options: RequestOptions = {}): Promise<DocumentList> {
    return this.request<DocumentList>("GET", "/documents", { page: params.page, per_page: params.per_page }, options);
  }

  /** `GET /documents/{id}` — document details. */
  getDocument(id: string, options: RequestOptions = {}): Promise<Document> {
    return this.request<Document>("GET", fillPath("/documents/{id}", { id }), {}, options);
  }

  /** `GET /fda_applications` — paginated FDA applications. */
  listFDAApplications(params: PageParams = {}, options: RequestOptions = {}): Promise<FDAApplicationList> {
    return this.request<FDAApplicationList>(
      "GET",
      "/fda_applications",
      { page: params.page, per_page: params.per_page },
      options
    );
  }

  /** `GET /fda_applications/{id}` — FDA application details. */
  getFDAApplication(id: string, options: RequestOptions = {}): Promise<FDAApplication> {
    return this.request<FDAApplication>("GET", fillPath("/fda_applications/{id}", { id }), {}, options);
  }

  /** `GET /interventions/{id}` — intervention details. */
  getIntervention(id: string, options: RequestOptions = {}): Promise<Intervention> {
    return this.request<Intervention>("GET", fillPath("/interventions/{id}", { id }), {}, options);
  }

  /** `GET /organisations/{id}` — organisation details. */
  getOrganisation(id: string, options: RequestOptions = {}): Promise<Organisation> {
    return this.request<Organisation>("GET", fillPath("/organisations/{id}", { id }), {}, options);
  }

  /** `GET /persons/{id}` — person details. */
  getPerson(id: string, options: RequestOptions = {}): Promise<Person> {
    return this.request<Person>("GET", fillPath("/persons/{id}", { id }), {}, options);
  }

  /** `GET /publications/{id}` — publication details. */
  getPublication(id: string, options: RequestOptions = {}): Promise<Publication> {
    return this.request<Publication>("GET", fillPath("/publications/{id}", { id }), {}, options);
  }

  /** `GET /search` — trial search. */
  searchTrials(params: SearchTrialsParams = {}, options: RequestOptions = {}): Promise<TrialSearchResults> {
    return this.request<TrialSearchResults>(
      "GET",
      "/search",
      { q: params.q, page: params.page, per_page: params.per_page },
      options
    );
  }

  /** `GET /search/autocomplete/{in}` — autocomplete suggestions for an entity type. */
  autocomplete(params: AutocompleteParams, options: RequestOptions = {}): Promise<AutocompleteResults> {
    const path = fillPath("/search/autocomplete/{in}", { in: params.in });
    return this.request<AutocompleteResults>(
      "GET",
      path,
      { q: params.q, page: params.page, per_page: params.per_page },
      options
    );
  }

  /** `GET /search/fda_documents` — FDA document search. */
  searchFDADocuments(
    params: SearchFDADocumentsParams = {},
    options: RequestOptions = {}
  ): Promise<FDADocumentSearchResults> {
    return this.request<FDADocumentSearchResults>(
      "GET",
      "/search/fda_documents",
      { q: params.q, text: params.text, page: params.page, per_page: params.per_page },
      options
    );
  }

  /** `GET /sources` — every data source. */
  listSources(options: RequestOptions = {}): Promise<SourceList> {
    return this.request<SourceList>("GET", "/sources", {}, options);
  }

  /** `GET /trials/{id}` — trial details with related entities. */
  getTrial(id: string, options: RequestOptions = {}): Promise<Trial> {
    return this.request<Trial>("GET", fillPath("/trials/{id}", { id }), {}, options);
  }

  /** `GET /trials/{id}/records` — raw records backing a trial. */
  getRecords(id: string, options: RequestOptions = {}): Promise<RecordList> {
    return this.request<RecordList>("GET", fillPath("/trials/{id}/records", { id }), {}, options);
  }

  /** `GET /trials/{trialId}/records/{id}` — one raw record of a trial. */
  getRecord(trialId: string, id: string, options: RequestOptions = {}): Promise<TrialRecord> {
    const path = fillPath("/trials/{trialId}/records/{id}", { trialId, id });
    return this.request<TrialRecord>("GET", path, {}, options);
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
