/**
 * Zero-dependency TypeScript SDK for the New York Times Semantic API 2.0.0.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ConceptType = "nytd_geo" | "nytd_per" | "nytd_org" | "nytd_des";

export type ConceptField =
  | "all"
  | "pages"
  | "ticker_symbol"
  | "links"
  | "taxonomy"
  | "combinations"
  | "geocodes"
  | "article_list"
  | "scope_notes"
  | "search_api_query";

export interface ConceptRelation {
  concept_created?: string;
  concept_id?: number;
  concept_name?: string;
  concept_status?: string;
  concept_type?: string;
  concept_updated?: string;
  is_times_tag?: number;
  vernacular?: string;
}

export interface ArticleConceptTags {
  nytd_des?: string[];
  nytd_org?: string[];
  nytd_per?: string[];
}

export interface ArticleSummary {
  body?: string;
  byline?: string;
  concepts?: ArticleConceptTags;
  date?: string;
  document_type?: string;
  title?: string;
  type_of_material?: string;
  url?: string;
}

export interface ArticleList {
  results?: ArticleSummary[];
  total?: number;
}

export interface Combination {
  combination_note?: string;
  combination_source_concept_id?: number;
  combination_source_concept_name?: string;
  combination_source_concept_type?: string;
  combination_target_concept_id?: number;
  combination_target_concept_name?: string;
  combination_target_concept_type?: string;
}

export interface ConceptLink {
  concept_id?: number;
  concept_name?: string;
  concept_status?: string;
  concept_type?: string;
  is_times_tag?: number;
  link?: string;
  link_id?: number;
  link_type?: string;
  mapping_type?: string;
  relation?: string;
}

export interface ScopeNote {
  scope_note?: string;
  scope_note_name?: string;
  scope_note_type?: string;
}

export interface Taxonomy {
  source_concept_id?: number;
  source_concept_name?: string;
  source_concept_type?: string;
  source_concept_vernacular?: string;
  target_concept_id?: number;
  target_concept_name?: string;
  target_concept_type?: string;
  target_concept_vernacular?: string;
  taxonomic_relation?: string;
  taxonomic_verification_status?: string;
}

export interface Concept extends ConceptRelation {
  ancestors?: ConceptRelation[];
  article_list?: ArticleList;
  combinations?: Combination[];
  descendants?: ConceptRelation[];
  links?: ConceptLink[];
  scope_notes?: ScopeNote[];
  search_api_query?: string;
  taxonomy?: Taxonomy[];
}

export interface ConceptListResponse {
  copyright?: string;
  num_results?: number;
  results?: Concept[];
  status?: string;
}

export interface ConceptRelationListResponse {
  copyright?: string;
  num_results?: number;
  results?: ConceptRelation[];
  status?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiKey?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface ConceptByNameParams {
  conceptType: ConceptType;
  specificConcept: string;
  query: string;
  fields?: ConceptField;
}

export interface SearchConceptsParams {
  query: string;
  offset?: number;
  fields?: ConceptField;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/name/{concept-type}/{specific-concept}.json",
    operationId: "get_concept_by_name",
  },
  {
    method: "GET",
    path: "/search.json",
    operationId: "search_concepts",
  },
];

const DEFAULT_BASE_URL = "https://api.nytimes.com/svc/semantic/v2/concept";

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | number | undefined>
): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (!value) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class SemanticClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey ?? "";
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    path: string,
    query: Record<string, string | number | undefined>,
    apiKey: string
  ): Promise<T> {
    if (!apiKey) {
      throw new Error("apiKey is required");
    }
    const url = buildUrl(this.baseUrl, path, { ...query, "api-key": apiKey });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private resolveKey(override?: string): string {
    return override ?? this.apiKey;
  }

  /** Fetch a concept by concept type and specific concept name (GET /name/{concept-type}/{specific-concept}.json). */
  async getConceptByName(
    params: ConceptByNameParams,
    apiKey?: string
  ): Promise<ConceptListResponse> {
    const path = `/name/${encodeSegment(params.conceptType)}/${encodeSegment(
      params.specificConcept
    )}.json`;
    return this.request<ConceptListResponse>(
      path,
      { query: params.query, fields: params.fields },
      this.resolveKey(apiKey)
    );
  }

  /** Search the New York Times controlled vocabulary (GET /search.json). */
  async searchConcepts(
    params: SearchConceptsParams,
    apiKey?: string
  ): Promise<ConceptRelationListResponse> {
    return this.request<ConceptRelationListResponse>(
      "/search.json",
      { query: params.query, offset: params.offset, fields: params.fields },
      this.resolveKey(apiKey)
    );
  }
}

export function createClient(options: ClientOptions = {}): SemanticClient {
  return new SemanticClient(options);
}
