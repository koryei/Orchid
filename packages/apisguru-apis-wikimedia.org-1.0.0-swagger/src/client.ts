/**
 * Zero-dependency TypeScript SDK for the Wikimedia REST API
 * (`apisguru-apis-wikimedia.org-1.0.0-swagger`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one short row of the dispatch table; the typed methods are
 * generated from that table at construction time and one generic request
 * function resolves path parameters, query strings and form bodies.
 */
import {
  MAX_PARAM_LENGTH,
  assertSafeBaseUrl,
  assertSafePathValue,
  redactError,
  sanitizeHeaderValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Compact dispatch row: HTTP method, OpenAPI path template, operation id, form fields. */
type Row = readonly [method: string, path: string, operationId: string, body?: readonly string[]];

const ROWS: readonly Row[] = [
  ["GET", "/feed/availability", "getFeedAvailability"],
  ["POST", "/media/math/check/{type}", "checkMathFormula", ["q"]],
  ["GET", "/media/math/formula/{hash}", "getMathFormula"],
  ["GET", "/media/math/render/{format}/{hash}", "renderMathFormula"],
  ["GET", "/metrics/bytes-difference/absolute/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}", "getBytesDifferenceAbsoluteAggregate"],
  ["GET", "/metrics/bytes-difference/absolute/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}", "getBytesDifferenceAbsolutePerPage"],
  ["GET", "/metrics/bytes-difference/net/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}", "getBytesDifferenceNetAggregate"],
  ["GET", "/metrics/bytes-difference/net/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}", "getBytesDifferenceNetPerPage"],
  ["GET", "/metrics/edited-pages/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}", "getEditedPagesAggregate"],
  ["GET", "/metrics/edited-pages/new/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}", "getEditedPagesNew"],
  ["GET", "/metrics/edited-pages/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}", "getEditedPagesTopByAbsoluteBytesDifference"],
  ["GET", "/metrics/edited-pages/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}", "getEditedPagesTopByEdits"],
  ["GET", "/metrics/edited-pages/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}", "getEditedPagesTopByNetBytesDifference"],
  ["GET", "/metrics/editors/aggregate/{project}/{editor-type}/{page-type}/{activity-level}/{granularity}/{start}/{end}", "getEditorsAggregate"],
  ["GET", "/metrics/editors/top-by-absolute-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}", "getEditorsTopByAbsoluteBytesDifference"],
  ["GET", "/metrics/editors/top-by-edits/{project}/{editor-type}/{page-type}/{year}/{month}/{day}", "getEditorsTopByEdits"],
  ["GET", "/metrics/editors/top-by-net-bytes-difference/{project}/{editor-type}/{page-type}/{year}/{month}/{day}", "getEditorsTopByNetBytesDifference"],
  ["GET", "/metrics/edits/aggregate/{project}/{editor-type}/{page-type}/{granularity}/{start}/{end}", "getEditsAggregate"],
  ["GET", "/metrics/edits/per-page/{project}/{page-title}/{editor-type}/{granularity}/{start}/{end}", "getEditsPerPage"],
  ["GET", "/metrics/legacy/pagecounts/aggregate/{project}/{access-site}/{granularity}/{start}/{end}", "getLegacyPagecountsAggregate"],
  ["GET", "/metrics/pageviews/aggregate/{project}/{access}/{agent}/{granularity}/{start}/{end}", "getPageviewsAggregate"],
  ["GET", "/metrics/pageviews/per-article/{project}/{access}/{agent}/{article}/{granularity}/{start}/{end}", "getPageviewsPerArticle"],
  ["GET", "/metrics/pageviews/top-by-country/{project}/{access}/{year}/{month}", "getPageviewsTopByCountry"],
  ["GET", "/metrics/pageviews/top/{project}/{access}/{year}/{month}/{day}", "getPageviewsTop"],
  ["GET", "/metrics/registered-users/new/{project}/{granularity}/{start}/{end}", "getRegisteredUsersNew"],
  ["GET", "/metrics/unique-devices/{project}/{access-site}/{granularity}/{start}/{end}", "getUniqueDevices"],
  ["POST", "/transform/html/from/{from_lang}/to/{to_lang}", "postTransformHtml", ["html"]],
  ["POST", "/transform/html/from/{from_lang}/to/{to_lang}/{provider}", "postTransformHtmlWithProvider", ["html"]],
  ["GET", "/transform/list/languagepairs/", "getTransformLanguagePairs"],
  ["GET", "/transform/list/pair/{from}/{to}/", "getTransformPair"],
  ["GET", "/transform/list/tool/{tool}", "getTransformTool"],
  ["GET", "/transform/list/tool/{tool}/{from}", "getTransformToolFrom"],
  ["GET", "/transform/list/tool/{tool}/{from}/{to}", "getTransformToolFromTo"],
  ["GET", "/transform/word/from/{from_lang}/to/{to_lang}/{word}", "getTransformWord"],
  ["GET", "/transform/word/from/{from_lang}/to/{to_lang}/{word}/{provider}", "getTransformWordWithProvider"],
];

/** 100% of the operations defined in the Wikimedia OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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
/**
 * Single-flight OAuth token cache.
 *
 * Concurrent callers that observe an expired or rejected token share exactly
 * one refresh round-trip, so a burst of 401s never stampedes the token endpoint.
 * Refresh failures are re-thrown with any bearer value redacted.
 */
export class TokenSource implements TokenSourceLike {
  private readonly mint: () => Promise<TokenResponse>;
  private readonly clock: () => number;
  private token: string | null = null;
  private expiresAt = Number.POSITIVE_INFINITY;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(options: TokenSourceOptions) {
    this.mint = options.refresh;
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
    const secrets = [current, rejected];
    const started = this.mint().then(
      (response) => {
        if (response.token.length === 0) {
          throw new Error("OAuth refresh returned an empty token");
        }
        this.token = response.token;
        this.expiresAt =
          response.expiresInMs === undefined ? Number.POSITIVE_INFINITY : this.clock() + response.expiresInMs;
        return response.token;
      },
      (error: unknown) => {
        throw redactError(error, secrets);
      }
    );
    this.refreshes += 1;
    this.inflight = started;
    try {
      return await started;
    } finally {
      if (this.inflight === started) {
        this.inflight = null;
      }
    }
  }
}

/** Typed surface of the client: one method per OpenAPI operation. */
export interface Api {
  getFeedAvailability(o?: RequestOptions): Promise<JsonValue>;
  checkMathFormula(p: { type: MathInputType; q: string }, o?: RequestOptions): Promise<JsonValue>;
  getMathFormula(p: { hash: string }, o?: RequestOptions): Promise<JsonValue>;
  renderMathFormula(p: { format: MathRenderFormat; hash: string }, o?: RequestOptions): Promise<MathRender>;
  getBytesDifferenceAbsoluteAggregate(p: Metric & Period, o?: RequestOptions): Promise<JsonValue>;
  getBytesDifferenceAbsolutePerPage(p: PerPage & Period, o?: RequestOptions): Promise<JsonValue>;
  getBytesDifferenceNetAggregate(p: Metric & Period, o?: RequestOptions): Promise<JsonValue>;
  getBytesDifferenceNetPerPage(p: PerPage & Period, o?: RequestOptions): Promise<JsonValue>;
  getEditedPagesAggregate(p: Metric & Period & { activityLevel: ActivityLevel }, o?: RequestOptions): Promise<JsonValue>;
  getEditedPagesNew(p: Metric & Period, o?: RequestOptions): Promise<JsonValue>;
  getEditedPagesTopByAbsoluteBytesDifference(p: Top, o?: RequestOptions): Promise<JsonValue>;
  getEditedPagesTopByEdits(p: Top, o?: RequestOptions): Promise<JsonValue>;
  getEditedPagesTopByNetBytesDifference(p: Top, o?: RequestOptions): Promise<JsonValue>;
  getEditorsAggregate(p: Metric & Period & { activityLevel: ActivityLevel }, o?: RequestOptions): Promise<JsonValue>;
  getEditorsTopByAbsoluteBytesDifference(p: Top, o?: RequestOptions): Promise<JsonValue>;
  getEditorsTopByEdits(p: Top, o?: RequestOptions): Promise<JsonValue>;
  getEditorsTopByNetBytesDifference(p: Top, o?: RequestOptions): Promise<JsonValue>;
  getEditsAggregate(p: Metric & Period, o?: RequestOptions): Promise<JsonValue>;
  getEditsPerPage(p: PerPage & Period, o?: RequestOptions): Promise<JsonValue>;
  getLegacyPagecountsAggregate(p: { project: string; accessSite: AccessSite } & TimePeriod, o?: RequestOptions): Promise<JsonValue>;
  getPageviewsAggregate(p: { project: string; access: AccessMethod; agent: AgentType } & TimePeriod, o?: RequestOptions): Promise<JsonValue>;
  getPageviewsPerArticle(p: { project: string; access: AccessMethod; agent: AgentType; article: string } & Period, o?: RequestOptions): Promise<JsonValue>;
  getPageviewsTopByCountry(p: { project: string; access: AccessMethod; year: string; month: string }, o?: RequestOptions): Promise<JsonValue>;
  getPageviewsTop(p: { project: string; access: AccessMethod; year: string; month: string; day: string }, o?: RequestOptions): Promise<JsonValue>;
  getRegisteredUsersNew(p: { project: string } & Period, o?: RequestOptions): Promise<JsonValue>;
  getUniqueDevices(p: { project: string; accessSite: AccessSite } & Period, o?: RequestOptions): Promise<JsonValue>;
  postTransformHtml(p: { fromLang: string; toLang: string; html: string }, o?: RequestOptions): Promise<JsonValue>;
  postTransformHtmlWithProvider(p: { fromLang: string; toLang: string; provider: TranslationProvider; html: string }, o?: RequestOptions): Promise<JsonValue>;
  getTransformLanguagePairs(o?: RequestOptions): Promise<JsonValue>;
  getTransformPair(p: { from: string; to: string }, o?: RequestOptions): Promise<JsonValue>;
  getTransformTool(p: { tool: TransformTool }, o?: RequestOptions): Promise<JsonValue>;
  getTransformToolFrom(p: { tool: TransformTool; from: string }, o?: RequestOptions): Promise<JsonValue>;
  getTransformToolFromTo(p: { tool: TransformTool; from: string; to: string }, o?: RequestOptions): Promise<JsonValue>;
  getTransformWord(p: { fromLang: string; toLang: string; word: string }, o?: RequestOptions): Promise<JsonValue>;
  getTransformWordWithProvider(p: { fromLang: string; toLang: string; word: string; provider: DictionaryProvider }, o?: RequestOptions): Promise<JsonValue>;
}

/** Operation that answers with a rendered document instead of JSON. */
const RENDER = "renderMathFormula";

const BASE = "https://wikimedia.org/api/rest_v1";
const AGENT = "orchid-wikimedia-sdk/0.0.1";
const ACCEPT = "application/json, application/problem+json, */*";
const RETRYABLE = "429 502 503 504";
const FORM = "application/x-www-form-urlencoded";

const BY_ID = new Map<string, Row>(ROWS.map((row) => [row[2], row]));

const SEGMENT = /\{([^}]+)\}/g;

function camel(name: string): string {
  return name.replace(/[-_]([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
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
  try {
    return JSON.parse(text);
  } catch {
    return text.length === 0 ? undefined : text;
  }
}

function decode(text: string): JsonValue {
  try {
    return JSON.parse(text || "null") as JsonValue;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/** Reject an over-long query or form value before it is serialised. */
function assertSaneValue(value: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error("Parameter exceeds the maximum length");
  }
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

/** Path and body parameters keyed by camelCase name. */
type Params = Record<string, unknown>;

/** Raw response returned by the transport layer. */
interface Raw {
  readonly status: number;
  readonly body: string;
  readonly contentType: string;
}

/** Any generated operation method. */
type Method = (p?: Params, o?: RequestOptions) => Promise<JsonValue | MathRender>;

type Period = { granularity: Granularity; start: string; end: string };
type TimePeriod = { granularity: TimeGranularity; start: string; end: string };
type Metric = { project: string; editorType: EditorType; pageType: PageType };
type Top = Metric & { year: string; month: string; day: string };
type PerPage = { project: string; pageTitle: string; editorType: EditorType };

/**
 * Typed client for the Wikimedia REST API.
 *
 * Every operation is one row of the dispatch table; the typed methods are
 * generated from it, and a single generic request function sends them.
 *
 * @example
 * const client = new OrchidClient();
 * const availability = await client.getFeedAvailability();
 */
export class OrchidClient implements Api {
  readonly baseUrl: string;
  private readonly opt: ClientOptions;
  private readonly f: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.opt = options;
    this.f = options.fetch ?? globalThis.fetch;
    const self = this as unknown as Record<string, Method>;
    for (const row of ROWS) {
      const id = row[2];
      const takesParams = row[1].includes("{") || row[3] !== undefined;
      self[id] = (p: Params = {}, o: RequestOptions = {}) => {
        const sent = this.send(id, takesParams ? p : {}, takesParams ? o : (p as RequestOptions));
        return id === RENDER
          ? sent.then((r): MathRender => ({ status: r.status, contentType: r.contentType, body: r.body }))
          : sent.then((r) => decode(r.body));
      };
    }
  }

  declare getFeedAvailability: Api["getFeedAvailability"];
  declare checkMathFormula: Api["checkMathFormula"];
  declare getMathFormula: Api["getMathFormula"];
  declare renderMathFormula: Api["renderMathFormula"];
  declare getBytesDifferenceAbsoluteAggregate: Api["getBytesDifferenceAbsoluteAggregate"];
  declare getBytesDifferenceAbsolutePerPage: Api["getBytesDifferenceAbsolutePerPage"];
  declare getBytesDifferenceNetAggregate: Api["getBytesDifferenceNetAggregate"];
  declare getBytesDifferenceNetPerPage: Api["getBytesDifferenceNetPerPage"];
  declare getEditedPagesAggregate: Api["getEditedPagesAggregate"];
  declare getEditedPagesNew: Api["getEditedPagesNew"];
  declare getEditedPagesTopByAbsoluteBytesDifference: Api["getEditedPagesTopByAbsoluteBytesDifference"];
  declare getEditedPagesTopByEdits: Api["getEditedPagesTopByEdits"];
  declare getEditedPagesTopByNetBytesDifference: Api["getEditedPagesTopByNetBytesDifference"];
  declare getEditorsAggregate: Api["getEditorsAggregate"];
  declare getEditorsTopByAbsoluteBytesDifference: Api["getEditorsTopByAbsoluteBytesDifference"];
  declare getEditorsTopByEdits: Api["getEditorsTopByEdits"];
  declare getEditorsTopByNetBytesDifference: Api["getEditorsTopByNetBytesDifference"];
  declare getEditsAggregate: Api["getEditsAggregate"];
  declare getEditsPerPage: Api["getEditsPerPage"];
  declare getLegacyPagecountsAggregate: Api["getLegacyPagecountsAggregate"];
  declare getPageviewsAggregate: Api["getPageviewsAggregate"];
  declare getPageviewsPerArticle: Api["getPageviewsPerArticle"];
  declare getPageviewsTopByCountry: Api["getPageviewsTopByCountry"];
  declare getPageviewsTop: Api["getPageviewsTop"];
  declare getRegisteredUsersNew: Api["getRegisteredUsersNew"];
  declare getUniqueDevices: Api["getUniqueDevices"];
  declare postTransformHtml: Api["postTransformHtml"];
  declare postTransformHtmlWithProvider: Api["postTransformHtmlWithProvider"];
  declare getTransformLanguagePairs: Api["getTransformLanguagePairs"];
  declare getTransformPair: Api["getTransformPair"];
  declare getTransformTool: Api["getTransformTool"];
  declare getTransformToolFrom: Api["getTransformToolFrom"];
  declare getTransformToolFromTo: Api["getTransformToolFromTo"];
  declare getTransformWord: Api["getTransformWord"];
  declare getTransformWordWithProvider: Api["getTransformWordWithProvider"];

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = assertSafeBaseUrl(base);
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin || url.host !== baseUrl.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        assertSaneValue(text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Execute one table-driven operation and decode its JSON payload. */
  async request(operationId: string, p: Params = {}, o: RequestOptions = {}): Promise<JsonValue> {
    return decode((await this.send(operationId, p, o)).body);
  }

  /** Resolve, send and retry one operation, returning the raw response. */
  private async send(operationId: string, p: Params, o: RequestOptions): Promise<Raw> {
    const row = BY_ID.get(operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const method = row[0];
    const path = row[1].replace(SEGMENT, (_match, name: string) => {
      const value = String(p[camel(name)]);
      assertSafePathValue(value);
      return encodeURIComponent(value);
    });
    let body: string | undefined;
    if (row[3] !== undefined) {
      const form = new URLSearchParams();
      for (const field of row[3]) {
        const value = p[field];
        if (value !== undefined) {
          const text = String(value);
          assertSaneValue(text);
          form.set(field, text);
        }
      }
      body = form.toString();
    }
    const url = this.buildUrl(path);
    const {
      maxRetries = 2,
      baseDelayMs = 50,
      maxRetryDelayMs = 2e3,
      timeoutMs = 15e3,
      tokenSource = null,
      headers: extraHeaders = {},
      userAgent = AGENT,
    } = this.opt;
    const signal = o.signal;

    let attempt = 0;
    let refreshUsed = false;
    let usedToken: string | null = null;

    for (;;) {
      if (signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      usedToken = null;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", ACCEPT);
        headers.set("User-Agent", sanitizeHeaderValue(userAgent));
        if (body !== undefined) {
          headers.set("Content-Type", FORM);
        }
        if (tokenSource !== null) {
          usedToken = await tokenSource.getToken();
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(usedToken)}`);
        }

        const response = await this.f(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return { status: response.status, body: text, contentType: response.headers.get("Content-Type") ?? "" };
        }

        if (response.status === 401 && tokenSource !== null && usedToken !== null && !refreshUsed) {
          refreshUsed = true;
          await tokenSource.refreshToken(usedToken);
          continue;
        }

        if (RETRYABLE.includes(String(response.status)) && attempt < maxRetries) {
          const parsed = parseRetryAfter(response.headers.get("Retry-After"));
          const delay = Math.min(parsed === null ? baseDelayMs * (attempt + 1) : parsed, maxRetryDelayMs);
          attempt += 1;
          await sleep(delay, signal);
          continue;
        }

        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw abortError();
        }
        if (attempt >= maxRetries) {
          if (timedOut) {
            throw new TimeoutError(timeoutMs);
          }
          throw redactError(error, [usedToken]);
        }
        attempt += 1;
        await sleep(baseDelayMs * attempt, signal);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
