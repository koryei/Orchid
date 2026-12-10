/**
 * Zero-dependency TypeScript SDK for the Amazon CloudSearch Domain API
 * (version 2013-01-01).
 *
 * Transport uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. The OpenAPI document declares three operations, all of them
 * implemented here and listed in {@link SDK_ENDPOINTS}:
 *
 * - `Search`          GET  /2013-01-01/search
 * - `Suggest`         GET  /2013-01-01/suggest
 * - `UploadDocuments` POST /2013-01-01/documents/batch
 */
import { splitEndpointPath } from "./endpoint";

export { splitEndpointPath };

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CloudSearchDomainClient}. */
export interface CloudSearchDomainClientConfig {
  /** Domain endpoint, e.g. `https://search-mydomain-abc123.us-east-1.cloudsearch.amazonaws.com`. */
  baseUrl?: string;
  /** Region used to derive the default endpoint when `baseUrl` is omitted. */
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudSearchApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudSearchApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when no region or base URL is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default domain endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://cloudsearchdomain.${DEFAULT_REGION}.amazonaws.com`;

/** Path template of the `Search` operation, exactly as declared in the spec. */
export const SEARCH_PATH = "/2013-01-01/search#format=sdk&pretty=true&q";

/** Path template of the `Suggest` operation, exactly as declared in the spec. */
export const SUGGEST_PATH = "/2013-01-01/suggest#format=sdk&pretty=true&q&suggester";

/** Path template of the `UploadDocuments` operation, exactly as declared in the spec. */
export const UPLOAD_DOCUMENTS_PATH = "/2013-01-01/documents/batch#format=sdk&Content-Type";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: SEARCH_PATH, operationId: "Search" },
  { method: "GET", path: SUGGEST_PATH, operationId: "Suggest" },
  { method: "POST", path: UPLOAD_DOCUMENTS_PATH, operationId: "UploadDocuments" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Query parsers supported by Amazon CloudSearch. */
export type QueryParser = "simple" | "structured" | "lucene" | "dismax";

/** Document batch formats accepted by `UploadDocuments`. */
export type DocumentContentType = "application/json" | "application/xml";

/** Query value accepted by the URL builder; `undefined` values are dropped. */
export type QueryValue = string | number | boolean | undefined;

/** Query string record accepted by the URL builder. */
export type QueryParams = Record<string, QueryValue>;

/** Resource identifier and timing information returned by search and suggest. */
export interface StatusInfo extends JsonObject {
  timems?: number;
  rid?: string;
}

/** A document returned by a search request. */
export interface Hit extends JsonObject {
  id?: string;
  fields?: Record<string, string[]>;
  exprs?: Record<string, string>;
  highlights?: Record<string, string>;
}

/** The collection of documents matching a search request. */
export interface Hits extends JsonObject {
  found?: number;
  start?: number;
  cursor?: string;
  hit?: Hit[];
}

/** A facet value and the number of documents containing it. */
export interface Bucket extends JsonObject {
  value?: string;
  count?: number;
}

/** Calculated facet values and counts for one field. */
export interface BucketInfo extends JsonObject {
  buckets?: Bucket[];
}

/** Facet results keyed by field name. */
export type Facets = Record<string, BucketInfo>;

/** Statistics calculated for one field. */
export interface FieldStats extends JsonObject {
  min?: string;
  max?: string;
  count?: number;
  missing?: number;
  sum?: number;
  sumOfSquares?: number;
  mean?: string;
  stddev?: number;
}

/** Statistics keyed by field name. */
export type Stats = Record<string, FieldStats>;

/** Result of a `Search` request. */
export interface SearchResponse extends JsonObject {
  status?: StatusInfo;
  hits?: Hits;
  facets?: Facets;
  stats?: Stats;
}

/** One autocomplete suggestion. */
export interface SuggestionMatch extends JsonObject {
  suggestion?: string;
  score?: number;
  id?: string;
}

/** Suggestion container returned by a `Suggest` request. */
export interface SuggestModel extends JsonObject {
  query?: string;
  found?: number;
  suggestions?: SuggestionMatch[];
}

/** Result of a `Suggest` request. */
export interface SuggestResponse extends JsonObject {
  status?: StatusInfo;
  suggest?: SuggestModel;
}

/** A warning returned by the document service. */
export interface DocumentServiceWarning extends JsonObject {
  message?: string;
}

/** Result of an `UploadDocuments` request. */
export interface UploadDocumentsResponse extends JsonObject {
  status?: string;
  adds?: number;
  deletes?: number;
  warnings?: DocumentServiceWarning[];
}

/** Parameters of a `Search` request. */
export interface SearchParams {
  /** Search criteria for the request (required by the API). */
  q: string;
  /** Response format; defaults to `sdk`. */
  format?: "sdk";
  /** Human readable response; defaults to `true`. */
  pretty?: "true";
  cursor?: string;
  expr?: string;
  facet?: string;
  fq?: string;
  highlight?: string;
  partial?: boolean;
  qOptions?: string;
  qParser?: QueryParser;
  returnFields?: string;
  size?: number;
  sort?: string;
  start?: number;
  stats?: string;
}

/** Parameters of a `Suggest` request. */
export interface SuggestParams {
  /** String for which suggestions are requested (required by the API). */
  q: string;
  /** Name of the suggester to query (required by the API). */
  suggester: string;
  size?: number;
  format?: "sdk";
  pretty?: "true";
}

/** Parameters of an `UploadDocuments` request. */
export interface UploadDocumentsParams {
  /** Batch of documents formatted as JSON or XML. */
  documents: string;
  /** Format of the uploaded batch (sent as the `Content-Type` header). */
  contentType: DocumentContentType;
  format?: "sdk";
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

interface RequestSpec {
  method: string;
  query?: QueryParams;
  body?: string;
  headers?: Record<string, string>;
}

/**
 * Client for the Amazon CloudSearch Domain API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin typed wrapper.
 */
export class CloudSearchDomainClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudSearchDomainClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://cloudsearchdomain.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Builds the absolute request URL for an endpoint template.
   *
   * Parameter names listed after `#` in the template become query parameters
   * when a value is supplied; the `Content-Type` entry is a header, not a query
   * parameter, and is therefore skipped here.
   */
  buildUrl(path: string, query: QueryParams = {}): string {
    const { pathname, params } = splitEndpointPath(path);
    if (pathname.startsWith("//") || pathname.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const base = new URL(this.baseUrl);
    const url = new URL(`${base.origin}${pathname.startsWith("/") ? pathname : `/${pathname}`}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const name of params) {
      if (name === "Content-Type") {
        continue;
      }
      const value = query[name];
      if (value !== undefined) {
        url.searchParams.set(name, String(value));
      }
    }
    for (const [name, value] of Object.entries(query)) {
      if (value !== undefined && !params.includes(name)) {
        url.searchParams.set(name, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    operationId: string,
    path: string,
    spec: RequestSpec,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, spec.query ?? {});
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, value);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = {
          method: spec.method,
          headers,
          signal: controller.signal,
        };
        if (spec.body !== undefined) {
          init.body = spec.body;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudSearchApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudSearchApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Retrieves the documents that match the specified search criteria. */
  search(params: SearchParams, options?: RequestOptions): Promise<SearchResponse> {
    return this.request<SearchResponse>(
      "Search",
      SEARCH_PATH,
      {
        method: "GET",
        query: {
          q: params.q,
          format: params.format ?? "sdk",
          pretty: params.pretty ?? "true",
          cursor: params.cursor,
          expr: params.expr,
          facet: params.facet,
          fq: params.fq,
          highlight: params.highlight,
          partial: params.partial,
          "q.options": params.qOptions,
          "q.parser": params.qParser,
          return: params.returnFields,
          size: params.size,
          sort: params.sort,
          start: params.start,
          stats: params.stats,
        },
      },
      options
    );
  }

  /** Retrieves autocomplete suggestions for a partial query string. */
  suggest(params: SuggestParams, options?: RequestOptions): Promise<SuggestResponse> {
    return this.request<SuggestResponse>(
      "Suggest",
      SUGGEST_PATH,
      {
        method: "GET",
        query: {
          q: params.q,
          suggester: params.suggester,
          size: params.size,
          format: params.format ?? "sdk",
          pretty: params.pretty ?? "true",
        },
      },
      options
    );
  }

  /** Posts a batch of documents to the domain for indexing. */
  uploadDocuments(
    params: UploadDocumentsParams,
    options?: RequestOptions
  ): Promise<UploadDocumentsResponse> {
    return this.request<UploadDocumentsResponse>(
      "UploadDocuments",
      UPLOAD_DOCUMENTS_PATH,
      {
        method: "POST",
        query: { format: params.format ?? "sdk" },
        headers: { "Content-Type": params.contentType },
        body: JSON.stringify({ documents: params.documents }),
      },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: CloudSearchDomainClientConfig = {}
): CloudSearchDomainClient {
  return new CloudSearchDomainClient(config);
}
