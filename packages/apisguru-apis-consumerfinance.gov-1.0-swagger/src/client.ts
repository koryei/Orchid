/**
 * Zero-dependency TypeScript SDK for The Consumer Financial Protection Bureau
 * API (`apisguru-apis-consumerfinance.gov-1.0-swagger`).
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
  { method: "GET", path: "/data", operationId: "getDatasets" },
  { method: "GET", path: "/data/hmda", operationId: "getDatasetHmda" },
  { method: "GET", path: "/data/hmda/concept/{concept}", operationId: "getConceptHmda" },
  { method: "GET", path: "/data/hmda/slice/{slice}", operationId: "querySliceHmda" },
  { method: "GET", path: "/data/hmda/slice/{slice}/metadata", operationId: "getSliceMetadataHmda" },
  { method: "GET", path: "/data/{dataset}", operationId: "getDataset" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameter object accepted by slice queries. */
export interface SliceQueryParams {
  /** Fields to return, separated by commas. */
  select?: string;
  /** SQL WHERE style conditions. */
  where?: string;
  /** Fields to group by, separated by commas. */
  group?: string;
  /** Number of records to return (100 by default, 0 means no limit). */
  limit?: number;
  /** Number of records to skip. */
  offset?: number;
  /** Fields to order by, with optional ASC/DESC modifiers. */
  orderBy?: string;
  /** JavaScript callback name, only useful for JSONP requests. */
  callback?: string;
}

/** Envelope shared by every dataset metadata response. */
export interface DatasetMetadata {
  readonly name?: string;
  readonly description?: string;
  readonly [key: string]: unknown;
}

/** Slice metadata response. */
export interface SliceMetadata {
  readonly name?: string;
  readonly fields?: readonly unknown[];
  readonly [key: string]: unknown;
}

/** Response to a slice query. */
export interface QueryResponse {
  readonly total: number;
  readonly size: number;
  readonly [key: string]: unknown;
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

const DEFAULT_BASE_URL = "https://api.consumerfinance.gov";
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

function segment(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for The Consumer Financial Protection Bureau API.
 *
 * @example
 * const client = new OrchidClient();
 * const datasets = await client.getDatasets();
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

  /** `GET /data` — list of all datasets. */
  async getDatasets(options: RequestOptions = {}): Promise<readonly DatasetMetadata[]> {
    return this.request<readonly DatasetMetadata[]>("GET", "/data", {}, options);
  }

  /** `GET /data/hmda` — metadata for the HMDA dataset. */
  async getDatasetHmda(options: RequestOptions = {}): Promise<DatasetMetadata> {
    return this.request<DatasetMetadata>("GET", "/data/hmda", {}, options);
  }

  /** `GET /data/hmda/concept/{concept}` — information about one HMDA concept. */
  async getConceptHmda(concept: string, options: RequestOptions = {}): Promise<DatasetMetadata> {
    return this.request<DatasetMetadata>("GET", `/data/hmda/concept/${segment(concept)}`, {}, options);
  }

  /** `GET /data/hmda/slice/{slice}` — query a slice of the HMDA dataset. */
  async querySliceHmda(
    slice: string,
    params: SliceQueryParams = {},
    options: RequestOptions = {}
  ): Promise<QueryResponse> {
    return this.request<QueryResponse>(
      "GET",
      `/data/hmda/slice/${segment(slice)}`,
      {
        $select: params.select,
        $where: params.where,
        $group: params.group,
        $limit: params.limit,
        $offset: params.offset,
        $orderBy: params.orderBy,
        $callback: params.callback,
      },
      options
    );
  }

  /** `GET /data/hmda/slice/{slice}/metadata` — metadata for one HMDA slice. */
  async getSliceMetadataHmda(slice: string, options: RequestOptions = {}): Promise<SliceMetadata> {
    return this.request<SliceMetadata>("GET", `/data/hmda/slice/${segment(slice)}/metadata`, {}, options);
  }

  /** `GET /data/{dataset}` — metadata about a named dataset. */
  async getDataset(dataset: string, options: RequestOptions = {}): Promise<DatasetMetadata> {
    return this.request<DatasetMetadata>("GET", `/data/${segment(dataset)}`, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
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
