/**
 * Zero-dependency TypeScript SDK for the Channel 4 Programmes API
 * (`apisguru-apis-channel4.com-1.0.0-swagger`).
 *
 * Every operation of the OpenAPI document is exposed as a typed method backed
 * by pure Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Route paths live once in a table which generates the manifest and installs
 * the typed methods, so the bundle carries each literal a single time.
 *
 * Caller supplied values are treated as hostile: path segments, query values,
 * header names/values and parameter keys are validated before they can
 * influence the request URL, the outgoing headers or the credential state.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Platform alias understood by the Channel 4 API (`platform` query parameter). */
export type Platform =
  | "c4"
  | "ps3"
  | "yv"
  | "ios"
  | "fm"
  | "p06"
  | "ctv"
  | "freesat"
  | "android"
  | "samsung";

/** Channel code used by EPG and category filters. */
export type Channel = "c4" | "f4" | "e4" | "m4" | "4m" | "4s";

/** Query parameters shared by every feed operation. */
export interface FeedParams {
  /** The platform to use for the query. Alias `client`. */
  platform?: Platform;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Raw Atom document returned by the Channel 4 API. */
export interface AtomDocument {
  /** HTTP status code of the response. */
  readonly status: number;
  /** `Content-Type` header of the response. */
  readonly contentType: string;
  /** Raw Atom XML payload. */
  readonly body: string;
}

/** Resolves the API key, potentially asynchronously (for example after a refresh). */
export type ApiKeyProvider = () => Promise<string | undefined>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `apikey` query parameter. */
  apiKey?: string;
  /** Async API key source; concurrent requests share a single in-flight resolution. */
  apiKeyProvider?: ApiKeyProvider;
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
  /** Caller cancellation signal forwarded to the request. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Query parameters accepted by every operation. */
type Base = { platform?: Platform };
/** A page selector. */
type Paged = { pageno: number };
/** A category filter. */
type Category = Base & { category: string };
/** A channel filter. */
type ChannelParam = { channel: Channel };
/** A brand web-safe title. */
type Brand = Base & { "brand-web-safe-title": string };
/** A series number. */
type Series = { series_number: string };
/** An episode number. */
type Episode = { episode_number: string };
/** A broadcast date triple. */
type BroadcastDate = Base & { yyyy: string; mm: string; dd: string };

const DEFAULT_BASE_URL = "http://channel4.com/pmlsd";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const REDACTED = "[REDACTED]";
const MAX_PARAM_LENGTH = 2048;

/** Keys that can mutate an object prototype when assigned or merged. */
const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token grammar for header names. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Percent-encoded traversal primitives. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Placeholder syntax of the OpenAPI path templates. */
const TEMPLATE = /\{([^{}]+)\}/g;

const TOKEN_PATTERNS: readonly RegExp[] = [
  /([?&](?:apikey|api_key|access_token|refresh_token|token)=)[^&\s"']+/gi,
  /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Remove credentials from a message before it can reach a log or an error.
 *
 * Known secret values are erased verbatim and well-known token shapes
 * (`apikey=`, `access_token=`, `Bearer ...`) are masked.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  for (const pattern of TOKEN_PATTERNS) {
    out = out.replace(pattern, `$1${REDACTED}`);
  }
  return out;
}

/**
 * Validate a header name/value pair.
 *
 * Rejects non-token names and any value containing CR, LF or other control
 * characters so a caller cannot smuggle an extra header into the request.
 */
function assertHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/**
 * Validate a value that will become a single path segment.
 *
 * Separators, traversal sequences (raw or percent-encoded), null bytes and
 * control characters are all rejected before percent-encoding happens.
 */
function assertSafeSegment(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (/[/\\]/.test(value)) {
    throw new Error(`Path separator rejected in path parameter: ${name}`);
  }
  if (value.includes("..")) {
    throw new Error(`Path traversal rejected in path parameter: ${name}`);
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Encoded path traversal rejected in path parameter: ${name}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  return value;
}

/** Validate a value that will become a query parameter. */
function assertSafeQueryValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${name}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Query parameter too long: ${name}`);
  }
  return value;
}

/** Own enumerable parameters only, with prototype pollution keys rejected. */
function toParamEntries(params: object): [string, string | number][] {
  const entries: [string, string | number][] = [];
  for (const key of Object.keys(params)) {
    if (FORBIDDEN_KEYS.includes(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    const value: unknown = Reflect.get(params, key);
    if (typeof value === "string") {
      entries.push([key, assertSafeQueryValue(key, value)]);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      entries.push([key, value]);
    }
  }
  return entries;
}

/**
 * The OpenAPI document as a table: `[path, methodName]`.
 *
 * Each templated path is stored exactly once; {@link SDK_ENDPOINTS} and the
 * typed client methods are both derived from it. The operation id of every
 * entry is its method name, so no literal is carried twice.
 */
const ROUTES: readonly (readonly [string, string])[] = [
  ["/4od/episode-list/date/{yyyy}/{mm}/{dd}.atom", "browseByDate"],
  ["/4od/episode-list/popular.atom", "mostPopularEpisodes"],
  ["/4od/recently-added/videos.atom", "clipsCatchUp"],
  ["/atoz.atom", "aToZ"],
  ["/atoz/{start_letter}.atom", "aToZLetter"],
  ["/atoz/{start_letter}/page-{pageno}.atom", "aToZLetterPage"],
  ["/brands/4od.atom", "allBrands4od"],
  ["/brands/4od/page-{pageno}.atom", "allBrands4odPage"],
  ["/brands/4od/popular.atom", "popularBrands4od"],
  ["/brands/4od/popular/page-{pageno}.atom", "popularBrands4odPage"],
  ["/brands/popular.atom", "popularBrands"],
  ["/brands/popular/page-{pageno}.atom", "popularBrandsPage"],
  ["/categories.atom", "categories"],
  ["/categories/{category}.atom", "category"],
  ["/categories/{category}/4od.atom", "category4od"],
  ["/categories/{category}/4od/page-{pageno}.atom", "category4odPage"],
  ["/categories/{category}/4od/popular.atom", "category4odPopular"],
  ["/categories/{category}/4od/popular/page-{pageno}.atom", "category4odPopularPage"],
  ["/categories/{category}/4od/title.atom", "category4odTitle"],
  ["/categories/{category}/4od/title/page-{pageno}.atom", "category4odTitlePage"],
  ["/categories/{category}/channel/{channel}.atom", "categoryChannel"],
  ["/categories/{category}/channel/{channel}/4od.atom", "categoryChannel4od"],
  ["/categories/{category}/channel/{channel}/4od/page-{pageno}.atom", "categoryChannel4odPage"],
  ["/categories/{category}/channel/{channel}/4od/popular.atom", "categoryChannel4odPopular"],
  ["/categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom", "categoryChannel4odPopularPage"],
  ["/categories/{category}/channel/{channel}/4od/title.atom", "categoryChannel4odTitle"],
  ["/categories/{category}/channel/{channel}/4od/title/page-{pageno}.atom", "categoryChannel4odTitlePage"],
  ["/categories/{category}/channel/{channel}/page-{pageno}.atom", "categoryChannelPage"],
  ["/categories/{category}/channel/{channel}/title.atom", "categoryChannelTitle"],
  ["/categories/{category}/channel/{channel}/title/page-{pageno}.atom", "categoryChannelTitlePage"],
  ["/categories/{category}/derived/ad.atom", "categoryAd"],
  ["/categories/{category}/derived/ad/4od.atom", "categoryAd4od"],
  ["/categories/{category}/derived/ad/4od/page-{pageno}.atom", "categoryAd4odPage"],
  ["/categories/{category}/derived/ad/4od/popular.atom", "categoryAd4odPopular"],
  ["/categories/{category}/derived/ad/4od/popular/page-{pageno}.atom", "categoryAd4odPopularPage"],
  ["/categories/{category}/derived/ad/4od/title.atom", "categoryAd4odTitle"],
  ["/categories/{category}/derived/ad/4od/title/page-{pageno}.atom", "categoryAd4odTitlePage"],
  ["/categories/{category}/derived/ad/page-{pageno}.atom", "categoryAdPage"],
  ["/categories/{category}/derived/ad/title.atom", "categoryAdTitle"],
  ["/categories/{category}/derived/ad/title/page-{pageno}.atom", "categoryAdTitlePage"],
  ["/categories/{category}/page-{pageno}.atom", "categoryPage"],
  ["/categories/{category}/popular.atom", "categoryPopular"],
  ["/categories/{category}/popular/page-{pageno}.atom", "categoryPopularPage"],
  ["/categories/{category}/title.atom", "categoryTitle"],
  ["/categories/{category}/title/page-{pageno}.atom", "categoryTitlePage"],
  ["/collections/{collection_name}.atom", "collection"],
  ["/collections/{collection_name}/4od.atom", "collection4od"],
  ["/collections/{collection_name}/flattened.atom", "collectionFlattened"],
  ["/collections/{collection_name}/flattened/4od.atom", "collectionFlattened4od"],
  ["/coming-soon.atom", "comingSoon"],
  ["/coming-soon/{category}.atom", "comingSoonCategory"],
  ["/programme/{programme-id}.atom", "programme"],
  ["/search.atom", "search"],
  ["/search/page-{pageno}.atom", "searchPage"],
  ["/search/{q}.atom", "searchByTerm"],
  ["/search/{q}/page-{pageno}.atom", "searchByTermPage"],
  ["/tv-listings/daily/{yyyy}/{mm}/{dd}.atom", "tvListings"],
  ["/tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom", "tvListingsChannel"],
  ["/{brand-web-safe-title}.atom", "brand"],
  ["/{brand-web-safe-title}/4od.atom", "brand4od"],
  ["/{brand-web-safe-title}/epg.atom", "brandEpg"],
  ["/{brand-web-safe-title}/episode-guide.atom", "brandEpisodeGuide"],
  ["/{brand-web-safe-title}/episode-guide/series-{series_number}.atom", "brandEpisodeGuideSeries"],
  ["/{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom", "brandEpisodeGuideEpisode"],
  ["/{brand-web-safe-title}/videos/all.atom", "brandVideos"],
  ["/{brand-web-safe-title}/videos/series-{series_number}.atom", "brandVideosSeries"],
  ["/{brand-web-safe-title}/videos/series-{series_number}/episode-{episode_number}.atom", "brandVideosEpisode"],
  ["/{brand-web-safe-title}/videos/{clip-asset-id}.atom", "brandClip"],
];

/** Shape of an installed route method. */
type RouteMethod = (params?: object, options?: RequestOptions) => Promise<AtomDocument>;

export class OrchidClient {
  readonly baseUrl: string;
  private apiKey: string | undefined;
  private readonly apiKeyProvider: ApiKeyProvider | undefined;
  private pendingKey: Promise<string | undefined> | null = null;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiKeyProvider = options.apiKeyProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Resolve the API key exactly once per refresh wave.
   *
   * Concurrent callers await the same in-flight promise, so a rotating
   * credential source is never invoked in parallel (no refresh race, no
   * half-applied token). A rejected refresh clears the in-flight slot so the
   * next caller can retry instead of inheriting a poisoned promise.
   */
  private resolveApiKey(): Promise<string | undefined> {
    const provider = this.apiKeyProvider;
    if (!provider) {
      return Promise.resolve(this.apiKey);
    }
    const inFlight = this.pendingKey;
    if (inFlight !== null) {
      return inFlight;
    }
    const pending = provider()
      .then((key) => {
        this.apiKey = key;
        return key;
      })
      .finally(() => {
        this.pendingKey = null;
      });
    this.pendingKey = pending;
    return pending;
  }

  /**
   * Build the absolute URL for a templated OpenAPI path.
   *
   * `{name}` placeholders are filled from `params` (validated then percent
   * encoded); every remaining entry becomes a query parameter. The configured
   * API key is appended as `apikey` when it is not already present. The result
   * is pinned to the configured origin so no parameter can redirect it.
   */
  buildUrl(path: string, params: object = {}, apiKey: string | undefined = this.apiKey): URL {
    const entries = toParamEntries(params);
    const values = new Map<string, string | number>(entries);
    const used = new Set<string>();
    const resolved = path.replace(TEMPLATE, (_match: string, name: string): string => {
      used.add(name);
      const value = values.get(name);
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(assertSafeSegment(name, String(value)));
    });
    const baseUrl = new URL(this.baseUrl.replace(/\/+$/, ""));
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
      throw new Error("Credentials are not allowed in baseUrl");
    }
    const basePath = baseUrl.pathname.replace(/\/+$/, "");
    const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${baseUrl.origin}${basePath}${suffix}`);
    if (url.origin !== baseUrl.origin) {
      throw new Error(`Origin override rejected: ${url.origin}`);
    }
    if (!url.pathname.startsWith(basePath)) {
      throw new Error(`Path escape rejected: ${url.pathname}`);
    }
    for (const [key, value] of entries) {
      if (!used.has(key)) {
        url.searchParams.set(key, String(value));
      }
    }
    if (apiKey !== undefined && !url.searchParams.has("apikey")) {
      url.searchParams.set("apikey", assertSafeQueryValue("apikey", apiKey));
    }
    return url;
  }

  /**
   * Perform a `GET` against a templated OpenAPI path and return the Atom document.
   *
   * A caller supplied `AbortSignal` is honoured before the first attempt and
   * during every attempt; caller cancellation is terminal and never retried,
   * while per-attempt timeouts are retryable like a network failure.
   */
  async request(path: string, params: object = {}, options: RequestOptions = {}): Promise<AtomDocument> {
    const apiKey = await this.resolveApiKey();
    const url = this.buildUrl(path, params, apiKey);
    const secrets: readonly string[] = apiKey === undefined ? [] : [apiKey];
    const callerSignal = options.signal;
    callerSignal?.throwIfAborted();

    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertHeader(key, value);
      headers.set(key, value);
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", "application/atom+xml, application/xml;q=0.9, */*;q=0.8");
    }

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      const cancelled = (): boolean => callerSignal?.aborted === true;
      try {
        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const body = await response.text();
        if (response.ok) {
          return {
            status: response.status,
            contentType: response.headers.get("Content-Type") ?? "application/atom+xml",
            body,
          };
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for GET ${path}`, secrets),
          response.status,
          redactSecrets(body, secrets)
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        const message = error instanceof Error ? error.message : String(error);
        const wrapped = new Error(redactSecrets(message, secrets), { cause: error });
        if (cancelled() || attempt >= this.maxRetries) {
          throw wrapped;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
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

/** Install one table-driven typed method per OpenAPI operation on the prototype. */
const routeMethods = OrchidClient.prototype as unknown as Record<string, RouteMethod>;
for (const [routePath, methodName] of ROUTES) {
  routeMethods[methodName] = function routeMethod(
    this: OrchidClient,
    params?: object,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request(routePath, params ?? {}, options);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

/**
 * Typed client for the Channel 4 Programmes API.
 *
 * Every operation of the OpenAPI document is a method; see {@link SDK_ENDPOINTS}.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.C4_API_KEY });
 * const feed = await client.aToZ({ platform: "c4" });
 */
export interface OrchidClient {
  /** `GET /4od/episode-list/date/{yyyy}/{mm}/{dd}.atom` */
  browseByDate(params: BroadcastDate, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /4od/episode-list/popular.atom` */
  mostPopularEpisodes(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /4od/recently-added/videos.atom` */
  clipsCatchUp(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /atoz.atom` */
  aToZ(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /atoz/{start_letter}.atom` */
  aToZLetter(params: Base & { start_letter: string }, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /atoz/{start_letter}/page-{pageno}.atom` */
  aToZLetterPage(
    params: Base & { start_letter: string } & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /brands/4od.atom` */
  allBrands4od(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /brands/4od/page-{pageno}.atom` */
  allBrands4odPage(params: Base & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /brands/4od/popular.atom` */
  popularBrands4od(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /brands/4od/popular/page-{pageno}.atom` */
  popularBrands4odPage(params: Base & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /brands/popular.atom` */
  popularBrands(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /brands/popular/page-{pageno}.atom` */
  popularBrandsPage(params: Base & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories.atom` */
  categories(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}.atom` */
  category(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/4od.atom` */
  category4od(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/4od/page-{pageno}.atom` */
  category4odPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/4od/popular.atom` */
  category4odPopular(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/4od/popular/page-{pageno}.atom` */
  category4odPopularPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/4od/title.atom` */
  category4odTitle(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/4od/title/page-{pageno}.atom` */
  category4odTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}.atom` */
  categoryChannel(params: Category & ChannelParam, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/4od.atom` */
  categoryChannel4od(
    params: Category & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/4od/page-{pageno}.atom` */
  categoryChannel4odPage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/4od/popular.atom` */
  categoryChannel4odPopular(
    params: Category & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom` */
  categoryChannel4odPopularPage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/4od/title.atom` */
  categoryChannel4odTitle(
    params: Category & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/4od/title/page-{pageno}.atom` */
  categoryChannel4odTitlePage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/page-{pageno}.atom` */
  categoryChannelPage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/title.atom` */
  categoryChannelTitle(
    params: Category & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/channel/{channel}/title/page-{pageno}.atom` */
  categoryChannelTitlePage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad.atom` */
  categoryAd(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/4od.atom` */
  categoryAd4od(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/4od/page-{pageno}.atom` */
  categoryAd4odPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/4od/popular.atom` */
  categoryAd4odPopular(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/4od/popular/page-{pageno}.atom` */
  categoryAd4odPopularPage(
    params: Category & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/4od/title.atom` */
  categoryAd4odTitle(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/4od/title/page-{pageno}.atom` */
  categoryAd4odTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/page-{pageno}.atom` */
  categoryAdPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/title.atom` */
  categoryAdTitle(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/derived/ad/title/page-{pageno}.atom` */
  categoryAdTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/page-{pageno}.atom` */
  categoryPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/popular.atom` */
  categoryPopular(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/popular/page-{pageno}.atom` */
  categoryPopularPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/title.atom` */
  categoryTitle(params: Category, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /categories/{category}/title/page-{pageno}.atom` */
  categoryTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /collections/{collection_name}.atom` */
  collection(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /collections/{collection_name}/4od.atom` */
  collection4od(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /collections/{collection_name}/flattened.atom` */
  collectionFlattened(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /collections/{collection_name}/flattened/4od.atom` */
  collectionFlattened4od(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /coming-soon.atom` */
  comingSoon(params?: Base, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /coming-soon/{category}.atom` */
  comingSoonCategory(
    params: Base & { category: string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /programme/{programme-id}.atom` */
  programme(
    params: Base & { "programme-id": string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /search.atom` */
  search(params: Base & { q: string }, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /search/page-{pageno}.atom` */
  searchPage(params: Base & { q: string } & Paged, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /search/{q}.atom` */
  searchByTerm(params: Base & { q: string }, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /search/{q}/page-{pageno}.atom` */
  searchByTermPage(
    params: Base & { q: string } & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /tv-listings/daily/{yyyy}/{mm}/{dd}.atom` */
  tvListings(params: BroadcastDate, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom` */
  tvListingsChannel(
    params: BroadcastDate & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}.atom` */
  brand(params: Brand, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/4od.atom` */
  brand4od(params: Brand, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/epg.atom` */
  brandEpg(params: Brand, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/episode-guide.atom` */
  brandEpisodeGuide(params: Brand, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/episode-guide/series-{series_number}.atom` */
  brandEpisodeGuideSeries(params: Brand & Series, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom` */
  brandEpisodeGuideEpisode(
    params: Brand & Series & Episode,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/videos/all.atom` */
  brandVideos(params: Brand, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/videos/series-{series_number}.atom` */
  brandVideosSeries(params: Brand & Series, options?: RequestOptions): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/videos/series-{series_number}/episode-{episode_number}.atom` */
  brandVideosEpisode(
    params: Brand & Series & Episode,
    options?: RequestOptions
  ): Promise<AtomDocument>;
  /** `GET /{brand-web-safe-title}/videos/{clip-asset-id}.atom` */
  brandClip(
    params: Brand & { "clip-asset-id": string },
    options?: RequestOptions
  ): Promise<AtomDocument>;
}
