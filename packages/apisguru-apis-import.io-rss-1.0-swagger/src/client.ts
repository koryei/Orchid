/**
 * Zero-dependency TypeScript SDK for the import.io RSS API
 * (`apisguru-apis-import.io-rss-1.0-swagger`).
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
  { method: "GET", path: "/extractor/{extractorId}/runs", operationId: "get_extractor_runs" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error payload returned by the import.io API. */
export interface ApiErrorBody {
  readonly code?: number;
  readonly error?: string;
  readonly message?: string;
}

/** A single crawl run performed on an extractor. */
export interface CrawlRun {
  readonly extractorId?: string;
  readonly failedUrlCount?: number;
  readonly guid?: string;
  readonly rowCount?: number;
  readonly runtimeConfigId?: string;
  readonly startedAt?: number;
  readonly state?: string;
  readonly stoppedAt?: number;
  readonly successUrlCount?: number;
  readonly totalUrlCount?: number;
  readonly urlListId?: string;
}

/** Feed document returned by `GET /extractor/{extractorId}/runs`. */
export interface ExtractorRunsFeed {
  /** Decoded XML/text payload exactly as served by the endpoint. */
  readonly raw: string;
  /** Content type advertised by the server. */
  readonly contentType: string;
  /** Status code of the response. */
  readonly status: number;
  /** Crawl runs parsed out of the feed when the payload is structured. */
  readonly runs: readonly CrawlRun[];
}

/** Parameters accepted by {@link OrchidClient.getExtractorRuns}. */
export interface ExtractorRunsParams {
  /** The id of the extractor whose crawl runs should be listed. */
  extractorId: string;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `_apikey` query parameter. */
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

const DEFAULT_BASE_URL = "https://rss.import.io";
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
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }
  return undefined;
}

function toStringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function normalizeRun(entry: Record<string, unknown>): CrawlRun {
  return {
    extractorId: toStringValue(entry["extractorId"]),
    failedUrlCount: toNumber(entry["failedUrlCount"]),
    guid: toStringValue(entry["guid"]),
    rowCount: toNumber(entry["rowCount"]),
    runtimeConfigId: toStringValue(entry["runtimeConfigId"]),
    startedAt: toNumber(entry["startedAt"]),
    state: toStringValue(entry["state"]),
    stoppedAt: toNumber(entry["stoppedAt"]),
    successUrlCount: toNumber(entry["successUrlCount"]),
    totalUrlCount: toNumber(entry["totalUrlCount"]),
    urlListId: toStringValue(entry["urlListId"]),
  };
}

function collectRuns(payload: unknown): readonly CrawlRun[] {
  if (Array.isArray(payload)) {
    return payload
      .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
      .map(normalizeRun);
  }
  if (typeof payload === "object" && payload !== null) {
    const record = payload as Record<string, unknown>;
    for (const key of ["runs", "items", "results", "data"]) {
      const value = record[key];
      if (Array.isArray(value)) {
        return value
          .filter((entry): entry is Record<string, unknown> => typeof entry === "object" && entry !== null)
          .map(normalizeRun);
      }
    }
  }
  return [];
}

/**
 * Typed client for the import.io RSS API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const feed = await client.getExtractorRuns({ extractorId: "abc" });
 */
export class OrchidClient {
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

  /**
   * `GET /extractor/{extractorId}/runs` — feed of the runs performed on an extractor.
   */
  async getExtractorRuns(
    params: ExtractorRunsParams,
    options: RequestOptions = {}
  ): Promise<ExtractorRunsFeed> {
    const extractorId = params.extractorId;
    if (typeof extractorId !== "string" || extractorId.length === 0) {
      throw new Error("extractorId is required");
    }
    const path = `/extractor/${encodeURIComponent(extractorId)}/runs`;
    const response = await this.send(
      "GET",
      path,
      { _apikey: params.apiKey ?? this.apiKey },
      options
    );
    const text = await response.text();
    const contentType = response.headers.get("Content-Type") ?? "";
    const parsed = parseBody(text, contentType);
    return {
      raw: text,
      contentType,
      status: response.status,
      runs: collectRuns(parsed),
    };
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<Response> {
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
        headers.set("Accept", "application/xml, application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parseBody(text, response.headers.get("Content-Type") ?? "")
        );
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
