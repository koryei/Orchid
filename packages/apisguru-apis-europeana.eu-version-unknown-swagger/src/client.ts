/**
 * Zero-dependency TypeScript SDK for the Europeana Search & Record API
 * (`apisguru-apis-europeana.eu-version-unknown-swagger`).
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
  { method: "GET", path: "/record/v2/opensearch.rss", operationId: "openSearch" },
  { method: "GET", path: "/record/v2/search.json", operationId: "searchRecords" },
  { method: "POST", path: "/record/v2/search.json", operationId: "searchRecordsPost" },
  { method: "GET", path: "/record/v2/translateQuery.json", operationId: "translateQueryUsingGET" },
  { method: "GET", path: "/record/v2/{collectionId}/{recordId}.json", operationId: "getSingleRecordJson" },
  { method: "GET", path: "/record/v2/{collectionId}/{recordId}.jsonld", operationId: "getSingleRecordJsonLD" },
  { method: "GET", path: "/record/v2/{collectionId}/{recordId}.rdf", operationId: "getSingleRecordRDF" },
  {
    method: "GET",
    path: "/record/v2/{collectionId}/{recordId}.schema.jsonld",
    operationId: "getSingleRecordSchemaOrg",
  },
  { method: "GET", path: "/record/v2/{collectionId}/{recordId}.ttl", operationId: "getSingleRecordTurtle" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (`readonly string[]` repeats the key). */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** Path parameters of the single-record endpoints. */
export interface RecordPathParams {
  readonly collectionId: string;
  readonly recordId: string;
}

/** Search hit descriptor used by {@link SearchRequest}. */
export interface Hit {
  readonly fl?: string;
  readonly selectors?: string;
}

/** Spring `ModelAndView` envelope returned by most operations. */
export interface ModelAndView {
  readonly empty?: boolean;
  readonly model?: Record<string, unknown>;
  readonly modelMap?: Record<string, unknown>;
  readonly reference?: boolean;
  readonly status?: string;
  readonly view?: { readonly contentType?: string };
  readonly viewName?: string;
}

/** Request body of `POST /record/v2/search.json`. */
export interface SearchRequest {
  readonly boost?: string;
  readonly callback?: string;
  readonly colourPalette?: readonly string[];
  readonly cursor?: string;
  readonly facet?: readonly string[];
  readonly hit?: Hit;
  readonly landingPage?: boolean;
  readonly media?: boolean;
  readonly profile?: readonly string[];
  readonly qf?: readonly string[];
  readonly query: string;
  readonly reusability?: readonly string[];
  readonly rows?: number;
  readonly sort?: readonly string[];
  readonly start?: number;
  readonly textFulltext?: boolean;
  readonly theme?: string;
  readonly thumbnail?: boolean;
}

/** Parameters of `GET /record/v2/opensearch.rss`. */
export interface OpenSearchParams {
  /** Terms to search for (required). */
  searchTerms: string;
  /** Number of results (default 12). */
  count?: number;
  /** 1-based index of the first result (default 1). */
  startIndex?: number;
}

/** Parameters of `GET /record/v2/search.json`. */
export interface SearchRecordsParams {
  /** Search query (required). */
  query: string;
  /** API key (required). */
  wskey: string;
  boost?: string;
  callback?: string;
  colourpalette?: readonly string[];
  cursor?: string;
  facet?: readonly string[];
  "hit.fl"?: string;
  "hit.selectors"?: string;
  landingpage?: boolean;
  lang?: string;
  media?: boolean;
  profile?: string;
  "q.source"?: string;
  "q.target"?: string;
  qf?: readonly string[];
  reusability?: readonly string[];
  rows?: number;
  sort?: string;
  start?: number;
  text_fulltext?: boolean;
  theme?: string;
  thumbnail?: boolean;
}

/** Parameters of `POST /record/v2/search.json`. */
export interface SearchRecordsPostParams {
  /** API key (required). */
  wskey: string;
  /** Search request body (required). */
  body: SearchRequest;
}

/** Parameters of `GET /record/v2/translateQuery.json`. */
export interface TranslateQueryParams {
  /** Terms to translate (required). */
  term: string;
  /** Target language codes (required, repeated). */
  languageCodes: readonly string[];
  /** API key (required). */
  wskey: string;
  callback?: string;
  profile?: string;
}

/** Query parameters shared by the single-record endpoints. */
export interface RecordQueryParams {
  /** API key (required). */
  wskey: string;
  callback?: string;
  lang?: string;
  profile?: string;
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

const DEFAULT_BASE_URL = "https://api.europeana.eu";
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

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^\s*[[{]/.test(text)) {
    return JSON.parse(text);
  }
  return text;
}

/**
 * Typed client for the Europeana Search & Record API.
 *
 * @example
 * const client = new OrchidClient({ headers: { "X-Api-Key": process.env.API_KEY ?? "" } });
 * const page = await client.searchRecords({ query: "jazz", wskey: "key" });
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, item);
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Substitute and encode `{name}` path template parameters. */
  static expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (_match: string, name: string): string => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /record/v2/opensearch.rss` — OpenSearch RSS feed. */
  async openSearch(params: OpenSearchParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>(
      "GET",
      "/record/v2/opensearch.rss",
      {
        searchTerms: params.searchTerms,
        count: params.count,
        startIndex: params.startIndex,
      },
      undefined,
      options,
      "application/xml"
    );
  }

  /** `GET /record/v2/search.json` — search for records. */
  async searchRecords(params: SearchRecordsParams, options: RequestOptions = {}): Promise<ModelAndView> {
    const { query, wskey, ...rest } = params;
    return this.request<ModelAndView>(
      "GET",
      "/record/v2/search.json",
      { ...rest, query, wskey },
      undefined,
      options
    );
  }

  /** `POST /record/v2/search.json` — search for records with a JSON body. */
  async searchRecordsPost(
    params: SearchRecordsPostParams,
    options: RequestOptions = {}
  ): Promise<ModelAndView> {
    return this.request<ModelAndView>(
      "POST",
      "/record/v2/search.json",
      { wskey: params.wskey },
      params.body,
      options
    );
  }

  /** `GET /record/v2/translateQuery.json` — translate a term to other languages. */
  async translateQuery(params: TranslateQueryParams, options: RequestOptions = {}): Promise<ModelAndView> {
    return this.request<ModelAndView>(
      "GET",
      "/record/v2/translateQuery.json",
      {
        term: params.term,
        languageCodes: params.languageCodes,
        wskey: params.wskey,
        callback: params.callback,
        profile: params.profile,
      },
      undefined,
      options
    );
  }

  /** `GET /record/v2/{collectionId}/{recordId}.json` — single record as JSON. */
  async getSingleRecordJson(
    path: RecordPathParams,
    params: RecordQueryParams,
    options: RequestOptions = {}
  ): Promise<ModelAndView> {
    return this.record("/record/v2/{collectionId}/{recordId}.json", path, params, options);
  }

  /** `GET /record/v2/{collectionId}/{recordId}.jsonld` — single record as JSON-LD. */
  async getSingleRecordJsonLD(
    path: RecordPathParams,
    params: RecordQueryParams,
    options: RequestOptions = {}
  ): Promise<ModelAndView> {
    return this.record("/record/v2/{collectionId}/{recordId}.jsonld", path, params, options);
  }

  /** `GET /record/v2/{collectionId}/{recordId}.rdf` — single record as RDF/XML. */
  async getSingleRecordRDF(
    path: RecordPathParams,
    params: RecordQueryParams,
    options: RequestOptions = {}
  ): Promise<ModelAndView> {
    return this.record("/record/v2/{collectionId}/{recordId}.rdf", path, params, options);
  }

  /** `GET /record/v2/{collectionId}/{recordId}.schema.jsonld` — single record as Schema.org JSON-LD. */
  async getSingleRecordSchemaOrg(
    path: RecordPathParams,
    params: RecordQueryParams,
    options: RequestOptions = {}
  ): Promise<ModelAndView> {
    return this.record("/record/v2/{collectionId}/{recordId}.schema.jsonld", path, params, options);
  }

  /** `GET /record/v2/{collectionId}/{recordId}.ttl` — single record as Turtle. */
  async getSingleRecordTurtle(
    path: RecordPathParams,
    params: RecordQueryParams,
    options: RequestOptions = {}
  ): Promise<ModelAndView> {
    return this.record("/record/v2/{collectionId}/{recordId}.ttl", path, params, options);
  }

  private record(
    template: string,
    path: RecordPathParams,
    params: RecordQueryParams,
    options: RequestOptions
  ): Promise<ModelAndView> {
    const resolved = OrchidClient.expandPath(template, {
      collectionId: path.collectionId,
      recordId: path.recordId,
    });
    return this.request<ModelAndView>(
      "GET",
      resolved,
      {
        wskey: params.wskey,
        callback: params.callback,
        lang: params.lang,
        profile: params.profile,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    accept = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", accept);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";

        if (response.ok) {
          return parseBody(text, contentType) as T;
        }
        const parsed = parseBody(text, contentType) as unknown;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
