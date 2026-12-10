/**
 * Zero-dependency TypeScript SDK for the Microsoft Cognitive Services
 * Entity Search API (`apisguru-apis-microsoft.com-cognitiveservices-entitysearch-1.0-swagger`).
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
  { method: "GET", path: "/entities", operationId: "Entities_Search" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Safe-search filter applied to the results. */
export type SafeSearch = "Off" | "Moderate" | "Strict";

/** Answer categories that may be requested through `ResponseFilter`. */
export type AnswerType = "Entities" | "Places";

/** Response media type requested through `ResponseFormat`. */
export type ResponseFormat = "Json" | "JsonLd";

/** Attribution rule attached to an entity or place. */
export interface ContractualRule {
  readonly _type?: string;
  readonly targetPropertyName?: string;
  readonly mustBeCloseToContent?: boolean;
  readonly text?: string;
  readonly url?: string;
  readonly licenseNotice?: string;
  readonly license?: Thing;
  readonly optionalForListDisplay?: boolean;
}

/** A media object such as an image. */
export interface MediaObject {
  readonly _type?: string;
  readonly contentUrl?: string;
  readonly hostPageUrl?: string;
  readonly thumbnailUrl?: string;
  readonly height?: number;
  readonly width?: number;
  readonly text?: string;
  readonly provider?: readonly Thing[];
}

/** Presentation hints describing an entity. */
export interface EntityPresentationInfo {
  readonly entityScenario?: "DominantEntity" | "DisambiguationItem" | "ListItem";
  readonly entityTypeDisplayHint?: string;
  readonly entityTypeHints?: readonly string[];
}

/** A postal address. */
export interface PostalAddress {
  readonly _type?: string;
  readonly addressCountry?: string;
  readonly addressLocality?: string;
  readonly addressRegion?: string;
  readonly addressRegionAbbreviation?: string;
  readonly addressSubregion?: string;
  readonly countryIso?: string;
  readonly neighborhood?: string;
  readonly postOfficeBoxNumber?: string;
  readonly postalCode?: string;
  readonly streetAddress?: string;
  readonly text?: string;
}

/** A generic Bing "Thing" result (entity, place, organization, ...). */
export interface Thing {
  readonly _type?: string;
  readonly id?: string;
  readonly bingId?: string;
  readonly name?: string;
  readonly url?: string;
  readonly description?: string;
  readonly webSearchUrl?: string;
  readonly image?: MediaObject;
  readonly thumbnailUrl?: string;
  readonly entityPresentationInfo?: EntityPresentationInfo;
  readonly contractualRules?: readonly ContractualRule[];
  readonly address?: PostalAddress;
  readonly telephone?: string;
  readonly priceRange?: string;
  readonly tagLine?: string;
  readonly isPermanentlyClosed?: boolean;
}

/** The query context Bing used for the request. */
export interface QueryContext {
  readonly originalQuery: string;
  readonly alteredQuery?: string;
  readonly alterationOverrideQuery?: string;
  readonly adultIntent?: boolean;
  readonly askUserForLocation?: boolean;
}

/** The entity answer block. */
export interface Entities {
  readonly _type?: string;
  readonly queryScenario?: string;
  readonly value: readonly Thing[];
  readonly queryContext?: QueryContext;
}

/** The place answer block. */
export interface Places {
  readonly _type?: string;
  readonly value: readonly Thing[];
  readonly queryContext?: QueryContext;
}

/** Successful response of `GET /entities`. */
export interface SearchResponse {
  readonly _type?: string;
  readonly id?: string;
  readonly webSearchUrl?: string;
  readonly entities?: Entities;
  readonly places?: Places;
  readonly queryContext?: QueryContext;
}

/** A single error entry of an error response. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly moreDetails?: string;
  readonly parameter?: string;
  readonly subCode?: string;
  readonly value?: string;
}

/** Error response payload returned for failed requests. */
export interface ErrorResponse {
  readonly _type?: string;
  readonly errors: readonly ErrorDetail[];
}

/** Parameters accepted by {@link OrchidClient.searchEntities}. */
export interface EntitySearchParams {
  /** The user's search term (required by the API). */
  query: string;
  /** Country code; only `us` is supported by this API. */
  countryCode?: string;
  /** Market, for example `en-us`. */
  market?: string;
  /** Answer categories to include in the response. */
  responseFilter?: readonly AnswerType[];
  /** Response media type (`Json` or `JsonLd`). */
  responseFormat?: readonly ResponseFormat[];
  /** Adult content filter. */
  safeSearch?: SafeSearch;
  /** User interface language (ISO 639-1, for example `en`). */
  setLang?: string;
  /** Value of the required `X-BingApis-SDK` header (defaults to `true`). */
  bingApisSdk?: string;
  /** Comma-delimited list of UI languages sent as `Accept-Language`. */
  acceptLanguage?: string;
  /** `Pragma` header value, for example `no-cache`. */
  pragma?: string;
  /** `User-Agent` header value. */
  userAgent?: string;
  /** `X-MSEdge-ClientID` header value. */
  clientId?: string;
  /** `X-MSEdge-ClientIP` header value. */
  clientIp?: string;
  /** `X-Search-Location` header value (`lat:..;long:..;re:..`). */
  location?: string;
  /** Overrides the `Accept` header (`application/json` or `application/ld+json`). */
  accept?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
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

const DEFAULT_BASE_URL = "https://api.cognitive.microsoft.com/bing/v7.0";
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

function joinList(values: readonly string[] | undefined): string | undefined {
  if (values === undefined || values.length === 0) {
    return undefined;
  }
  return values.join(",");
}

/**
 * Typed client for the Microsoft Entity Search API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const response = await client.searchEntities({ query: "tom cruise" });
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

  /** `GET /entities` — entity and place results for a search query. */
  async searchEntities(
    params: EntitySearchParams,
    options: RequestOptions = {}
  ): Promise<SearchResponse> {
    return this.request<SearchResponse>(
      "GET",
      "/entities",
      {
        cc: params.countryCode,
        mkt: params.market,
        q: params.query,
        ResponseFilter: joinList(params.responseFilter),
        ResponseFormat: joinList(params.responseFormat),
        SafeSearch: params.safeSearch,
        SetLang: params.setLang,
      },
      {
        "X-BingApis-SDK": params.bingApisSdk ?? "true",
        Accept: params.accept ?? "application/json",
        "Accept-Language": params.acceptLanguage,
        Pragma: params.pragma,
        "User-Agent": params.userAgent,
        "X-MSEdge-ClientID": params.clientId,
        "X-MSEdge-ClientIP": params.clientIp,
        "X-Search-Location": params.location,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    callHeaders: Record<string, string | undefined>,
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
        for (const [key, value] of Object.entries(callHeaders)) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        if (this.apiKey !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", sanitizeHeaderValue(this.apiKey));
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
