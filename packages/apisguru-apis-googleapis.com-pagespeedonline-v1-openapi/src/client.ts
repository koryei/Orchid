/**
 * Zero-dependency TypeScript SDK for the PageSpeed Insights API (v1).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation declared in the OpenAPI document is implemented here and listed in
 * SDK_ENDPOINTS.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One argument of a localized format string. */
export interface FormatArgument {
  /** Type of argument: URL, STRING_LITERAL, INT_LITERAL, BYTES or DURATION. */
  type?: string;
  /** Argument value, as a localized string. */
  value?: string;
}

/** A localized format string plus its arguments. */
export interface FormattedText {
  args?: FormatArgument[];
  /** A localized format string with $N placeholders. */
  format?: string;
}

/** Detailed information about a single URL. */
export interface UrlDetail {
  args?: FormatArgument[];
  format?: string;
}

/** One entry describing a URL inside a URL block. */
export interface UrlBlockEntry {
  details?: UrlDetail[];
  result?: FormattedText;
}

/** A block of URLs sharing a heading. */
export interface UrlBlock {
  header?: FormattedText;
  urls?: UrlBlockEntry[];
}

/** Result of a single PageSpeed rule. */
export interface RuleResult {
  /** Localized name of the rule. */
  localizedRuleName?: string;
  /** Unbounded impact of the suggestions of this rule. */
  ruleImpact?: number;
  urlBlocks?: UrlBlock[];
}

/** Localized PageSpeed results. */
export interface FormattedResults {
  /** Locale of the results, e.g. "en_US". */
  locale?: string;
  /** One entry per PageSpeed rule instantiated and run by the server. */
  ruleResults?: Record<string, RuleResult>;
}

/** Summary statistics for the analyzed page. */
export interface PageStats {
  cssResponseBytes?: string;
  flashResponseBytes?: string;
  htmlResponseBytes?: string;
  imageResponseBytes?: string;
  javascriptResponseBytes?: string;
  numberCssResources?: number;
  numberHosts?: number;
  numberJsResources?: number;
  numberResources?: number;
  numberStaticResources?: number;
  otherResponseBytes?: string;
  textResponseBytes?: string;
  totalRequestBytes?: string;
}

/** Base64-encoded screenshot of the analyzed page. */
export interface Screenshot {
  /** Image data base64 encoded. */
  data?: string;
  /** Height of screenshot in pixels. */
  height?: number;
  /** Mime type of image data, e.g. "image/jpeg". */
  mime_type?: string;
  /** Width of screenshot in pixels. */
  width?: number;
}

/** Version of PageSpeed used to generate the results. */
export interface PageSpeedVersion {
  major?: number;
  minor?: number;
}

/** The PageSpeed analysis result. */
export interface Result {
  /** The captcha verify result. */
  captchaResult?: string;
  formattedResults?: FormattedResults;
  /** Canonicalized and final URL for the document. */
  id?: string;
  /** Rules that were requested but not understood by the server. */
  invalidRules?: string[];
  /** Kind of result. */
  kind?: string;
  pageStats?: PageStats;
  /** Response code for the document. */
  responseCode?: number;
  /** The PageSpeed Score (0-100). */
  score?: number;
  screenshot?: Screenshot;
  /** Title of the page. */
  title?: string;
  version?: PageSpeedVersion;
}

/** Analysis strategy accepted by the API. */
export type Strategy = "desktop" | "mobile";

/** Query parameters for GET /runPagespeed. */
export interface RunPageSpeedQuery {
  /** The URL to fetch and analyze. */
  url: string;
  /** Filter third party resources out before analysis. */
  filter_third_party_resources?: boolean;
  /** The locale used to localize formatted results. */
  locale?: string;
  /** PageSpeed rules to run; all rules run when none are given. */
  rule?: string[];
  /** Include binary data containing a screenshot. */
  screenshot?: boolean;
  /** The analysis strategy to use. */
  strategy?: Strategy;
  /** Data format for the response (only "json" is supported). */
  alt?: "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes. */
  quotaUser?: string;
  /** Deprecated. Please use quotaUser instead. */
  userIp?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/runPagespeed", operationId: "pagespeedonline.pagespeedapi.runpagespeed" },
];

export const DEFAULT_BASE_URL = "https://www.googleapis.com/pagespeedonline/v1";

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

function buildUrl(baseUrl: string, path: string, query: QueryParams, repeated: Record<string, string[]> = {}): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  for (const [key, values] of Object.entries(repeated)) {
    for (const value of values) {
      url.searchParams.append(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function decodeBody(text: string, contentType: string, status: number, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

/**
 * Client for the PageSpeed Insights API.
 *
 * The single documented operation analyzes one URL and returns a score, a list
 * of suggestions and page statistics.
 */
export class PageSpeedClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { query?: QueryParams; repeated?: Record<string, string[]> } = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, opts.query ?? {}, opts.repeated ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [name, value] of Object.entries(this.headers)) {
        headers.set(name, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = decodeBody(text, response.headers.get("Content-Type") ?? "", response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Run PageSpeed analysis on a URL (GET /runPagespeed). */
  runPageSpeed(params: RunPageSpeedQuery): Promise<Result> {
    return this.request<Result>("GET", "/runPagespeed", {
      query: {
        url: params.url,
        filter_third_party_resources: params.filter_third_party_resources,
        locale: params.locale,
        screenshot: params.screenshot,
        strategy: params.strategy,
        alt: params.alt,
        fields: params.fields,
        key: params.key,
        oauth_token: params.oauth_token,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        userIp: params.userIp,
      },
      repeated: params.rule ? { rule: params.rule } : {},
    });
  }
}

export function createClient(options: ClientOptions = {}): PageSpeedClient {
  return new PageSpeedClient(options);
}
