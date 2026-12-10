/**
 * Zero-dependency TypeScript SDK for the Hydra Movies API
 * (`apisguru-apis-hydramovies.com-1.1-swagger`).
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
  {
    method: "GET",
    path: "/current-Movie-Data.csv&imdb_id={IMDBid}",
    operationId: "CurrentMovieDataCsvGet",
  },
  {
    method: "GET",
    path: "/current-Movie-Data.csv&movie_year={MovieYear}",
    operationId: "CurrentMovieDataCsvGet2",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One movie row decoded from the CSV payload. */
export interface Movie {
  readonly title: string;
  readonly year: string;
  readonly genre: string;
  readonly summary: string;
  readonly poster: string;
  readonly imdbId: string;
  readonly imdbRating: string;
  readonly runtime: string;
  readonly language: string;
  readonly trailer: string;
}

/** Raw CSV response plus its structured rows. */
export interface MovieCsvResult {
  readonly raw: string;
  readonly rows: readonly Movie[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Hydra Movies API v2 server. */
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

const DEFAULT_BASE_URL = "https://hydramovies.com/api-v2";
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

/** Replace every `{name}` placeholder of a path template with an encoded value. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/** Split a CSV document into records, honouring double-quoted fields. */
export function parseCsv(text: string): string[][] {
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n") {
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records.filter((entry) => entry.some((value) => value.trim().length > 0));
}

function toMovie(record: readonly string[]): Movie {
  const at = (index: number): string => record[index] ?? "";
  return {
    title: at(0),
    year: at(1),
    genre: at(2),
    summary: at(3),
    poster: at(4),
    imdbId: at(5),
    imdbRating: at(6),
    runtime: at(7),
    language: at(8),
    trailer: at(9),
  };
}

/** Decode a CSV payload into structured movie rows. */
export function decodeMovieCsv(text: string): MovieCsvResult {
  const records = parseCsv(text);
  if (records.length === 0) {
    return { raw: text, rows: [] };
  }
  const first = records[0] ?? [];
  const hasHeader = first.some((value) => /imdb/i.test(value) || /title/i.test(value));
  const body = hasHeader ? records.slice(1) : records;
  return { raw: text, rows: body.map(toMovie) };
}

/**
 * Typed client for the Hydra Movies API.
 *
 * @example
 * const client = new OrchidClient();
 * const { rows } = await client.getMovieByImdbId("tt0111161");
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

  /** `GET /current-Movie-Data.csv&imdb_id={IMDBid}` — movie by unique IMDB identifier. */
  async getMovieByImdbId(
    imdbId: string,
    options: RequestOptions = {}
  ): Promise<MovieCsvResult> {
    const path = fillPath("/current-Movie-Data.csv&imdb_id={IMDBid}", { IMDBid: imdbId });
    const text = await this.request("GET", path, options);
    return decodeMovieCsv(text);
  }

  /** `GET /current-Movie-Data.csv&movie_year={MovieYear}` — movies by release year. */
  async getMovieByYear(
    movieYear: string,
    options: RequestOptions = {}
  ): Promise<MovieCsvResult> {
    const path = fillPath("/current-Movie-Data.csv&movie_year={MovieYear}", {
      MovieYear: movieYear,
    });
    const text = await this.request("GET", path, options);
    return decodeMovieCsv(text);
  }

  private async request(method: string, path: string, options: RequestOptions): Promise<string> {
    const url = this.buildUrl(path);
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
        headers.set("Accept", "text/csv, application/json");
        if (!headers.has("User-Agent")) {
          headers.set("User-Agent", "orchid-hydramovies-sdk/0.0.1");
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
