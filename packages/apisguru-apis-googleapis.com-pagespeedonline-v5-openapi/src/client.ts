/**
 * Zero-dependency TypeScript SDK for the PageSpeed Insights API v5
 * (`apisguru-apis-googleapis.com-pagespeedonline-v5-openapi`).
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
    path: "/pagespeedonline/v5/runPagespeed",
    operationId: "pagespeedonline.pagespeedapi.runpagespeed",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Lighthouse category selector accepted by `GET /runPagespeed`. */
export type LighthouseCategory =
  | "CATEGORY_UNSPECIFIED"
  | "ACCESSIBILITY"
  | "BEST_PRACTICES"
  | "PERFORMANCE"
  | "PWA"
  | "SEO";

/** Analysis strategy accepted by `GET /runPagespeed`. */
export type AnalysisStrategy = "STRATEGY_UNSPECIFIED" | "DESKTOP" | "MOBILE";

/** A CrUX distribution bucket. */
export interface Bucket {
  readonly min?: number;
  readonly max?: number;
  readonly proportion?: number;
}

/** A CrUX metric for a single metric and form factor. */
export interface UserPageLoadMetricV5 {
  readonly category?: string;
  readonly distributions?: readonly Bucket[];
  readonly formFactor?: string;
  readonly median?: number;
  readonly metricId?: string;
  readonly percentile?: number;
}

/** The CrUX loading experience object. */
export interface PagespeedApiLoadingExperienceV5 {
  readonly id?: string;
  readonly initial_url?: string;
  readonly metrics?: Record<string, UserPageLoadMetricV5>;
  readonly origin_fallback?: boolean;
  readonly overall_category?: string;
}

/** A Lighthouse audit reference. */
export interface AuditRefs {
  readonly acronym?: string;
  readonly group?: string;
  readonly id?: string;
  readonly relevantAudits?: readonly string[];
  readonly weight?: number;
}

/** A Lighthouse category. */
export interface LighthouseCategoryV5 {
  readonly auditRefs?: readonly AuditRefs[];
  readonly description?: string;
  readonly id?: string;
  readonly manualDescription?: string;
  readonly score?: unknown;
  readonly title?: string;
}

/** The categories in a Lighthouse run. */
export interface Categories {
  readonly accessibility?: LighthouseCategoryV5;
  readonly "best-practices"?: LighthouseCategoryV5;
  readonly performance?: LighthouseCategoryV5;
  readonly pwa?: LighthouseCategoryV5;
  readonly seo?: LighthouseCategoryV5;
}

/** An audit's result object in a Lighthouse result. */
export interface LighthouseAuditResultV5 {
  readonly description?: string;
  readonly details?: Record<string, unknown>;
  readonly displayValue?: string;
  readonly errorMessage?: string;
  readonly explanation?: string;
  readonly id?: string;
  readonly numericUnit?: string;
  readonly numericValue?: number;
  readonly score?: unknown;
  readonly scoreDisplayMode?: string;
  readonly title?: string;
  readonly warnings?: unknown;
}

/** Lighthouse configuration settings. */
export interface ConfigSettings {
  readonly channel?: string;
  readonly emulatedFormFactor?: string;
  readonly formFactor?: string;
  readonly locale?: string;
  readonly onlyCategories?: unknown;
}

/** Environment configuration for a Lighthouse run. */
export interface Environment {
  readonly benchmarkIndex?: number;
  readonly credits?: Record<string, string>;
  readonly hostUserAgent?: string;
  readonly networkUserAgent?: string;
}

/** Internationalization data for the LHR. */
export interface I18n {
  readonly rendererFormattedStrings?: RendererFormattedStrings;
}

/** Formatted strings used by the Lighthouse renderer. */
export interface RendererFormattedStrings {
  readonly [key: string]: string | undefined;
}

/** An entity classification entry. */
export interface LhrEntity {
  readonly category?: string;
  readonly homepage?: string;
  readonly isFirstParty?: boolean;
  readonly isUnrecognized?: boolean;
  readonly name?: string;
  readonly origins?: readonly string[];
}

/** A category group. */
export interface CategoryGroupV5 {
  readonly description?: string;
  readonly title?: string;
}

/** A runtime error reported by Lighthouse. */
export interface RuntimeError {
  readonly code?: string;
  readonly message?: string;
}

/** Stack Pack advice. */
export interface StackPack {
  readonly descriptions?: Record<string, string>;
  readonly iconDataURL?: string;
  readonly id?: string;
  readonly title?: string;
}

/** Performance timing data for a Lighthouse run. */
export interface Timing {
  readonly total?: number;
}

/** The Lighthouse result object. */
export interface LighthouseResultV5 {
  readonly audits?: Record<string, LighthouseAuditResultV5>;
  readonly categories?: Categories;
  readonly categoryGroups?: Record<string, CategoryGroupV5>;
  readonly configSettings?: ConfigSettings;
  readonly entities?: readonly LhrEntity[];
  readonly environment?: Environment;
  readonly fetchTime?: string;
  readonly finalDisplayedUrl?: string;
  readonly finalUrl?: string;
  readonly fullPageScreenshot?: unknown;
  readonly i18n?: I18n;
  readonly lighthouseVersion?: string;
  readonly mainDocumentUrl?: string;
  readonly requestedUrl?: string;
  readonly runWarnings?: readonly unknown[];
  readonly runtimeError?: RuntimeError;
  readonly stackPacks?: readonly StackPack[];
  readonly timing?: Timing;
  readonly userAgent?: string;
}

/** The PageSpeed version object. */
export interface PagespeedVersion {
  readonly major?: string;
  readonly minor?: string;
}

/** The PageSpeed API response object. */
export interface PagespeedApiPagespeedResponseV5 {
  readonly analysisUTCTimestamp?: string;
  readonly captchaResult?: string;
  readonly id?: string;
  readonly kind?: string;
  readonly lighthouseResult?: LighthouseResultV5;
  readonly loadingExperience?: PagespeedApiLoadingExperienceV5;
  readonly originLoadingExperience?: PagespeedApiLoadingExperienceV5;
  readonly version?: PagespeedVersion;
}

/** Parameters accepted by {@link OrchidClient.runPagespeed}. */
export interface RunPagespeedParams {
  /** Required. The URL to fetch and analyze. */
  url: string;
  /** The captcha token passed when filling out a captcha. */
  captchaToken?: string;
  /** Lighthouse categories to run; defaults to PERFORMANCE only. */
  category?: LighthouseCategory | readonly LighthouseCategory[];
  /** The locale used to localize formatted results. */
  locale?: string;
  /** The analysis strategy (desktop or mobile). */
  strategy?: AnalysisStrategy;
  /** Campaign name for analytics. */
  utmCampaign?: string;
  /** Campaign source for analytics. */
  utmSource?: string;
  /** OAuth access token (alternative to the API key). */
  accessToken?: string;
  /** API key; required unless an OAuth 2.0 token is provided. */
  key?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket identifier (max 40 characters). */
  quotaUser?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Upload protocol for media uploads. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media uploads. */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://pagespeedonline.googleapis.com";
const RUN_PAGESPEED_PATH = "/pagespeedonline/v5/runPagespeed";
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

function joinCategories(
  category: LighthouseCategory | readonly LighthouseCategory[] | undefined
): string | undefined {
  if (category === undefined) {
    return undefined;
  }
  if (typeof category === "string") {
    return category;
  }
  return category.length === 0 ? undefined : category.join(",");
}

/**
 * Typed client for the PageSpeed Insights API v5.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const report = await client.runPagespeed({ url: "https://example.com" });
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

  /** `GET /pagespeedonline/v5/runPagespeed` — run a PageSpeed analysis on a URL. */
  async runPagespeed(
    params: RunPagespeedParams,
    options: RequestOptions = {}
  ): Promise<PagespeedApiPagespeedResponseV5> {
    return this.request<PagespeedApiPagespeedResponseV5>(
      "GET",
      RUN_PAGESPEED_PATH,
      {
        url: params.url,
        captchaToken: params.captchaToken,
        category: joinCategories(params.category),
        locale: params.locale,
        strategy: params.strategy,
        utm_campaign: params.utmCampaign,
        utm_source: params.utmSource,
        access_token: params.accessToken,
        key: params.key ?? this.apiKey,
        alt: params.alt,
        fields: params.fields,
        callback: params.callback,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        "$.xgafv": params.xgafv,
        oauth_token: params.oauthToken,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
      },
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
