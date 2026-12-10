/**
 * Zero-dependency TypeScript SDK for the CORE API v2
 * (`apisguru-apis-core.ac.uk-2.0-swagger`).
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
  { method: "POST", path: "/articles/dedup", operationId: "nearDuplicateArticles" },
  { method: "POST", path: "/articles/get", operationId: "getArticleByCoreIdBatch" },
  { method: "GET", path: "/articles/get/{coreId}", operationId: "getArticleByCoreId" },
  { method: "GET", path: "/articles/get/{coreId}/download/pdf", operationId: "getArticlePdfByCoreId" },
  { method: "GET", path: "/articles/get/{coreId}/history", operationId: "getArticleHistoryByCoreId" },
  { method: "POST", path: "/articles/search", operationId: "searchArticlesBatch" },
  { method: "GET", path: "/articles/search/{query}", operationId: "searchArticles" },
  { method: "POST", path: "/articles/similar", operationId: "similarArticles" },
  { method: "POST", path: "/journals/get", operationId: "getJournalByIssnBatch" },
  { method: "GET", path: "/journals/get/{issn}", operationId: "getJournalByIssn" },
  { method: "POST", path: "/journals/search", operationId: "searchJournalsBatch" },
  { method: "GET", path: "/journals/search/{query}", operationId: "searchJournals" },
  { method: "POST", path: "/repositories/get", operationId: "getRepositoryByIdBatch" },
  { method: "GET", path: "/repositories/get/{repositoryId}", operationId: "getRepositoryById" },
  { method: "POST", path: "/repositories/search", operationId: "searchRepositoriesBatch" },
  { method: "GET", path: "/repositories/search/{query}", operationId: "searchRepositories" },
  { method: "POST", path: "/search", operationId: "searchAllBatch" },
  { method: "GET", path: "/search/{query}", operationId: "searchAll" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON object returned by the CORE API. */
export type JsonObject = Record<string, unknown>;

/** Search query plus pagination parameters. */
export interface SearchRequest {
  query: string;
  page?: number;
  pageSize?: number;
}

/** Parameters shared by every metadata-rich retrieval method. */
export interface MetadataParams {
  metadata?: boolean;
  fulltext?: boolean;
  citations?: boolean;
  similar?: boolean;
  duplicate?: boolean;
  urls?: boolean;
  faithfulMetadata?: boolean;
}

/** Parameters accepted by the batch article lookup. */
export interface GetArticlesParams extends MetadataParams {
  ids: readonly number[];
}

/** Parameters accepted by the batch search methods. */
export interface SearchArticlesBatchParams extends MetadataParams {
  requests: readonly SearchRequest[];
}

/** Parameters accepted by {@link CoreClient.nearDuplicateArticles}. */
export interface DedupParams {
  doi?: string;
  title?: string;
  year?: string;
  description?: string;
  fulltext?: string;
  identifier?: string;
  repositoryId?: string;
}

/** Parameters accepted by {@link CoreClient.similarArticles}. */
export interface SimilarParams extends MetadataParams {
  text: string;
  limit?: number;
}

/** Parameters accepted by the repository lookup methods. */
export interface RepositoryParams {
  stats?: boolean;
  depositHistory?: boolean;
  depositHistoryCumulative?: boolean;
}

/** Parameters accepted by {@link CoreClient.getRepositoryByIdBatch}. */
export interface GetRepositoriesParams extends RepositoryParams {
  ids: readonly number[];
}

/** Parameters accepted by the batch repository search. */
export interface SearchRepositoriesBatchParams extends RepositoryParams {
  requests: readonly SearchRequest[];
}

/** Paged parameters accepted by the paged GET methods. */
export interface PageParams {
  page?: number;
  pageSize?: number;
}

/** Parameters accepted by {@link CoreClient.searchRepositories}. */
export interface SearchRepositoriesParams extends PageParams, RepositoryParams {}

/** Constructor options for {@link CoreClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent both as the `apiKey` query parameter and header. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "http://core.ac.uk/api-v2";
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

function segment(value: string | number): string {
  return encodeURIComponent(String(value));
}

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function flagQuery(params: MetadataParams | RepositoryParams | PageParams): Record<string, QueryValue> {
  return compact({ ...params } as Record<string, QueryValue>);
}

/**
 * Typed client for the CORE API v2.
 *
 * @example
 * const client = new CoreClient({ apiKey: process.env.CORE_API_KEY });
 * const result = await client.searchAll("psychology");
 */
export class CoreClient {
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

  /** `POST /articles/dedup` — find near duplicate articles. */
  async nearDuplicateArticles(params: DedupParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/articles/dedup", { ...params }, undefined, options);
  }

  /** `POST /articles/get` — batch retrieval of articles by CORE ID. */
  async getArticleByCoreIdBatch(params: GetArticlesParams, options: RequestOptions = {}): Promise<unknown[]> {
    const { ids, ...flags } = params;
    return this.request<unknown[]>("POST", "/articles/get", flagQuery(flags), ids, options);
  }

  /** `GET /articles/get/{coreId}` — retrieve one article by CORE ID. */
  async getArticleByCoreId(
    coreId: number,
    params: MetadataParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/articles/get/${segment(coreId)}`,
      flagQuery(params),
      undefined,
      options
    );
  }

  /** `GET /articles/get/{coreId}/download/pdf` — download the article PDF. */
  async getArticlePdfByCoreId(coreId: string, options: RequestOptions = {}): Promise<Response> {
    return this.requestRaw("GET", `/articles/get/${segment(coreId)}/download/pdf`, {}, undefined, options);
  }

  /** `GET /articles/get/{coreId}/history` — historical versions of an article. */
  async getArticleHistoryByCoreId(
    coreId: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/articles/get/${segment(coreId)}/history`,
      flagQuery(params),
      undefined,
      options
    );
  }

  /** `POST /articles/search` — batch search through articles. */
  async searchArticlesBatch(
    params: SearchArticlesBatchParams,
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    const { requests, ...flags } = params;
    return this.request<unknown[]>("POST", "/articles/search", flagQuery(flags), requests, options);
  }

  /** `GET /articles/search/{query}` — search through all articles. */
  async searchArticles(
    query: string | number,
    params: PageParams & MetadataParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/articles/search/${segment(query)}`,
      flagQuery(params),
      undefined,
      options
    );
  }

  /** `POST /articles/similar` — articles similar to a text. */
  async similarArticles(params: SimilarParams, options: RequestOptions = {}): Promise<JsonObject> {
    const { text, limit, ...flags } = params;
    return this.request<JsonObject>(
      "POST",
      "/articles/similar",
      compact({ ...flagQuery(flags), limit }),
      { text },
      options
    );
  }

  /** `POST /journals/get` — batch retrieval of journals by ISSN. */
  async getJournalByIssnBatch(issns: readonly string[], options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("POST", "/journals/get", {}, issns, options);
  }

  /** `GET /journals/get/{issn}` — retrieve one journal by ISSN. */
  async getJournalByIssn(issn: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/journals/get/${segment(issn)}`, {}, undefined, options);
  }

  /** `POST /journals/search` — batch search through journals. */
  async searchJournalsBatch(
    requests: readonly SearchRequest[],
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    return this.request<unknown[]>("POST", "/journals/search", {}, requests, options);
  }

  /** `GET /journals/search/{query}` — search through journals. */
  async searchJournals(
    query: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/journals/search/${segment(query)}`,
      flagQuery(params),
      undefined,
      options
    );
  }

  /** `POST /repositories/get` — batch retrieval of repositories by ID. */
  async getRepositoryByIdBatch(
    params: GetRepositoriesParams,
    options: RequestOptions = {}
  ): Promise<unknown[]> {
    const { ids, ...flags } = params;
    return this.request<unknown[]>("POST", "/repositories/get", flagQuery(flags), ids, options);
  }

  /** `GET /repositories/get/{repositoryId}` — retrieve one repository by ID. */
  async getRepositoryById(
    repositoryId: number,
    params: RepositoryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/repositories/get/${segment(repositoryId)}`,
      flagQuery(params),
      undefined,
      options
    );
  }

  /** `POST /repositories/search` — batch search through repositories. */
  async searchRepositoriesBatch(
    params: SearchRepositoriesBatchParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { requests, ...flags } = params;
    return this.request<JsonObject>("POST", "/repositories/search", flagQuery(flags), requests, options);
  }

  /** `GET /repositories/search/{query}` — search through all repositories. */
  async searchRepositories(
    query: string,
    params: SearchRepositoriesParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      `/repositories/search/${segment(query)}`,
      flagQuery(params),
      undefined,
      options
    );
  }

  /** `POST /search` — batch search across every resource type. */
  async searchAllBatch(requests: readonly SearchRequest[], options: RequestOptions = {}): Promise<unknown[]> {
    return this.request<unknown[]>("POST", "/search", {}, requests, options);
  }

  /** `GET /search/{query}` — search across every resource type. */
  async searchAll(query: string, params: PageParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", `/search/${segment(query)}`, flagQuery(params), undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.requestRaw(method, path, query, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async requestRaw(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
    const key = this.apiKey && !("apiKey" in query) ? this.apiKey : undefined;
    const url = this.buildUrl(path, key === undefined ? query : { ...query, apiKey: key });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.apiKey) {
          headers.set("apiKey", sanitizeHeaderValue(this.apiKey));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (response.ok) {
          return response;
        }
        const text = await response.text();
        const parsed = parseBody(text, false);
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

/** Convenience factory mirroring `new CoreClient(options)`. */
export function createClient(options: ClientOptions = {}): CoreClient {
  return new CoreClient(options);
}
