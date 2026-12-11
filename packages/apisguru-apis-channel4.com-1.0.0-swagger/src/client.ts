/**
 * Zero-dependency TypeScript SDK for the Channel 4 Programmes API
 * (`apisguru-apis-channel4.com-1.0.0-swagger`).
 *
 * Every operation of the OpenAPI document is exposed as a typed method backed
 * by pure Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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

const DEFAULT_BASE_URL = "http://channel4.com/pmlsd";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const REDACTED = "[REDACTED]";
const MAX_PARAM_LENGTH = 2048;

/** Keys that can mutate an object prototype when assigned or merged. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0/C1 control characters, including CR and LF. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token grammar for header names. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Percent-encoded traversal primitives. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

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
  if (value.includes("/") || value.includes("\\")) {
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
    if (FORBIDDEN_KEYS.has(key)) {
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

/**
 * Typed client for the Channel 4 Programmes API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.C4_API_KEY });
 * const feed = await client.aToZ({ platform: "c4" });
 */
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
   * half-applied token).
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
    const resolved = path.replace(/\{([^{}]+)\}/g, (_match: string, name: string): string => {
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

  /** Perform a `GET` against a templated OpenAPI path and return the Atom document. */
  async request(path: string, params: object = {}, options: RequestOptions = {}): Promise<AtomDocument> {
    const apiKey = await this.resolveApiKey();
    const url = this.buildUrl(path, params, apiKey);
    const secrets: readonly string[] = apiKey === undefined ? [] : [apiKey];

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
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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
        if (attempt >= this.maxRetries) {
          throw wrapped;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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

  /** `GET /4od/episode-list/date/{yyyy}/{mm}/{dd}.atom` */
  browseByDate(params: BroadcastDate, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/4od/episode-list/date/{yyyy}/{mm}/{dd}.atom", params, options);
  }

  /** `GET /4od/episode-list/popular.atom` */
  mostPopularEpisodes(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/4od/episode-list/popular.atom", params, options);
  }

  /** `GET /4od/recently-added/videos.atom` */
  clipsCatchUp(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/4od/recently-added/videos.atom", params, options);
  }

  /** `GET /atoz.atom` */
  aToZ(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/atoz.atom", params, options);
  }

  /** `GET /atoz/{start_letter}.atom` */
  aToZLetter(params: Base & { start_letter: string }, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/atoz/{start_letter}.atom", params, options);
  }

  /** `GET /atoz/{start_letter}/page-{pageno}.atom` */
  aToZLetterPage(
    params: Base & { start_letter: string } & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/atoz/{start_letter}/page-{pageno}.atom", params, options);
  }

  /** `GET /brands/4od.atom` */
  allBrands4od(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/brands/4od.atom", params, options);
  }

  /** `GET /brands/4od/page-{pageno}.atom` */
  allBrands4odPage(params: Base & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/brands/4od/page-{pageno}.atom", params, options);
  }

  /** `GET /brands/4od/popular.atom` */
  popularBrands4od(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/brands/4od/popular.atom", params, options);
  }

  /** `GET /brands/4od/popular/page-{pageno}.atom` */
  popularBrands4odPage(params: Base & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/brands/4od/popular/page-{pageno}.atom", params, options);
  }

  /** `GET /brands/popular.atom` */
  popularBrands(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/brands/popular.atom", params, options);
  }

  /** `GET /brands/popular/page-{pageno}.atom` */
  popularBrandsPage(params: Base & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/brands/popular/page-{pageno}.atom", params, options);
  }

  /** `GET /categories.atom` */
  categories(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories.atom", params, options);
  }

  /** `GET /categories/{category}.atom` */
  category(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}.atom", params, options);
  }

  /** `GET /categories/{category}/4od.atom` */
  category4od(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/4od.atom", params, options);
  }

  /** `GET /categories/{category}/4od/page-{pageno}.atom` */
  category4odPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/4od/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/4od/popular.atom` */
  category4odPopular(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/4od/popular.atom", params, options);
  }

  /** `GET /categories/{category}/4od/popular/page-{pageno}.atom` */
  category4odPopularPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/4od/popular/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/4od/title.atom` */
  category4odTitle(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/4od/title.atom", params, options);
  }

  /** `GET /categories/{category}/4od/title/page-{pageno}.atom` */
  category4odTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/4od/title/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}.atom` */
  categoryChannel(params: Category & ChannelParam, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/4od.atom` */
  categoryChannel4od(params: Category & ChannelParam, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/4od.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/4od/page-{pageno}.atom` */
  categoryChannel4odPage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/4od/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/4od/popular.atom` */
  categoryChannel4odPopular(
    params: Category & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/4od/popular.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom` */
  categoryChannel4odPopularPage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request(
      "/categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom",
      params,
      options
    );
  }

  /** `GET /categories/{category}/channel/{channel}/4od/title.atom` */
  categoryChannel4odTitle(
    params: Category & ChannelParam,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/4od/title.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/4od/title/page-{pageno}.atom` */
  categoryChannel4odTitlePage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/4od/title/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/page-{pageno}.atom` */
  categoryChannelPage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/title.atom` */
  categoryChannelTitle(params: Category & ChannelParam, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/title.atom", params, options);
  }

  /** `GET /categories/{category}/channel/{channel}/title/page-{pageno}.atom` */
  categoryChannelTitlePage(
    params: Category & ChannelParam & Paged,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/categories/{category}/channel/{channel}/title/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad.atom` */
  categoryAd(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/4od.atom` */
  categoryAd4od(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/4od.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/4od/page-{pageno}.atom` */
  categoryAd4odPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/4od/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/4od/popular.atom` */
  categoryAd4odPopular(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/4od/popular.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/4od/popular/page-{pageno}.atom` */
  categoryAd4odPopularPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/4od/popular/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/4od/title.atom` */
  categoryAd4odTitle(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/4od/title.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/4od/title/page-{pageno}.atom` */
  categoryAd4odTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/4od/title/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/page-{pageno}.atom` */
  categoryAdPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/title.atom` */
  categoryAdTitle(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/title.atom", params, options);
  }

  /** `GET /categories/{category}/derived/ad/title/page-{pageno}.atom` */
  categoryAdTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/derived/ad/title/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/page-{pageno}.atom` */
  categoryPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/popular.atom` */
  categoryPopular(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/popular.atom", params, options);
  }

  /** `GET /categories/{category}/popular/page-{pageno}.atom` */
  categoryPopularPage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/popular/page-{pageno}.atom", params, options);
  }

  /** `GET /categories/{category}/title.atom` */
  categoryTitle(params: Category, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/title.atom", params, options);
  }

  /** `GET /categories/{category}/title/page-{pageno}.atom` */
  categoryTitlePage(params: Category & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/categories/{category}/title/page-{pageno}.atom", params, options);
  }

  /** `GET /collections/{collection_name}.atom` */
  collection(params: Base & { collection_name: string }, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/collections/{collection_name}.atom", params, options);
  }

  /** `GET /collections/{collection_name}/4od.atom` */
  collection4od(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/collections/{collection_name}/4od.atom", params, options);
  }

  /** `GET /collections/{collection_name}/flattened.atom` */
  collectionFlattened(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/collections/{collection_name}/flattened.atom", params, options);
  }

  /** `GET /collections/{collection_name}/flattened/4od.atom` */
  collectionFlattened4od(
    params: Base & { collection_name: string },
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/collections/{collection_name}/flattened/4od.atom", params, options);
  }

  /** `GET /coming-soon.atom` */
  comingSoon(params: Base = {}, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/coming-soon.atom", params, options);
  }

  /** `GET /coming-soon/{category}.atom` */
  comingSoonCategory(params: Base & { category: string }, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/coming-soon/{category}.atom", params, options);
  }

  /** `GET /programme/{programme-id}.atom` */
  programme(params: Base & { "programme-id": string }, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/programme/{programme-id}.atom", params, options);
  }

  /** `GET /search.atom` */
  search(params: Base & { q: string }, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/search.atom", params, options);
  }

  /** `GET /search/page-{pageno}.atom` */
  searchPage(params: Base & { q: string } & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/search/page-{pageno}.atom", params, options);
  }

  /** `GET /search/{q}.atom` */
  searchByTerm(params: Base & { q: string }, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/search/{q}.atom", params, options);
  }

  /** `GET /search/{q}/page-{pageno}.atom` */
  searchByTermPage(params: Base & { q: string } & Paged, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/search/{q}/page-{pageno}.atom", params, options);
  }

  /** `GET /tv-listings/daily/{yyyy}/{mm}/{dd}.atom` */
  tvListings(params: BroadcastDate, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/tv-listings/daily/{yyyy}/{mm}/{dd}.atom", params, options);
  }

  /** `GET /tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom` */
  tvListingsChannel(params: BroadcastDate & ChannelParam, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}.atom` */
  brand(params: Brand, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/4od.atom` */
  brand4od(params: Brand, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/4od.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/epg.atom` */
  brandEpg(params: Brand, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/epg.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/episode-guide.atom` */
  brandEpisodeGuide(params: Brand, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/episode-guide.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/episode-guide/series-{series_number}.atom` */
  brandEpisodeGuideSeries(params: Brand & Series, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/episode-guide/series-{series_number}.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom` */
  brandEpisodeGuideEpisode(
    params: Brand & Series & Episode,
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request(
      "/{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom",
      params,
      options
    );
  }

  /** `GET /{brand-web-safe-title}/videos/all.atom` */
  brandVideos(params: Brand, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/videos/all.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/videos/series-{series_number}.atom` */
  brandVideosSeries(params: Brand & Series, options?: RequestOptions): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/videos/series-{series_number}.atom", params, options);
  }

  /** `GET /{brand-web-safe-title}/videos/series-{series_number}/episode-{episode_number}.atom` */
  brandVideosEpisode(params: Brand & Series & Episode, options?: RequestOptions): Promise<AtomDocument> {
    return this.request(
      "/{brand-web-safe-title}/videos/series-{series_number}/episode-{episode_number}.atom",
      params,
      options
    );
  }

  /** `GET /{brand-web-safe-title}/videos/{clip-asset-id}.atom` */
  brandClip(
    params: Brand & { "clip-asset-id": string },
    options?: RequestOptions
  ): Promise<AtomDocument> {
    return this.request("/{brand-web-safe-title}/videos/{clip-asset-id}.atom", params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/4od/episode-list/date/{yyyy}/{mm}/{dd}.atom", operationId: "4oD_Browse_by_Date_Feed" },
  { method: "GET", path: "/4od/episode-list/popular.atom", operationId: "4oD_Most_Popular_Episodes_Feed" },
  { method: "GET", path: "/4od/recently-added/videos.atom", operationId: "4oD_Clips_Catch_Up_Feed" },
  { method: "GET", path: "/atoz.atom", operationId: "A_to_Z_Landing_Feed" },
  { method: "GET", path: "/atoz/{start_letter}.atom", operationId: "A_to_Z_Letter_Feed" },
  { method: "GET", path: "/atoz/{start_letter}/page-{pageno}.atom", operationId: "A_to_Z_Letter_Feed(2)" },
  { method: "GET", path: "/brands/4od.atom", operationId: "4oD_Title_All_Brands_Feed" },
  { method: "GET", path: "/brands/4od/page-{pageno}.atom", operationId: "4oD_Title_All_Brands_Feed(2)" },
  { method: "GET", path: "/brands/4od/popular.atom", operationId: "4oD_Popular_All_Brands_Feed" },
  { method: "GET", path: "/brands/4od/popular/page-{pageno}.atom", operationId: "4oD_Popular_All_Brands_Feed(2)" },
  { method: "GET", path: "/brands/popular.atom", operationId: "Popular_Brands_Feed" },
  { method: "GET", path: "/brands/popular/page-{pageno}.atom", operationId: "Popular_Brands_Feed(2)" },
  { method: "GET", path: "/categories.atom", operationId: "Categories_Landing_Feed" },
  { method: "GET", path: "/categories/{category}.atom", operationId: "All_Programmes_by_TX_Date" },
  { method: "GET", path: "/categories/{category}/4od.atom", operationId: "4oD_Programmes_by_TX_Date" },
  { method: "GET", path: "/categories/{category}/4od/page-{pageno}.atom", operationId: "4oD_Programmes_by_TX_Date(4)" },
  { method: "GET", path: "/categories/{category}/4od/popular.atom", operationId: "Most_Popular_Brands_Feed" },
  { method: "GET", path: "/categories/{category}/4od/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(5)" },
  { method: "GET", path: "/categories/{category}/4od/title.atom", operationId: "4oD_Programmes_by_Title" },
  { method: "GET", path: "/categories/{category}/4od/title/page-{pageno}.atom", operationId: "4oD_Programmes_by_Title(4)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}.atom", operationId: "All_Programmes_by_TX_Date(2)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/4od.atom", operationId: "4oD_Programmes_by_TX_Date(2)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/4od/page-{pageno}.atom", operationId: "4oD_Programmes_by_TX_Date(5)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/4od/popular.atom", operationId: "Most_Popular_Brands_Feed(3)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/4od/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(7)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/4od/title.atom", operationId: "4oD_Programmes_by_Title(2)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/4od/title/page-{pageno}.atom", operationId: "4oD_Programmes_by_Title(5)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/page-{pageno}.atom", operationId: "All_Programmes_by_TX_Date(5)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/title.atom", operationId: "All_Programmes_by_Title(2)" },
  { method: "GET", path: "/categories/{category}/channel/{channel}/title/page-{pageno}.atom", operationId: "All_Programmes_by_Title(5)" },
  { method: "GET", path: "/categories/{category}/derived/ad.atom", operationId: "All_Programmes_by_TX_Date(3)" },
  { method: "GET", path: "/categories/{category}/derived/ad/4od.atom", operationId: "4oD_Programmes_by_TX_Date(3)" },
  { method: "GET", path: "/categories/{category}/derived/ad/4od/page-{pageno}.atom", operationId: "4oD_Programmes_by_TX_Date(6)" },
  { method: "GET", path: "/categories/{category}/derived/ad/4od/popular.atom", operationId: "Most_Popular_Brands_Feed(4)" },
  { method: "GET", path: "/categories/{category}/derived/ad/4od/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(8)" },
  { method: "GET", path: "/categories/{category}/derived/ad/4od/title.atom", operationId: "4oD_Programmes_by_Title(3)" },
  { method: "GET", path: "/categories/{category}/derived/ad/4od/title/page-{pageno}.atom", operationId: "4oD_Programmes_by_Title(6)" },
  { method: "GET", path: "/categories/{category}/derived/ad/page-{pageno}.atom", operationId: "All_Programmes_by_TX_Date(6)" },
  { method: "GET", path: "/categories/{category}/derived/ad/title.atom", operationId: "All_Programmes_by_Title(3)" },
  { method: "GET", path: "/categories/{category}/derived/ad/title/page-{pageno}.atom", operationId: "All_Programmes_by_Title(6)" },
  { method: "GET", path: "/categories/{category}/page-{pageno}.atom", operationId: "All_Programmes_by_TX_Date(4)" },
  { method: "GET", path: "/categories/{category}/popular.atom", operationId: "Most_Popular_Brands_Feed(2)" },
  { method: "GET", path: "/categories/{category}/popular/page-{pageno}.atom", operationId: "Most_Popular_Brands_Feed(6)" },
  { method: "GET", path: "/categories/{category}/title.atom", operationId: "All_Programmes_by_Title" },
  { method: "GET", path: "/categories/{category}/title/page-{pageno}.atom", operationId: "All_Programmes_by_Title(4)" },
  { method: "GET", path: "/collections/{collection_name}.atom", operationId: "Collections_Feed(2)" },
  { method: "GET", path: "/collections/{collection_name}/4od.atom", operationId: "Collections_Feed" },
  { method: "GET", path: "/collections/{collection_name}/flattened.atom", operationId: "Flattened_Collection_Feed(2)" },
  { method: "GET", path: "/collections/{collection_name}/flattened/4od.atom", operationId: "Flattened_Collection_Feed" },
  { method: "GET", path: "/coming-soon.atom", operationId: "Coming_Soon_feed" },
  { method: "GET", path: "/coming-soon/{category}.atom", operationId: "Coming_Soon_feed(2)" },
  { method: "GET", path: "/programme/{programme-id}.atom", operationId: "Programme_Feed" },
  { method: "GET", path: "/search.atom", operationId: "Search_Feed" },
  { method: "GET", path: "/search/page-{pageno}.atom", operationId: "Search_Feed(3)" },
  { method: "GET", path: "/search/{q}.atom", operationId: "Search_Feed(2)" },
  { method: "GET", path: "/search/{q}/page-{pageno}.atom", operationId: "Search_Feed(4)" },
  { method: "GET", path: "/tv-listings/daily/{yyyy}/{mm}/{dd}.atom", operationId: "TV_Listings_Feed" },
  { method: "GET", path: "/tv-listings/daily/{yyyy}/{mm}/{dd}/{channel}.atom", operationId: "TV_Listings_Feed(2)" },
  { method: "GET", path: "/{brand-web-safe-title}.atom", operationId: "Hub_Feed" },
  { method: "GET", path: "/{brand-web-safe-title}/4od.atom", operationId: "4oD_Feed" },
  { method: "GET", path: "/{brand-web-safe-title}/epg.atom", operationId: "Brand_EPG_Atom_Feed" },
  { method: "GET", path: "/{brand-web-safe-title}/episode-guide.atom", operationId: "Episode_Guide_Feed_Series_Landing" },
  { method: "GET", path: "/{brand-web-safe-title}/episode-guide/series-{series_number}.atom", operationId: "Episode_Guide_Feed_Series_Detail" },
  { method: "GET", path: "/{brand-web-safe-title}/episode-guide/series-{series_number}/episode-{episode_number}.atom", operationId: "Episode_Guide_Feed_Episode_Detail" },
  { method: "GET", path: "/{brand-web-safe-title}/videos/all.atom", operationId: "Clips_Landing_Feed_Brand_Series_and_Episode_Levels" },
  { method: "GET", path: "/{brand-web-safe-title}/videos/series-{series_number}.atom", operationId: "Clips_Landing_Feed_Brand_Series_and_Episode_Levels(2)" },
  { method: "GET", path: "/{brand-web-safe-title}/videos/series-{series_number}/episode-{episode_number}.atom", operationId: "Clips_Landing_Feed_Brand_Series_and_Episode_Levels(3)" },
  { method: "GET", path: "/{brand-web-safe-title}/videos/{clip-asset-id}.atom", operationId: "Clip_Detail_Atom_Feed" },
];
