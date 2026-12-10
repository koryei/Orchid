/**
 * Zero-dependency TypeScript SDK for the BridgeDb web services API
 * (`apisguru-apis-bridgedb.org-0.9.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * BridgeDb answers with tab-delimited text, so the client resolves raw text.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/{organism}/attributeSearch/{query}", operationId: "get_attribute_search" },
  { method: "GET", path: "/{organism}/attributeSet", operationId: "get_attribute_set" },
  { method: "GET", path: "/{organism}/attributes/{systemCode}/{identifier}", operationId: "get_attributes" },
  { method: "GET", path: "/{organism}/isFreeSearchSupported", operationId: "get_is_free_search_supported" },
  {
    method: "GET",
    path: "/{organism}/isMappingSupported/{sourceSystemCode}/{targetSystemCode}",
    operationId: "get_is_mapping_supported",
  },
  { method: "GET", path: "/{organism}/properties", operationId: "get_properties" },
  { method: "GET", path: "/{organism}/search/{query}", operationId: "get_search" },
  { method: "GET", path: "/{organism}/sourceDataSources", operationId: "get_source_data_sources" },
  { method: "GET", path: "/{organism}/targetDataSources", operationId: "get_target_data_sources" },
  {
    method: "GET",
    path: "/{organism}/xrefExists/{systemCode}/{identifier}",
    operationId: "get_xref_exists",
  },
  { method: "GET", path: "/{organism}/xrefs/{systemCode}/{identifier}", operationId: "get_xrefs" },
  { method: "POST", path: "/{organism}/xrefsBatch", operationId: "post_xrefs_batch" },
  { method: "POST", path: "/{organism}/xrefsBatch/{systemCode}", operationId: "post_xrefs_batch_by_source" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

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

/** Optional paging / filtering for the attribute and search endpoints. */
export interface SearchOptions {
  /** Number of results (per data source for `search`). */
  limit?: number;
  /** Restrict by attribute name (case sensitive). */
  attrName?: string;
}

/** Optional filter for the xrefs endpoints. */
export interface XrefOptions {
  /** Restrict results by target data source system code. */
  dataSource?: string;
}

/** One `id<tab>systemCode` line of an xrefsBatch request body. */
export interface BatchEntry {
  readonly id: string;
  readonly systemCode: string;
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_BASE_URL = "https://webservice.bridgedb.org";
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

/**
 * Typed client for the BridgeDb identifier mapping web services.
 *
 * @example
 * const client = new OrchidClient();
 * const xrefs = await client.xrefs("Human", "En", "ENSG00000122375");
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
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /{organism}/attributeSearch/{query}` — xrefs whose attributes contain the query. */
  attributeSearch(
    organism: string,
    query: string,
    options: SearchOptions & RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/attributeSearch/${encodePathSegment(query)}`,
      { limit: options.limit, attrName: options.attrName },
      undefined,
      options
    );
  }

  /** `GET /{organism}/attributeSet` — supported attribute names for an organism. */
  attributeSet(organism: string, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", `/${encodePathSegment(organism)}/attributeSet`, undefined, undefined, options);
  }

  /** `GET /{organism}/attributes/{systemCode}/{identifier}` — attributes of one identifier. */
  attributes(
    organism: string,
    systemCode: string,
    identifier: string,
    options: { attrName?: string } & RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/attributes/${encodePathSegment(systemCode)}/${encodePathSegment(identifier)}`,
      { attrName: options.attrName },
      undefined,
      options
    );
  }

  /** `GET /{organism}/isFreeSearchSupported` — whether free text search is supported. */
  isFreeSearchSupported(organism: string, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/isFreeSearchSupported`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{organism}/isMappingSupported/{sourceSystemCode}/{targetSystemCode}`. */
  isMappingSupported(
    organism: string,
    sourceSystemCode: string,
    targetSystemCode: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/isMappingSupported/${encodePathSegment(sourceSystemCode)}/${encodePathSegment(targetSystemCode)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{organism}/properties` — properties available for an organism. */
  properties(organism: string, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", `/${encodePathSegment(organism)}/properties`, undefined, undefined, options);
  }

  /** `GET /{organism}/search/{query}` — xrefs whose identifiers contain the query. */
  search(organism: string, query: string, options: { limit?: number } & RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/search/${encodePathSegment(query)}`,
      { limit: options.limit },
      undefined,
      options
    );
  }

  /** `GET /{organism}/sourceDataSources` — data sources usable as xref sources. */
  sourceDataSources(organism: string, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/sourceDataSources`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{organism}/targetDataSources` — data sources usable as xref targets. */
  targetDataSources(organism: string, options: RequestOptions = {}): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/targetDataSources`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{organism}/xrefExists/{systemCode}/{identifier}`. */
  xrefExists(
    organism: string,
    systemCode: string,
    identifier: string,
    options: RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/xrefExists/${encodePathSegment(systemCode)}/${encodePathSegment(identifier)}`,
      undefined,
      undefined,
      options
    );
  }

  /** `GET /{organism}/xrefs/{systemCode}/{identifier}` — xrefs mapping an identifier. */
  xrefs(
    organism: string,
    systemCode: string,
    identifier: string,
    options: XrefOptions & RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "GET",
      `/${encodePathSegment(organism)}/xrefs/${encodePathSegment(systemCode)}/${encodePathSegment(identifier)}`,
      { dataSource: options.dataSource },
      undefined,
      options
    );
  }

  /** `POST /{organism}/xrefsBatch` — xrefs for a batch of `id<tab>systemCode` lines. */
  xrefsBatch(
    organism: string,
    entries: readonly BatchEntry[] | string,
    options: XrefOptions & RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `/${encodePathSegment(organism)}/xrefsBatch`,
      { dataSource: options.dataSource },
      formatBatch(entries),
      options
    );
  }

  /** `POST /{organism}/xrefsBatch/{systemCode}` — xrefs for a batch of identifiers. */
  xrefsBatchBySource(
    organism: string,
    systemCode: string,
    identifiers: readonly string[] | string,
    options: XrefOptions & RequestOptions = {}
  ): Promise<string> {
    return this.request(
      "POST",
      `/${encodePathSegment(organism)}/xrefsBatch/${encodePathSegment(systemCode)}`,
      { dataSource: options.dataSource },
      formatIdentifierBatch(identifiers),
      options
    );
  }

  private async request(
    method: string,
    path: string,
    query: Record<string, QueryValue> | undefined,
    body: string | undefined,
    options: RequestOptions
  ): Promise<string> {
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
        headers.set("Accept", "text/plain");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "text/plain; charset=utf-8");
          init.body = body;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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

/** Split a BridgeDb tab-delimited response into rows of columns. */
export function parseTabDelimited(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
    .map((line) => line.split("\t"));
}

/** Serialize `id<tab>systemCode` lines for `POST /{organism}/xrefsBatch`. */
export function formatBatch(entries: readonly BatchEntry[] | string): string {
  if (typeof entries === "string") {
    return entries;
  }
  return entries.map((entry) => `${entry.id}\t${entry.systemCode}`).join("\n");
}

/** Serialize one identifier per line for `POST /{organism}/xrefsBatch/{systemCode}`. */
export function formatIdentifierBatch(identifiers: readonly string[] | string): string {
  return typeof identifiers === "string" ? identifiers : identifiers.join("\n");
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
