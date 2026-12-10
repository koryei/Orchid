/**
 * Zero-dependency TypeScript SDK for the Google Knowledge Graph Search API
 * (`apisguru-apis-googleapis.com-kgsearch-v1-openapi`).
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
  { method: "GET", path: "/v1/entities:search", operationId: "kgsearch.entities.search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Alternating key/value pairs used to append repeated query parameters. */
export type QueryEntries = readonly (readonly [string, QueryValue])[];

/** A single entity returned by the Knowledge Graph. */
export interface KnowledgeGraphEntity {
  readonly "@type"?: string | readonly string[];
  readonly "@id"?: string;
  readonly name?: string;
  readonly description?: string;
  readonly url?: string;
  readonly image?: Record<string, unknown>;
  readonly detailedDescription?: Record<string, unknown>;
  readonly [property: string]: unknown;
}

/** One scored search result entry of the JSON-LD item list. */
export interface KnowledgeGraphItem {
  readonly "@type"?: string;
  readonly result?: KnowledgeGraphEntity;
  readonly resultScore?: number;
  readonly [property: string]: unknown;
}

/** JSON-LD response envelope returned by `GET /v1/entities:search`. */
export interface SearchResponse {
  readonly "@context"?: Record<string, unknown>;
  readonly "@type"?: string;
  readonly itemListElement?: readonly KnowledgeGraphItem[];
  readonly [property: string]: unknown;
}

/** Data format for the response (`alt` query parameter). */
export type AltFormat = "json" | "media" | "proto";

/** Parameters of `GET /v1/entities:search`. */
export interface SearchParams {
  /** Entity ids to search for instead of a query string (repeated `ids`). */
  ids?: readonly string[];
  /** Enables indenting of JSON results. */
  indent?: boolean;
  /** ISO 693 language codes to run the query with (repeated `languages`). */
  languages?: readonly string[];
  /** Limits the number of entities returned. */
  limit?: number;
  /** Enables prefix matching against names and aliases. */
  prefix?: boolean;
  /** The literal query string for search. */
  query?: string;
  /** Restricts results to these schema.org types (repeated `types`). */
  types?: readonly string[];
  /** Data format for the response. */
  alt?: AltFormat;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Legacy upload protocol for media (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload type for media (`media`, `multipart`). */
  uploadType?: string;
  /** V1 error format selector. */
  xgafv?: "1" | "2";
  /** OAuth access token for this call. */
  accessToken?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** API key identifying the project. */
  apiKey?: string;
}

/** Constructor options for {@link KnowledgeGraphClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter on every request. */
  apiKey?: string;
  /** OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://kgsearch.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryValue(key: string, value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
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

/** Flatten {@link SearchParams} into repeatable query entries, dropping empty values. */
export function toQueryEntries(params: SearchParams): QueryEntries {
  const entries: [string, QueryValue][] = [];
  const push = (key: string, value: QueryValue): void => {
    if (value !== undefined && value !== null && value !== "") {
      entries.push([key, value]);
    }
  };
  for (const id of params.ids ?? []) {
    push("ids", id);
  }
  push("indent", params.indent);
  for (const language of params.languages ?? []) {
    push("languages", language);
  }
  push("limit", params.limit);
  push("prefix", params.prefix);
  push("query", params.query);
  for (const type of params.types ?? []) {
    push("types", type);
  }
  push("alt", params.alt);
  push("callback", params.callback);
  push("fields", params.fields);
  push("prettyPrint", params.prettyPrint);
  push("quotaUser", params.quotaUser);
  push("upload_protocol", params.uploadProtocol);
  push("uploadType", params.uploadType);
  push("$.xgafv", params.xgafv);
  push("access_token", params.accessToken);
  push("oauth_token", params.oauthToken);
  push("key", params.apiKey);
  return entries;
}

/**
 * Typed client for the Google Knowledge Graph Search API.
 *
 * @example
 * const client = new KnowledgeGraphClient({ apiKey: process.env.KG_KEY });
 * const found = await client.searchEntities({ query: "Google", limit: 3 });
 */
export class KnowledgeGraphClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query: QueryEntries = []): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of query) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.append(key, sanitizeQueryValue(key, String(value)));
      }
    }
    return url;
  }

  /** `GET /v1/entities:search` — search the Knowledge Graph for entities. */
  async searchEntities(
    params: SearchParams = {},
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    const merged: SearchParams = {
      ...params,
      apiKey: params.apiKey ?? this.apiKey,
      accessToken: params.accessToken ?? this.accessToken,
    };
    return this.request<SearchResponse>(
      "GET",
      "/v1/entities:search",
      {},
      toQueryEntries(merged),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryEntries,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new KnowledgeGraphClient(options)`. */
export function createClient(options: ClientOptions = {}): KnowledgeGraphClient {
  return new KnowledgeGraphClient(options);
}
