/**
 * Zero-dependency TypeScript SDK for the Digital Linguistics (DLx) REST API
 * (`apisguru-apis-digitallinguistics.io-0.3.1-swagger`).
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
  { method: "GET", path: "/languages", operationId: "getLanguages" },
  { method: "POST", path: "/languages", operationId: "addLanguage" },
  { method: "PUT", path: "/languages", operationId: "upsertLanguage" },
  { method: "DELETE", path: "/languages/{languageID}", operationId: "deleteLanguage" },
  { method: "GET", path: "/languages/{languageID}", operationId: "getLanguage" },
  { method: "PATCH", path: "/languages/{languageID}", operationId: "updateLanguage" },
  { method: "GET", path: "/languages/{languageID}/lexemes", operationId: "getLexemesByLanguage" },
  { method: "POST", path: "/languages/{languageID}/lexemes", operationId: "addLexemeByLanguage" },
  { method: "PUT", path: "/languages/{languageID}/lexemes", operationId: "upsertLexemeByLanguage" },
  { method: "DELETE", path: "/languages/{languageID}/lexemes/{lexemeID}", operationId: "deleteLexemeByLanguage" },
  { method: "GET", path: "/languages/{languageID}/lexemes/{lexemeID}", operationId: "getLexemeByLanguage" },
  { method: "PATCH", path: "/languages/{languageID}/lexemes/{lexemeID}", operationId: "updateLexemeByLanguage" },
  { method: "GET", path: "/lexemes", operationId: "getLexemes" },
  { method: "POST", path: "/lexemes", operationId: "addLexeme" },
  { method: "PUT", path: "/lexemes", operationId: "upsertLexeme" },
  { method: "DELETE", path: "/lexemes/{lexemeID}", operationId: "deleteLexeme" },
  { method: "GET", path: "/lexemes/{lexemeID}", operationId: "getLexeme" },
  { method: "PATCH", path: "/lexemes/{lexemeID}", operationId: "updateLexeme" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON document returned by the API. */
export type Json = null | boolean | number | string | Json[] | { readonly [key: string]: Json };

/** Base shape of every DLx database resource. */
export interface DlxResource {
  readonly id?: string;
  readonly _etag?: string;
  readonly [key: string]: unknown;
}

/** A Language resource. */
export interface Language extends DlxResource {
  readonly abbreviation?: string;
  readonly name?: string;
}

/** A Lexeme resource. */
export interface Lexeme extends DlxResource {
  readonly languageID?: string;
  readonly lemma?: string;
}

/** Per-call options shared by every request. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query/header filters accepted by the collection endpoints. */
export interface ListParams extends RequestOptions {
  /** `dlx-continuation` header: continuation token for the next page. */
  continuation?: string;
  /** `deleted` query: include resources marked for deletion. */
  deleted?: boolean;
  /** `If-Modified-Since` header: only results modified since this date. */
  ifModifiedSince?: string;
  /** `dlx-max-item-count` header: page size limit. */
  maxItemCount?: string;
  /** `public` query: include all publicly-accessible resources. */
  public?: string | boolean;
  /** `languageID` query: restrict Lexeme results to one Language. */
  languageID?: string;
}

/** Filters accepted by the single-resource GET endpoints. */
export interface GetParams extends RequestOptions {
  /** `deleted` query: return a resource marked for deletion instead of 410. */
  deleted?: boolean;
  /** `If-None-Match` header: ETag of the cached copy. */
  ifNoneMatch?: string;
}

/** Options for the mutating endpoints. */
export interface WriteOptions extends RequestOptions {
  /** `If-Match` header: ETag of the version being replaced. */
  ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer access token sent in the `Authorization` header. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.digitallinguistics.io/v0";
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

function pathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the DLx REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.DLX_TOKEN });
 * const languages = await client.getLanguages();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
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

  /** `GET /languages` — Languages the caller has permission to access. */
  async getLanguages(params: ListParams = {}): Promise<Language[]> {
    return this.request<Language[]>("GET", "/languages", this.listQuery(params), params, this.listHeaders(params));
  }

  /** `POST /languages` — create a new Language. */
  async addLanguage(body: DlxResource, options: WriteOptions = {}): Promise<Language> {
    return this.request<Language>("POST", "/languages", {}, options, this.writeHeaders(options), body);
  }

  /** `PUT /languages` — create or replace a Language. */
  async upsertLanguage(body: DlxResource, options: WriteOptions = {}): Promise<Language> {
    return this.request<Language>("PUT", "/languages", {}, options, this.writeHeaders(options), body);
  }

  /** `GET /languages/{languageID}` — retrieve one Language. */
  async getLanguage(languageID: string, params: GetParams = {}): Promise<Language> {
    return this.request<Language>(
      "GET",
      `/languages/${pathParam(languageID)}`,
      this.getQuery(params),
      params,
      this.getHeaders(params)
    );
  }

  /** `PATCH /languages/{languageID}` — partial update of one Language. */
  async updateLanguage(languageID: string, body: DlxResource, options: WriteOptions = {}): Promise<Language> {
    return this.request<Language>(
      "PATCH",
      `/languages/${pathParam(languageID)}`,
      {},
      options,
      this.writeHeaders(options),
      body
    );
  }

  /** `DELETE /languages/{languageID}` — delete one Language. */
  async deleteLanguage(languageID: string, options: WriteOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/languages/${pathParam(languageID)}`,
      {},
      options,
      this.writeHeaders(options)
    );
  }

  /** `GET /languages/{languageID}/lexemes` — every Lexeme of one Language. */
  async getLexemesByLanguage(languageID: string, params: ListParams = {}): Promise<Lexeme[]> {
    return this.request<Lexeme[]>(
      "GET",
      `/languages/${pathParam(languageID)}/lexemes`,
      this.listQuery(params),
      params,
      this.listHeaders(params)
    );
  }

  /** `POST /languages/{languageID}/lexemes` — add a Lexeme to a Language. */
  async addLexemeByLanguage(languageID: string, body: DlxResource, options: WriteOptions = {}): Promise<Lexeme> {
    return this.request<Lexeme>(
      "POST",
      `/languages/${pathParam(languageID)}/lexemes`,
      {},
      options,
      this.writeHeaders(options),
      body
    );
  }

  /** `PUT /languages/{languageID}/lexemes` — upsert a Lexeme within a Language. */
  async upsertLexemeByLanguage(languageID: string, body: DlxResource, options: WriteOptions = {}): Promise<Lexeme> {
    return this.request<Lexeme>(
      "PUT",
      `/languages/${pathParam(languageID)}/lexemes`,
      {},
      options,
      this.writeHeaders(options),
      body
    );
  }

  /** `GET /languages/{languageID}/lexemes/{lexemeID}` — retrieve one Lexeme. */
  async getLexemeByLanguage(languageID: string, lexemeID: string, params: GetParams = {}): Promise<Lexeme> {
    return this.request<Lexeme>(
      "GET",
      `/languages/${pathParam(languageID)}/lexemes/${pathParam(lexemeID)}`,
      this.getQuery(params),
      params,
      this.getHeaders(params)
    );
  }

  /** `PATCH /languages/{languageID}/lexemes/{lexemeID}` — partial update of one Lexeme. */
  async updateLexemeByLanguage(
    languageID: string,
    lexemeID: string,
    body: DlxResource,
    options: WriteOptions = {}
  ): Promise<Lexeme> {
    return this.request<Lexeme>(
      "PATCH",
      `/languages/${pathParam(languageID)}/lexemes/${pathParam(lexemeID)}`,
      {},
      options,
      this.writeHeaders(options),
      body
    );
  }

  /** `DELETE /languages/{languageID}/lexemes/{lexemeID}` — delete one Lexeme. */
  async deleteLexemeByLanguage(languageID: string, lexemeID: string, options: WriteOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/languages/${pathParam(languageID)}/lexemes/${pathParam(lexemeID)}`,
      {},
      options,
      this.writeHeaders(options)
    );
  }

  /** `GET /lexemes` — every Lexeme the caller has permission to access. */
  async getLexemes(params: ListParams = {}): Promise<Lexeme[]> {
    return this.request<Lexeme[]>("GET", "/lexemes", this.listQuery(params), params, this.listHeaders(params));
  }

  /** `POST /lexemes` — add a new Lexeme. */
  async addLexeme(body: DlxResource, params: ListParams = {}): Promise<Lexeme> {
    return this.request<Lexeme>("POST", "/lexemes", this.listQuery({ languageID: params.languageID }), params, this.listHeaders(params), body);
  }

  /** `PUT /lexemes` — upsert a Lexeme. */
  async upsertLexeme(body: DlxResource, options: WriteOptions & ListParams = {}): Promise<Lexeme> {
    return this.request<Lexeme>(
      "PUT",
      "/lexemes",
      this.listQuery({ languageID: options.languageID }),
      options,
      this.writeHeaders(options),
      body
    );
  }

  /** `GET /lexemes/{lexemeID}` — retrieve one Lexeme. */
  async getLexeme(lexemeID: string, params: GetParams = {}): Promise<Lexeme> {
    return this.request<Lexeme>(
      "GET",
      `/lexemes/${pathParam(lexemeID)}`,
      this.getQuery(params),
      params,
      this.getHeaders(params)
    );
  }

  /** `PATCH /lexemes/{lexemeID}` — partial update of one Lexeme. */
  async updateLexeme(lexemeID: string, body: DlxResource, options: WriteOptions = {}): Promise<Lexeme> {
    return this.request<Lexeme>(
      "PATCH",
      `/lexemes/${pathParam(lexemeID)}`,
      {},
      options,
      this.writeHeaders(options),
      body
    );
  }

  /** `DELETE /lexemes/{lexemeID}` — delete one Lexeme. */
  async deleteLexeme(lexemeID: string, options: WriteOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", `/lexemes/${pathParam(lexemeID)}`, {}, options, this.writeHeaders(options));
  }

  private listQuery(params: ListParams): Record<string, QueryValue> {
    return {
      deleted: params.deleted,
      public: params.public,
      languageID: params.languageID,
    };
  }

  private listHeaders(params: ListParams): Record<string, string> {
    return this.pickHeaders({
      "dlx-continuation": params.continuation,
      "If-Modified-Since": params.ifModifiedSince,
      "dlx-max-item-count": params.maxItemCount,
    });
  }

  private getQuery(params: GetParams): Record<string, QueryValue> {
    return { deleted: params.deleted };
  }

  private getHeaders(params: GetParams): Record<string, string> {
    return this.pickHeaders({ "If-None-Match": params.ifNoneMatch });
  }

  private writeHeaders(options: WriteOptions): Record<string, string> {
    return this.pickHeaders({ "If-Match": options.ifMatch });
  }

  private pickHeaders(entries: Record<string, string | undefined>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(entries)) {
      if (value !== undefined) {
        out[key] = value;
      }
    }
    return out;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {},
    body?: unknown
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.token}`));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
