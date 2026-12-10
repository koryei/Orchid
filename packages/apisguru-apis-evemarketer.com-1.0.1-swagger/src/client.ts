/**
 * Zero-dependency TypeScript SDK for the EVEMarketer Marketstat API
 * (`apisguru-apis-evemarketer.com-1.0.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/marketstat", operationId: "get_marketstat" },
  { method: "POST", path: "/marketstat", operationId: "post_marketstat" },
  { method: "GET", path: "/marketstat/json", operationId: "get_marketstat_json" },
  { method: "POST", path: "/marketstat/json", operationId: "post_marketstat_json" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The query echoed back by the service inside every statistic. */
export interface ForQuery {
  readonly bid?: boolean;
  readonly hours?: number;
  readonly minq?: number;
  readonly regions?: readonly number[];
  readonly systems?: readonly number[];
  readonly types?: readonly number[];
}

/** One side (buy or sell) of the order book statistic for a type. */
export interface TypeStat {
  readonly avg?: number;
  readonly fivePercent?: number;
  readonly forQuery?: ForQuery;
  readonly generated?: number;
  readonly highToLow?: boolean;
  readonly max?: number;
  readonly median?: number;
  readonly min?: number;
  readonly stdDev?: number;
  readonly variance?: number;
  readonly volume?: number;
  readonly wavg?: number;
}

/** One entry of the JSON marketstat response array. */
export interface MarketstatEntry {
  readonly buy?: TypeStat;
  readonly sell?: TypeStat;
}

/** Parameters shared by every marketstat operation. */
export interface MarketstatParams {
  /** TypeIDs to query (the API accepts up to 200 per request). */
  typeid: readonly number[];
  /** Limit the statistics to a single region. */
  regionlimit?: number;
  /** Limit the statistics to a single solar system. */
  usesystem?: number;
}

/** Optional filters accepted by the JSON GET variant. */
export interface MarketstatFilterParams {
  typeid?: readonly number[];
  regionlimit?: number;
  usesystem?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the documented server `https://api.evemarketer.com/ec`. */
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

const DEFAULT_BASE_URL = "https://api.evemarketer.com/ec";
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

function joinTypeids(typeids: readonly number[]): string {
  return typeids.join(",");
}

function parseJsonBody(text: string, ok: boolean): unknown {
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

/**
 * Typed client for the EVEMarketer Marketstat API.
 *
 * @example
 * const client = new OrchidClient();
 * const stats = await client.getMarketstatJson({ typeid: [34, 35] });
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

  /** `GET /marketstat` — XML marketstat document for the requested TypeIDs. */
  async getMarketstat(params: MarketstatParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText("GET", "/marketstat", this.queryOf(params), undefined, options);
  }

  /** `POST /marketstat` — XML marketstat document sent as multipart form data. */
  async postMarketstat(params: MarketstatParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText("POST", "/marketstat", this.queryOf(params), this.formOf(params), options);
  }

  /** `GET /marketstat/json` — JSON marketstat array for the requested TypeIDs. */
  async getMarketstatJson(
    params: MarketstatFilterParams = {},
    options: RequestOptions = {}
  ): Promise<MarketstatEntry[]> {
    return this.requestJson("GET", "/marketstat/json", this.queryOfOptional(params), undefined, options);
  }

  /** `POST /marketstat/json` — JSON marketstat array with TypeIDs as query parameters. */
  async postMarketstatJson(
    params: MarketstatParams,
    options: RequestOptions = {}
  ): Promise<MarketstatEntry[]> {
    return this.requestJson("POST", "/marketstat/json", this.queryOf(params), undefined, options);
  }

  private queryOf(params: MarketstatParams): Record<string, QueryValue> {
    return {
      typeid: joinTypeids(params.typeid),
      regionlimit: params.regionlimit,
      usesystem: params.usesystem,
    };
  }

  private queryOfOptional(params: MarketstatFilterParams): Record<string, QueryValue> {
    return {
      typeid: params.typeid === undefined ? undefined : joinTypeids(params.typeid),
      regionlimit: params.regionlimit,
      usesystem: params.usesystem,
    };
  }

  private formOf(params: MarketstatParams): FormData {
    const form = new FormData();
    for (const id of params.typeid) {
      form.append("typeid", String(id));
    }
    if (params.regionlimit !== undefined) {
      form.append("regionlimit", String(params.regionlimit));
    }
    if (params.usesystem !== undefined) {
      form.append("usesystem", String(params.usesystem));
    }
    return form;
  }

  private async requestText(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: FormData | undefined,
    options: RequestOptions
  ): Promise<string> {
    const response = await this.dispatch(method, path, query, body, "application/xml", options);
    return response.text();
  }

  private async requestJson(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: FormData | undefined,
    options: RequestOptions
  ): Promise<MarketstatEntry[]> {
    const response = await this.dispatch(method, path, query, body, "application/json", options);
    const text = await response.text();
    const parsed = parseJsonBody(text, true);
    return Array.isArray(parsed) ? (parsed as MarketstatEntry[]) : [];
  }

  private async dispatch(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: FormData | undefined,
    accept: string,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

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
        headers.set("Accept", accept);

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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
