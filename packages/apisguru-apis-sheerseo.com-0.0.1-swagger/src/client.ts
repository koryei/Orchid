/**
 * Zero-dependency TypeScript SDK for the SheerSEO API
 * (`apisguru-apis-sheerseo.com-0.0.1-swagger`).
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
  { method: "POST", path: "/rank-collect", operationId: "rankCollect" },
  { method: "POST", path: "/rank-submit", operationId: "rankSubmit" },
  { method: "POST", path: "/serp-collect", operationId: "serpCollect" },
  { method: "POST", path: "/serp-submit", operationId: "serpSubmit" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Country/language combination supported by the legacy API. */
export type LocalizationCode =
  | "us"
  | "uk"
  | "au"
  | "br"
  | "be_dutch"
  | "be_french"
  | "ca"
  | "de"
  | "es"
  | "ie"
  | "il"
  | "nl"
  | "sg"
  | "za"
  | "it"
  | "is"
  | "ch"
  | "fr"
  | "se"
  | "at"
  | "dk"
  | "nz"
  | "gr"
  | "no"
  | "in"
  | "ms"
  | "pl"
  | "hk"
  | "id"
  | "ru"
  | "ae"
  | "fi"
  | "pt"
  | "mx"
  | "tr"
  | "cl"
  | "jp"
  | "ar";

/** Every localization code accepted by the API, in spec order. */
export const LOCALIZATION_CODES: readonly LocalizationCode[] = [
  "us",
  "uk",
  "au",
  "br",
  "be_dutch",
  "be_french",
  "ca",
  "de",
  "es",
  "ie",
  "il",
  "nl",
  "sg",
  "za",
  "it",
  "is",
  "ch",
  "fr",
  "se",
  "at",
  "dk",
  "nz",
  "gr",
  "no",
  "in",
  "ms",
  "pl",
  "hk",
  "id",
  "ru",
  "ae",
  "fi",
  "pt",
  "mx",
  "tr",
  "cl",
  "jp",
  "ar",
];

/** Search engine selector: `google`, `bing` or `google_mobile`. */
export type SearchEngine = "google" | "bing" | "google_mobile";

/** Job priority; `high` costs double credits. */
export type Priority = "low" | "high";

/** Task processing status. */
export type TaskStatus = "ok" | "invalid";

/** Task readiness indicator (serialized as a string by the legacy API). */
export type ReadyFlag = "true" | "false";

/** A keyword rank job submitted to `POST /rank-submit`. */
export interface KeywordJobRank {
  keyword: string;
  localization_code: LocalizationCode;
  domain?: string;
  localization_zip?: string;
  search_engine?: SearchEngine;
}

/** A keyword SERP job submitted to `POST /serp-submit`. */
export interface KeywordJobSerp {
  keyword: string;
  localization_code: LocalizationCode;
  localization_zip?: string;
  search_engine?: SearchEngine;
}

/** Body of `POST /rank-collect` and `POST /serp-collect`. */
export interface CollectRequest {
  task_ids: string[];
}

/** Body of `POST /rank-submit`. */
export interface RankSubmitRequest {
  tasks: KeywordJobRank[];
  priority?: Priority;
}

/** Body of `POST /serp-submit`. */
export interface SerpSubmitRequest {
  tasks: KeywordJobSerp[];
  priority?: Priority;
}

/** Task descriptor echoed back by the submit endpoints. */
export interface KeywordTask {
  keyword: string;
  localization_code: LocalizationCode;
  task_id?: string;
  localization_zip?: string;
  search_engine?: SearchEngine;
  status?: TaskStatus;
}

/** Shared shape of `rank-submit` and `serp-submit` responses. */
export interface SubmitResponse {
  response_code: number;
  tasks?: KeywordTask[];
  error_message?: string;
}

/** Response of `POST /rank-submit`. */
export type RankSubmitResponse = SubmitResponse;

/** Response of `POST /serp-submit`. */
export type SerpSubmitResponse = SubmitResponse;

/** One collected rank result (nested under `task_id` by the legacy API). */
export interface RankCollectResult {
  error_message?: string;
  keyword?: string;
  local_pack_rank?: number;
  localization_code?: LocalizationCode;
  localization_zip?: string;
  rank?: number;
  ready?: ReadyFlag;
  search_engine?: SearchEngine;
  status?: TaskStatus;
}

/** A single entry of `rankCollectResponse.tasks`. */
export interface RankCollectTask {
  task_id?: RankCollectResult;
}

/** Response of `POST /rank-collect`. */
export interface RankCollectResponse {
  tasks?: RankCollectTask[];
}

/** One organic SERP result. */
export interface OrganicResult {
  rank?: string;
  url?: string;
}

/** One collected SERP result (nested under `task_id` by the legacy API). */
export interface SerpCollectResult {
  error_message?: string;
  keyword?: string;
  localization_code?: LocalizationCode;
  localization_zip?: string;
  num_results?: number;
  organic_results?: OrganicResult[];
  ready?: ReadyFlag;
  search_engine?: string;
  status?: TaskStatus;
}

/** A single entry of `serpCollectResponse.tasks`. */
export interface SerpCollectTask {
  task_id?: SerpCollectResult;
}

/** Response of `POST /serp-collect`. */
export interface SerpCollectResponse {
  tasks?: SerpCollectTask[];
}

/** Error envelope returned for 400/404/503 responses. */
export interface ErrorResponse {
  error_message: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `apiKey` query parameter. */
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

const DEFAULT_BASE_URL = "https://www.sheerseo.com/seo/api";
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

/**
 * Typed client for the SheerSEO rank/SERP API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const submitted = await client.rankSubmit({ tasks: [{ keyword: "seo", localization_code: "us" }] });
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

  /** `POST /rank-collect` — collect finished keyword rank results by task id. */
  async rankCollect(body: CollectRequest, options: RequestOptions = {}): Promise<RankCollectResponse> {
    return this.request<RankCollectResponse>("POST", "/rank-collect", body, options);
  }

  /** `POST /rank-submit` — submit up to 1000 keyword rank jobs. */
  async rankSubmit(body: RankSubmitRequest, options: RequestOptions = {}): Promise<RankSubmitResponse> {
    return this.request<RankSubmitResponse>("POST", "/rank-submit", body, options);
  }

  /** `POST /serp-collect` — collect finished SERP results by task id. */
  async serpCollect(body: CollectRequest, options: RequestOptions = {}): Promise<SerpCollectResponse> {
    return this.request<SerpCollectResponse>("POST", "/serp-collect", body, options);
  }

  /** `POST /serp-submit` — submit up to 1000 keyword SERP jobs. */
  async serpSubmit(body: SerpSubmitRequest, options: RequestOptions = {}): Promise<SerpSubmitResponse> {
    return this.request<SerpSubmitResponse>("POST", "/serp-submit", body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { apiKey: this.apiKey });
    const payload = JSON.stringify(body);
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
        headers.set("Content-Type", "application/json; charset=utf-8");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
