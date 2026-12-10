/**
 * Zero-dependency TypeScript SDK for the Azure Search Index client
 * (`apisguru-apis-azure.com-search-searchindex-2017-11-11-swagger`).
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
  { method: "GET", path: "/docs/$count", operationId: "DocumentsProxy_Count" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the templated server of the OpenAPI document. */
  baseUrl?: string;
  /** The name of the Azure Search service (server variable, default `none`). */
  searchServiceName?: string;
  /** The DNS suffix of the Azure Search service (default `search.windows.net`). */
  searchDnsSuffix?: string;
  /** The name of the Azure Search index (server variable, default `none`). */
  indexName?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Admin or query key sent as the `api-key` header. */
  apiKey?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by `DocumentsProxy_Count`. */
export interface CountDocumentsParams {
  /** The tracking ID sent with the request to help with debugging. */
  clientRequestId?: string;
  /** Client API version, defaults to the client version. */
  apiVersion?: string;
}

/** Specifies the operation to perform on a document in an indexing batch. */
export type IndexActionType = "upload" | "merge" | "mergeOrUpload" | "delete";

/** Specifies the syntax of the search query. */
export type QueryType = "simple" | "full";

/** Specifies whether any or all search terms must match. */
export type SearchMode = "any" | "all";

/** Status of an indexing operation for a single document. */
export interface IndexingResult {
  readonly errorMessage?: string;
  readonly key?: string;
  readonly status?: boolean;
  readonly statusCode?: number;
}

/** Response containing the status of operations for all documents in an indexing request. */
export interface DocumentIndexResult {
  readonly value?: readonly IndexingResult[];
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

const DEFAULT_DNS_SUFFIX = "search.windows.net";
const DEFAULT_SERVICE_NAME = "none";
const DEFAULT_INDEX_NAME = "none";
const DEFAULT_API_VERSION = "2017-11-11";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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

function toCount(payload: unknown): number {
  if (typeof payload === "number" && Number.isFinite(payload)) {
    return payload;
  }
  if (typeof payload === "string" && payload.trim().length > 0) {
    const parsed = Number(payload);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  throw new ApiError("Malformed document count response", 200, payload);
}

/**
 * Typed client for the Azure Search Index API.
 *
 * @example
 * const client = new OrchidClient({ searchServiceName: "svc", indexName: "idx" });
 * const total = await client.documentsProxyCount();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const serviceName = options.searchServiceName ?? DEFAULT_SERVICE_NAME;
    const dnsSuffix = options.searchDnsSuffix ?? DEFAULT_DNS_SUFFIX;
    const indexName = options.indexName ?? DEFAULT_INDEX_NAME;
    this.baseUrl =
      options.baseUrl ??
      `https://${encodeSegment(serviceName, "searchServiceName")}.${encodeSegment(dnsSuffix, "searchDnsSuffix")}` +
        `/indexes('${encodeSegment(indexName, "indexName")}')`;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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

  /** `GET /docs/$count` — queries the number of documents in the index. */
  async documentsProxyCount(
    params: CountDocumentsParams = {},
    options: RequestOptions = {}
  ): Promise<number> {
    const payload = await this.request<unknown>(
      "GET",
      "/docs/$count",
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.clientRequestId,
      options
    );
    return toCount(payload);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    clientRequestId: string | undefined,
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
        if (this.apiKey !== undefined) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (clientRequestId !== undefined) {
          headers.set("client-request-id", sanitizeHeaderValue(clientRequestId));
        }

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
