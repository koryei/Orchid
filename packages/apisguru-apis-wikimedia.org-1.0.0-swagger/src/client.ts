/**
 * Zero-dependency TypeScript SDK for the Wikimedia REST API
 * (`apisguru-apis-wikimedia.org-1.0.0-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Wikimedia OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/feed/availability", operationId: "getFeedAvailability" },
  { method: "POST", path: "/media/math/check/{type}", operationId: "checkMathFormula" },
  { method: "GET", path: "/media/math/formula/{hash}", operationId: "getMathFormula" },
  { method: "GET", path: "/media/math/render/{format}/{hash}", operationId: "renderMathFormula" },
  {
    method: "GET",
    path: "/metrics/bytes-difference/absolute/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
    operationId: "getBytesDifferenceAbsoluteAggregate",
  },
  {
    method: "GET",
    path: "/metrics/bytes-difference/absolute/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}",
    operationId: "getBytesDifferenceAbsolutePerPage",
  },
  {
    method: "GET",
    path: "/metrics/bytes-difference/net/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
    operationId: "getBytesDifferenceNetAggregate",
  },
  {
    method: "GET",
    path: "/metrics/bytes-difference/net/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}",
    operationId: "getBytesDifferenceNetPerPage",
  },
  {
    method: "GET",
    path: "/metrics/edited-pages/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}",
    operationId: "getEditedPagesAggregate",
  },
  {
    method: "GET",
    path: "/metrics/edited-pages/new/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
    operationId: "getEditedPagesNew",
  },
  {
    method: "GET",
    path: "/metrics/edited-pages/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
    operationId: "getEditedPagesTopByAbsoluteBytesDifference",
  },
  {
    method: "GET",
    path: "/metrics/edited-pages/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
    operationId: "getEditedPagesTopByEdits",
  },
  {
    method: "GET",
    path: "/metrics/edited-pages/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
    operationId: "getEditedPagesTopByNetBytesDifference",
  },
  {
    method: "GET",
    path: "/metrics/editors/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}",
    operationId: "getEditorsAggregate",
  },
  {
    method: "GET",
    path: "/metrics/editors/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
    operationId: "getEditorsTopByAbsoluteBytesDifference",
  },
  {
    method: "GET",
    path: "/metrics/editors/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
    operationId: "getEditorsTopByEdits",
  },
  {
    method: "GET",
    path: "/metrics/editors/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}",
    operationId: "getEditorsTopByNetBytesDifference",
  },
  {
    method: "GET",
    path: "/metrics/edits/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}",
    operationId: "getEditsAggregate",
  },
  {
    method: "GET",
    path: "/metrics/edits/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}",
    operationId: "getEditsPerPage",
  },
  {
    method: "GET",
    path: "/metrics/legacy/pagecounts/aggregate/{project}/{access-site}/{granularity}/{start}/{end}",
    operationId: "getLegacyPagecountsAggregate",
  },
  {
    method: "GET",
    path: "/metrics/pageviews/aggregate/{project}/{access}/{agent}/{granularity}/{start}/{end}",
    operationId: "getPageviewsAggregate",
  },
  {
    method: "GET",
    path: "/metrics/pageviews/per-article/{project}/{access}/{agent}/{article}/{granularity}/{start}/{end}",
    operationId: "getPageviewsPerArticle",
  },
  {
    method: "GET",
    path: "/metrics/pageviews/top-by-country/{project}/{access}/{year}/{month}",
    operationId: "getPageviewsTopByCountry",
  },
  {
    method: "GET",
    path: "/metrics/pageviews/top/{project}/{access}/{year}/{month}/{day}",
    operationId: "getPageviewsTop",
  },
  {
    method: "GET",
    path: "/metrics/registered-users/new/{project}/{granularity}/{start}/{end}",
    operationId: "getRegisteredUsersNew",
  },
  {
    method: "GET",
    path: "/metrics/unique-devices/{project}/{access-site}/{granularity}/{start}/{end}",
    operationId: "getUniqueDevices",
  },
  { method: "POST", path: "/transform/html/from/{from_lang}/to/{to_lang}", operationId: "postTransformHtml" },
  {
    method: "POST",
    path: "/transform/html/from/{from_lang}/to/{to_lang}/{provider}",
    operationId: "postTransformHtmlWithProvider",
  },
  { method: "GET", path: "/transform/list/languagepairs/", operationId: "getTransformLanguagePairs" },
  { method: "GET", path: "/transform/list/pair/{from}/{to}/", operationId: "getTransformPair" },
  { method: "GET", path: "/transform/list/tool/{tool}", operationId: "getTransformTool" },
  { method: "GET", path: "/transform/list/tool/{tool}/{from}", operationId: "getTransformToolFrom" },
  { method: "GET", path: "/transform/list/tool/{tool}/{from}/{to}", operationId: "getTransformToolFromTo" },
  { method: "GET", path: "/transform/word/from/{from_lang}/to/{to_lang}/{word}", operationId: "getTransformWord" },
  {
    method: "GET",
    path: "/transform/word/from/{from_lang}/to/{to_lang}/{word}/{provider}",
    operationId: "getTransformWordWithProvider",
  },
];

/** A JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** A JSON object returned by the API. */
export type JsonObject = { [key: string]: JsonValue };

/** Filter values accepted by the editor-type path parameter. */
export type EditorType = "all-editor-types" | "anonymous" | "group-bot" | "name-bot" | "user";

/** Filter values accepted by the page-type path parameter. */
export type PageType = "all-page-types" | "content" | "non-content";

/** Filter values accepted by the activity-level path parameter. */
export type ActivityLevel = "all-activity-levels" | "1..4-edits" | "5..24-edits" | "25..99-edits" | "100..-edits";

/** Granularity for the analytics endpoints. */
export type Granularity = "daily" | "monthly";

/** Granularity for the pageview/legacy endpoints. */
export type TimeGranularity = "hourly" | "daily" | "monthly";

/** Accessed site filter. */
export type AccessSite = "all-sites" | "desktop-site" | "mobile-site";

/** Access method filter. */
export type AccessMethod = "all-access" | "desktop" | "mobile-app" | "mobile-web";

/** Agent type filter. */
export type AgentType = "all-agents" | "user" | "spider" | "bot";

/** Input format accepted by the math endpoints. */
export type MathInputType = "tex" | "inline-tex" | "chem";

/** Output format accepted by the math render endpoint. */
export type MathRenderFormat = "svg" | "mml" | "png";

/** Tool category for the transform listing endpoints. */
export type TransformTool = "mt" | "dictionary";

/** Machine translation provider identifier. */
export type TranslationProvider = "Apertium" | "Yandex" | "Youdao";

/** Dictionary provider identifier. */
export type DictionaryProvider = "JsonDict" | "Dictd";

/** Rendered formula returned by {@link OrchidClient.renderMathFormula}. */
export interface MathRender {
  readonly status: number;
  readonly contentType: string;
  readonly body: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A freshly minted OAuth access token. */
export interface TokenResponse {
  /** Bearer token value. */
  readonly token: string;
  /** Lifetime in milliseconds; omitted means the token never expires. */
  readonly expiresInMs?: number;
}

/** Anything able to hand out and refresh bearer tokens. */
export interface TokenSourceLike {
  /** Current token, refreshing it first when it is missing or expired. */
  getToken(): Promise<string>;
  /** Refresh after `rejected` was refused by the server; concurrent callers share one refresh. */
  refreshToken(rejected: string): Promise<string>;
}

/** Options for {@link TokenSource}. */
export interface TokenSourceOptions {
  /** Performs the actual OAuth refresh round-trip. */
  readonly refresh: () => Promise<TokenResponse>;
  /** Injectable clock in milliseconds (default `Date.now`). */
  readonly clock?: () => number;
}

/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that observe an expired or rejected token share exactly
 * one refresh round-trip, so a burst of 401s never stampedes the token endpoint.
 */
export class TokenSource implements TokenSourceLike {
  private readonly refreshFn: () => Promise<TokenResponse>;
  private readonly clock: () => number;
  private token: string | null = null;
  private expiresAt = Number.POSITIVE_INFINITY;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: TokenSourceOptions) {
    this.refreshFn = options.refresh;
    this.clock = options.clock ?? Date.now;
  }

  /** Number of real refresh round-trips performed so far. */
  get refreshCount(): number {
    return this.refreshes;
  }

  async getToken(): Promise<string> {
    const current = this.token;
    if (current !== null && this.clock() < this.expiresAt) {
      return current;
    }
    return this.refreshToken(current ?? "");
  }

  async refreshToken(rejected: string): Promise<string> {
    const pending = this.inflight;
    if (pending !== null) {
      return pending;
    }
    const current = this.token;
    if (current !== null && current !== rejected && this.clock() < this.expiresAt) {
      return current;
    }
    const started = this.runRefresh();
    this.inflight = started;
    try {
      return await started;
    } finally {
      if (this.inflight === started) {
        this.inflight = null;
      }
    }
  }

  private async runRefresh(): Promise<string> {
    this.refreshes += 1;
    const response = await this.refreshFn();
    if (response.token.length === 0) {
      throw new Error("OAuth refresh returned an empty token");
    }
    this.token = response.token;
    this.expiresAt =
      response.expiresInMs === undefined ? Number.POSITIVE_INFINITY : this.clock() + response.expiresInMs;
    return response.token;
  }
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** `User-Agent` sent with every request. */
  userAgent?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Upper bound for a single backoff wait in milliseconds (default 2000). */
  maxRetryDelayMs?: number;
  /** Optional bearer-token source used for `Authorization` headers. */
  tokenSource?: TokenSourceLike;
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

/** Error thrown when a request exceeds `timeoutMs` on every attempt. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

const DEFAULT_BASE_URL = "https://wikimedia.org/api/rest_v1";
const DEFAULT_USER_AGENT = "orchid-wikimedia-sdk/0.0.1 (+https://www.mediawiki.org/wiki/REST_API)";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORM_CONTENT_TYPE = "application/x-www-form-urlencoded";

function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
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

function decode(text: string): JsonValue {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

function form(fields: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      params.set(key, value);
    }
  }
  return params.toString();
}

/** URI-encode one path segment so `/`, `?` and `%` survive inside a segment. */
function seg(value: string | number): string {
  return encodeURIComponent(String(value));
}

/** Parse a `Retry-After` header (delta-seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(header: string | null, now: number = Date.now()): number | null {
  if (header === null || header.trim().length === 0) {
    return null;
  }
  const trimmed = header.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0 && /^\d+(?:\.\d+)?$/.test(trimmed)) {
    return seconds * 1000;
  }
  const date = Date.parse(trimmed);
  if (Number.isFinite(date)) {
    return Math.max(date - now, 0);
  }
  return null;
}

/**
 * Typed client for the Wikimedia REST API.
 *
 * @example
 * const client = new OrchidClient();
 * const availability = await client.getFeedAvailability();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly userAgent: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryDelayMs: number;
  private readonly tokenSource: TokenSourceLike | null;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryDelayMs = options.maxRetryDelayMs ?? 2_000;
    this.tokenSource = options.tokenSource ?? null;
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

  /** `GET /feed/availability` - featured feed availability by wiki domain. */
  async getFeedAvailability(options: RequestOptions = {}): Promise<JsonValue> {
    return this.json("GET", "/feed/availability", {}, undefined, options);
  }

  /** `POST /media/math/check/{type}` - check and normalize a TeX formula. */
  async checkMathFormula(
    params: { type: MathInputType; q: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json("POST", `/media/math/check/${seg(params.type)}`, {}, form({ q: params.q }), options);
  }

  /** `GET /media/math/formula/{hash}` - stored formula for a previous check hash. */
  async getMathFormula(params: { hash: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.json("GET", `/media/math/formula/${seg(params.hash)}`, {}, undefined, options);
  }

  /** `GET /media/math/render/{format}/{hash}` - rendered formula (svg, mml or png). */
  async renderMathFormula(
    params: { format: MathRenderFormat; hash: string },
    options: RequestOptions = {}
  ): Promise<MathRender> {
    const result = await this.send(
      "GET",
      `/media/math/render/${seg(params.format)}/${seg(params.hash)}`,
      {},
      undefined,
      options
    );
    return { status: result.status, contentType: result.contentType, body: result.body };
  }

  /** `GET /metrics/bytes-difference/absolute/aggregate/...` */
  async getBytesDifferenceAbsoluteAggregate(
    params: {
      project: string;
      editorType: EditorType;
      pageType: PageType;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/bytes-difference/absolute/aggregate/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/bytes-difference/absolute/per-page/...` */
  async getBytesDifferenceAbsolutePerPage(
    params: {
      project: string;
      pageTitle: string;
      editorType: EditorType;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/bytes-difference/absolute/per-page/${seg(params.project)}/${seg(params.pageTitle)}/${seg(params.editorType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/bytes-difference/net/aggregate/...` */
  async getBytesDifferenceNetAggregate(
    params: {
      project: string;
      editorType: EditorType;
      pageType: PageType;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/bytes-difference/net/aggregate/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/bytes-difference/net/per-page/...` */
  async getBytesDifferenceNetPerPage(
    params: {
      project: string;
      pageTitle: string;
      editorType: EditorType;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/bytes-difference/net/per-page/${seg(params.project)}/${seg(params.pageTitle)}/${seg(params.editorType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edited-pages/aggregate/...` */
  async getEditedPagesAggregate(
    params: {
      project: string;
      editorType: EditorType;
      pageType: PageType;
      activityLevel: ActivityLevel;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edited-pages/aggregate/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.activityLevel)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edited-pages/new/...` */
  async getEditedPagesNew(
    params: { project: string; editorType: EditorType; pageType: PageType; granularity: Granularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edited-pages/new/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edited-pages/top-by-absolute-bytes-difference/...` */
  async getEditedPagesTopByAbsoluteBytesDifference(
    params: { project: string; editorType: EditorType; pageType: PageType; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edited-pages/top-by-absolute-bytes-difference/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edited-pages/top-by-edits/...` */
  async getEditedPagesTopByEdits(
    params: { project: string; editorType: EditorType; pageType: PageType; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edited-pages/top-by-edits/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edited-pages/top-by-net-bytes-difference/...` */
  async getEditedPagesTopByNetBytesDifference(
    params: { project: string; editorType: EditorType; pageType: PageType; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edited-pages/top-by-net-bytes-difference/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/editors/aggregate/...` */
  async getEditorsAggregate(
    params: {
      project: string;
      editorType: EditorType;
      pageType: PageType;
      activityLevel: ActivityLevel;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/editors/aggregate/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.activityLevel)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/editors/top-by-absolute-bytes-difference/...` */
  async getEditorsTopByAbsoluteBytesDifference(
    params: { project: string; editorType: EditorType; pageType: PageType; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/editors/top-by-absolute-bytes-difference/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/editors/top-by-edits/...` */
  async getEditorsTopByEdits(
    params: { project: string; editorType: EditorType; pageType: PageType; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/editors/top-by-edits/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/editors/top-by-net-bytes-difference/...` */
  async getEditorsTopByNetBytesDifference(
    params: { project: string; editorType: EditorType; pageType: PageType; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/editors/top-by-net-bytes-difference/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edits/aggregate/...` */
  async getEditsAggregate(
    params: { project: string; editorType: EditorType; pageType: PageType; granularity: Granularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edits/aggregate/${seg(params.project)}/${seg(params.editorType)}/${seg(params.pageType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/edits/per-page/...` */
  async getEditsPerPage(
    params: { project: string; pageTitle: string; editorType: EditorType; granularity: Granularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/edits/per-page/${seg(params.project)}/${seg(params.pageTitle)}/${seg(params.editorType)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/legacy/pagecounts/aggregate/...` */
  async getLegacyPagecountsAggregate(
    params: { project: string; accessSite: AccessSite; granularity: TimeGranularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/legacy/pagecounts/aggregate/${seg(params.project)}/${seg(params.accessSite)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/pageviews/aggregate/...` */
  async getPageviewsAggregate(
    params: { project: string; access: AccessMethod; agent: AgentType; granularity: TimeGranularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/pageviews/aggregate/${seg(params.project)}/${seg(params.access)}/${seg(params.agent)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/pageviews/per-article/...` */
  async getPageviewsPerArticle(
    params: {
      project: string;
      access: AccessMethod;
      agent: AgentType;
      article: string;
      granularity: Granularity;
      start: string;
      end: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/pageviews/per-article/${seg(params.project)}/${seg(params.access)}/${seg(params.agent)}/${seg(params.article)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/pageviews/top-by-country/...` */
  async getPageviewsTopByCountry(
    params: { project: string; access: AccessMethod; year: string; month: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/pageviews/top-by-country/${seg(params.project)}/${seg(params.access)}/${seg(params.year)}/${seg(params.month)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/pageviews/top/...` */
  async getPageviewsTop(
    params: { project: string; access: AccessMethod; year: string; month: string; day: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/pageviews/top/${seg(params.project)}/${seg(params.access)}/${seg(params.year)}/${seg(params.month)}/${seg(params.day)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/registered-users/new/...` */
  async getRegisteredUsersNew(
    params: { project: string; granularity: Granularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/registered-users/new/${seg(params.project)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /metrics/unique-devices/...` */
  async getUniqueDevices(
    params: { project: string; accessSite: AccessSite; granularity: Granularity; start: string; end: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/metrics/unique-devices/${seg(params.project)}/${seg(params.accessSite)}/${seg(params.granularity)}/${seg(params.start)}/${seg(params.end)}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /transform/html/from/{from_lang}/to/{to_lang}` - machine-translate HTML. */
  async postTransformHtml(
    params: { fromLang: string; toLang: string; html: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "POST",
      `/transform/html/from/${seg(params.fromLang)}/to/${seg(params.toLang)}`,
      {},
      form({ html: params.html }),
      options
    );
  }

  /** `POST /transform/html/from/{from_lang}/to/{to_lang}/{provider}` - translate via a provider. */
  async postTransformHtmlWithProvider(
    params: { fromLang: string; toLang: string; provider: TranslationProvider; html: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "POST",
      `/transform/html/from/${seg(params.fromLang)}/to/${seg(params.toLang)}/${seg(params.provider)}`,
      {},
      form({ html: params.html }),
      options
    );
  }

  /** `GET /transform/list/languagepairs/` - languages supported by the back-end. */
  async getTransformLanguagePairs(options: RequestOptions = {}): Promise<JsonValue> {
    return this.json("GET", "/transform/list/languagepairs/", {}, undefined, options);
  }

  /** `GET /transform/list/pair/{from}/{to}/` - tools available for a language pair. */
  async getTransformPair(params: { from: string; to: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.json("GET", `/transform/list/pair/${seg(params.from)}/${seg(params.to)}/`, {}, undefined, options);
  }

  /** `GET /transform/list/tool/{tool}` - language pairs for a tool category. */
  async getTransformTool(params: { tool: TransformTool }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.json("GET", `/transform/list/tool/${seg(params.tool)}`, {}, undefined, options);
  }

  /** `GET /transform/list/tool/{tool}/{from}` - pairs for a tool category and source language. */
  async getTransformToolFrom(
    params: { tool: TransformTool; from: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json("GET", `/transform/list/tool/${seg(params.tool)}/${seg(params.from)}`, {}, undefined, options);
  }

  /** `GET /transform/list/tool/{tool}/{from}/{to}` - pairs for a tool category and language pair. */
  async getTransformToolFromTo(
    params: { tool: TransformTool; from: string; to: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/transform/list/tool/${seg(params.tool)}/${seg(params.from)}/${seg(params.to)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /transform/word/from/{from_lang}/to/{to_lang}/{word}` - dictionary lookup. */
  async getTransformWord(
    params: { fromLang: string; toLang: string; word: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/transform/word/from/${seg(params.fromLang)}/to/${seg(params.toLang)}/${seg(params.word)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /transform/word/from/{from_lang}/to/{to_lang}/{word}/{provider}` - dictionary lookup via provider. */
  async getTransformWordWithProvider(
    params: { fromLang: string; toLang: string; word: string; provider: DictionaryProvider },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.json(
      "GET",
      `/transform/word/from/${seg(params.fromLang)}/to/${seg(params.toLang)}/${seg(params.word)}/${seg(params.provider)}`,
      {},
      undefined,
      options
    );
  }

  private async json(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
    options: RequestOptions
  ): Promise<JsonValue> {
    const result = await this.send(method, path, query, body, options);
    return decode(result.body);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
    options: RequestOptions
  ): Promise<{ status: number; headers: Headers; body: string; contentType: string }> {
    const url = this.buildUrl(path, query);
    let attempt = 0;
    let refreshUsed = false;

    for (;;) {
      if (options.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      let usedToken: string | null = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json, application/problem+json, */*");
        headers.set("User-Agent", sanitizeHeaderValue(this.userAgent));
        if (body !== undefined) {
          headers.set("Content-Type", FORM_CONTENT_TYPE);
        }
        if (this.tokenSource !== null) {
          usedToken = await this.tokenSource.getToken();
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(usedToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return {
            status: response.status,
            headers: response.headers,
            body: text,
            contentType: response.headers.get("Content-Type") ?? "",
          };
        }

        if (response.status === 401 && this.tokenSource !== null && usedToken !== null && !refreshUsed) {
          refreshUsed = true;
          await this.tokenSource.refreshToken(usedToken);
          continue;
        }

        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const delay = this.retryDelay(response, attempt);
          attempt += 1;
          await sleep(delay, options.signal);
          continue;
        }

        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw abortError();
        }
        if (attempt >= this.maxRetries) {
          if (timedOut) {
            throw new TimeoutError(this.timeoutMs);
          }
          throw error;
        }
        const backoff = this.baseDelayMs * (attempt + 1);
        attempt += 1;
        await sleep(backoff, options.signal);
        if (timedOut) {
          continue;
        }
        continue;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const parsed = parseRetryAfter(response.headers.get("Retry-After"));
    const delay = parsed === null ? this.baseDelayMs * (attempt + 1) : parsed;
    return Math.min(delay, this.maxRetryDelayMs);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
