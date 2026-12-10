/**
 * Zero-dependency TypeScript SDK for the PageSpeed Insights API (v4).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type { QueryScalar, QueryValue } from "./query";

export type { QueryScalar, QueryValue };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A JSON object as returned by the PageSpeed Insights API. */
export type JsonObject = Record<string, unknown>;

/** The analysis strategy used for a PageSpeed run. */
export type PageSpeedStrategy = "desktop" | "mobile";

/** Constructor options for {@link PageSpeedClient}. */
export interface ClientOptions {
  /** API root; defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth 2.0 token sent as the `oauth_token` query parameter. */
  oauthToken?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Query parameters accepted by `GET /runPagespeed`. */
export interface RunPageSpeedQuery {
  /** The URL to fetch and analyze. */
  url: string;
  /** Indicates if third party resources should be filtered out. */
  filterThirdPartyResources?: boolean;
  /** The locale used to localize formatted results. */
  locale?: string;
  /** A PageSpeed rule to run; if none are given, all rules are run. */
  rule?: readonly string[];
  /** Indicates if binary data containing a screenshot should be included. */
  screenshot?: boolean;
  /** Indicates if binary data containing snapshot images should be included. */
  snapshots?: boolean;
  /** The analysis strategy (desktop or mobile) to use; desktop is the default. */
  strategy?: PageSpeedStrategy;
  /** Campaign name for analytics. */
  utmCampaign?: string;
  /** Campaign source for analytics. */
  utmSource?: string;
  /** Data format for the response (the API only supports `json`). */
  alt?: "json";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated in favour of `quotaUser`. */
  userIp?: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Extra query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

/** A screen rectangle in CSS pixels. */
export interface PageSpeedRect {
  height?: number;
  left?: number;
  top?: number;
  width?: number;
}

/** One argument of a localized format string. */
export interface PageSpeedFormatArgument {
  key?: string;
  rects?: PageSpeedRect[];
  secondary_rects?: PageSpeedRect[];
  type?: string;
  value?: string;
}

/** A localized format string with `{{FOO}}` placeholders. */
export interface PageSpeedFormatString {
  args?: PageSpeedFormatArgument[];
  format?: string;
}

/** One URL entry inside a url block. */
export interface PageSpeedUrlBlockUrl {
  details?: PageSpeedFormatString[];
  result?: PageSpeedFormatString;
}

/** A block of URLs with an optional heading. */
export interface PageSpeedUrlBlock {
  header?: PageSpeedFormatString;
  urls?: PageSpeedUrlBlockUrl[];
}

/** One formatted rule result. */
export interface PageSpeedRuleResult {
  beta?: boolean;
  groups?: string[];
  localizedRuleName?: string;
  ruleImpact?: number;
  summary?: PageSpeedFormatString;
  urlBlocks?: PageSpeedUrlBlock[];
}

/** Localized PageSpeed results. */
export interface PageSpeedFormattedResults {
  locale?: string;
  ruleResults?: Record<string, PageSpeedRuleResult>;
}

/** Base64-encoded image returned by the API. */
export interface PageSpeedImage {
  data?: string;
  height?: number;
  key?: string;
  mime_type?: string;
  page_rect?: PageSpeedRect;
  width?: number;
}

/** One entry of the loading-experience metrics map. */
export interface PageSpeedMetric {
  category?: string;
  distributions?: { max?: number; min?: number; proportion?: number }[];
  median?: number;
}

/** Metrics of end users' page loading experience. */
export interface PageSpeedLoadingExperience {
  id?: string;
  initial_url?: string;
  metrics?: Record<string, PageSpeedMetric>;
  overall_category?: string;
}

/** Summary statistics for the analyzed page. */
export interface PageSpeedStats {
  cms?: string;
  cssResponseBytes?: string;
  flashResponseBytes?: string;
  htmlResponseBytes?: string;
  imageResponseBytes?: string;
  javascriptResponseBytes?: string;
  numRenderBlockingRoundTrips?: number;
  numTotalRoundTrips?: number;
  numberCssResources?: number;
  numberHosts?: number;
  numberJsResources?: number;
  numberResources?: number;
  numberRobotedResources?: number;
  numberStaticResources?: number;
  numberTransientFetchFailureResources?: number;
  otherResponseBytes?: string;
  overTheWireResponseBytes?: string;
  robotedUrls?: string[];
  textResponseBytes?: string;
  totalRequestBytes?: string;
  transientFetchFailureUrls?: string[];
}

/** One rule group score. */
export interface PageSpeedRuleGroup {
  pass?: boolean;
  score?: number;
}

/** Response of `GET /runPagespeed`. */
export interface PageSpeedResponse {
  captchaResult?: string;
  formattedResults?: PageSpeedFormattedResults;
  id?: string;
  invalidRules?: string[];
  kind?: string;
  loadingExperience?: PageSpeedLoadingExperience;
  pageStats?: PageSpeedStats;
  responseCode?: number;
  ruleGroups?: Record<string, PageSpeedRuleGroup>;
  screenshot?: PageSpeedImage;
  snapshots?: PageSpeedImage[];
  title?: string;
  version?: { major?: number; minor?: number };
}

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://www.googleapis.com/pagespeedonline/v4";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/runPagespeed",
    operationId: "pagespeedonline.pagespeedapi.runpagespeed",
  },
];

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|[/\\]|%2e|%2f|[\u0000-\u001f\u007f])/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the PageSpeed Insights API (v4).
 *
 * @example
 * const client = new PageSpeedClient({ apiKey });
 * const report = await client.runPageSpeed({ url: "https://example.com" });
 */
export class PageSpeedClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly oauthToken: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.oauthToken = options.oauthToken;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Credentials injected into every request as query parameters. */
  private credentialQuery(): Record<string, QueryValue> {
    return { key: this.apiKey, oauth_token: this.oauthToken };
  }

  /** Execute any operation of the API by id with query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: { ...this.credentialQuery(), ...params.query },
      body: params.body,
      signal: params.signal,
    });
  }

  /** `GET /runPagespeed` (`pagespeedonline.pagespeedapi.runpagespeed`). */
  runPageSpeed(input: RunPageSpeedQuery, options: RequestOptions = {}): Promise<PageSpeedResponse> {
    if (input.url.length === 0) {
      throw new Error("runPageSpeed requires a non-empty url");
    }
    if (input.strategy !== undefined && input.strategy !== "desktop" && input.strategy !== "mobile") {
      throw new Error(`Unsupported strategy: ${String(input.strategy)}`);
    }
    return this.call<PageSpeedResponse>("pagespeedonline.pagespeedapi.runpagespeed", {
      query: {
        url: input.url,
        filter_third_party_resources: input.filterThirdPartyResources,
        locale: input.locale,
        rule: input.rule,
        screenshot: input.screenshot,
        snapshots: input.snapshots,
        strategy: input.strategy,
        utm_campaign: input.utmCampaign,
        utm_source: input.utmSource,
        alt: input.alt,
        fields: input.fields,
        prettyPrint: input.prettyPrint,
        quotaUser: input.quotaUser,
        userIp: input.userIp,
        ...options.query,
      },
      body: options.body,
      signal: options.signal,
    });
  }

  /** Low-level request helper used by {@link call} and typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

/** Convenience factory mirroring `new PageSpeedClient(options)`. */
export function createClient(options: ClientOptions = {}): PageSpeedClient {
  return new PageSpeedClient(options);
}
