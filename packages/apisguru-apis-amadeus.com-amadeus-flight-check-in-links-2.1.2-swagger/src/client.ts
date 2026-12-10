/**
 * Zero-dependency TypeScript SDK for the Amadeus Flight Check-in Links API
 * (`apisguru-apis-amadeus.com-amadeus-flight-check-in-links-2.1.2-swagger`).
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
  { method: "GET", path: "/reference-data/urls/checkin-links", operationId: "getCheckinURLs" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Channel supported by a check-in URL. */
export type CheckinChannel = "Mobile" | "Web" | "All";

/** Descriptive metadata for one templated URL parameter (`{PNR}`, `{LAST}`, ...). */
export interface CheckinParameter {
  readonly description?: string;
  readonly format?: string;
  readonly type: string;
}

/** A single check-in link resource. */
export interface CheckinLink {
  readonly channel: CheckinChannel;
  readonly href: string;
  readonly id: string;
  readonly parameters?: Readonly<Record<string, CheckinParameter>>;
  readonly type: string;
}

/** Pagination / navigation links of a collection. */
export interface CollectionLinks {
  readonly first?: string;
  readonly last?: string;
  readonly next?: string;
  readonly previous?: string;
  readonly self?: string;
  readonly up?: string;
}

/** Collection envelope metadata. */
export interface CollectionMeta {
  readonly count?: number;
  readonly links?: CollectionLinks;
}

/** Source reference of an API issue. */
export interface IssueSource {
  readonly example?: string;
  readonly parameter?: string;
  readonly pointer?: string;
}

/** An error or warning reported by the API. */
export interface Issue {
  readonly code?: number;
  readonly detail?: string;
  readonly source?: IssueSource;
  readonly status?: number;
  readonly title?: string;
}

/** Successful `GET /reference-data/urls/checkin-links` payload. */
export interface CheckinLinksResponse {
  readonly data: readonly CheckinLink[];
  readonly meta?: CollectionMeta;
  readonly warnings?: readonly Issue[];
}

/** Error payload shared by the 400 and 500 responses. */
export interface CheckinLinksErrorResponse {
  readonly errors: readonly Issue[];
}

/** Parameters accepted by {@link OrchidClient.getCheckinURLs}. */
export interface CheckinLinksParams {
  /** Airline code following IATA or ICAO standard, e.g. `1X`, `AF`, `BA` or `ESY`. */
  airlineCode: string;
  /** Language code such as `EN` or `en-GB` (default `en-GB`). */
  language?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

const DEFAULT_BASE_URL = "https://test.api.amadeus.com/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const AIRLINE_CODE_PATTERN = /^(?:[A-Z]{3}|[A-Z]{2}|[0-9][A-Z]|[A-Z][0-9])$/;
const LANGUAGE_PATTERN = /^[a-zA-Z]{2}(?:-[a-zA-Z]{2})?$/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertAirlineCode(code: string): string {
  if (!AIRLINE_CODE_PATTERN.test(code)) {
    throw new Error(`Invalid airlineCode "${code}": expected IATA/ICAO code such as BA, AF or ESY`);
  }
  return code;
}

function assertLanguage(language: string): string {
  if (!LANGUAGE_PATTERN.test(language)) {
    throw new Error(`Invalid language "${language}": expected EN or en-GB`);
  }
  return language;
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

/**
 * Typed client for the Amadeus Flight Check-in Links API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AMADEUS_TOKEN });
 * const links = await client.getCheckinURLs({ airlineCode: "BA", language: "en-GB" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
   * `GET /reference-data/urls/checkin-links` — check-in URLs for an airline,
   * optionally localised with a language code.
   */
  async getCheckinURLs(
    params: CheckinLinksParams,
    options: RequestOptions = {}
  ): Promise<CheckinLinksResponse> {
    const airlineCode = assertAirlineCode(params.airlineCode);
    const language = params.language === undefined ? undefined : assertLanguage(params.language);
    return this.request<CheckinLinksResponse>(
      "GET",
      "/reference-data/urls/checkin-links",
      { airlineCode, language },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        headers.set("Accept", "application/vnd.amadeus+json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
