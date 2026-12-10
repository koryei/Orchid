/**
 * Zero-dependency TypeScript SDK for the Google Web Fonts Developer API
 * (`apisguru-apis-googleapis.com-webfonts-v1-openapi`).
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
  { method: "GET", path: "/v1/webfonts", operationId: "webfonts.webfonts.list" },
];

/** Metadata for a variable font axis. */
export interface Axis {
  /** maximum value */
  readonly end?: number;
  /** minimum value */
  readonly start?: number;
  /** tag name. */
  readonly tag?: string;
}

/** Metadata describing a family of fonts. */
export interface Webfont {
  /** Axis for variable fonts. */
  readonly axes?: readonly Axis[];
  /** The category of the font. */
  readonly category?: string;
  /** The name of the font. */
  readonly family?: string;
  /** The font files for each available variant, as a key : value map. */
  readonly files?: Readonly<Record<string, string>>;
  /** This kind represents a webfont object in the webfonts service. */
  readonly kind?: string;
  /** The date (format "yyyy-MM-dd") the font was modified for the last time. */
  readonly lastModified?: string;
  /** Font URL for menu subset. */
  readonly menu?: string;
  /** The scripts supported by the font. */
  readonly subsets?: readonly string[];
  /** The available variants for the font. */
  readonly variants?: readonly string[];
  /** The font version. */
  readonly version?: string;
}

/** Response containing the list of fonts currently served by the Google Fonts API. */
export interface WebfontList {
  /** The list of fonts currently served by the Google Fonts API. */
  readonly items?: readonly Webfont[];
  /** This kind represents a list of webfont objects in the webfonts service. */
  readonly kind?: string;
}

/** Allowed values of the `capability` query parameter. */
export type WebfontCapability = "CAPABILITY_UNSPECIFIED" | "WOFF2" | "VF";

/** Allowed values of the `sort` query parameter. */
export type WebfontSort = "SORT_UNDEFINED" | "ALPHA" | "DATE" | "POPULARITY" | "STYLE" | "TRENDING";

/** Allowed values of the `alt` query parameter. */
export type AltFormat = "json" | "media" | "proto";

/** Parameters of `GET /v1/webfonts`. */
export interface ListWebfontsParams {
  /** Controls the font urls in `Webfont.files`. */
  capability?: readonly WebfontCapability[];
  /** Filters by Webfont.family, using literal match. */
  family?: readonly string[];
  /** Enables sorting of the list. */
  sort?: WebfontSort;
  /** Filters by Webfont.subset, if subset is found in Webfont.subsets. */
  subset?: string;
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Required unless an OAuth 2.0 token is provided. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number | boolean)[];

/** Constructor options for {@link WebfontsClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared in the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://webfonts.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Google Web Fonts Developer API.
 *
 * @example
 * const client = new WebfontsClient();
 * const fonts = await client.listWebfonts({ sort: "ALPHA" });
 */
export class WebfontsClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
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
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
        continue;
      }
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Turn {@link ListWebfontsParams} into the wire query names of the OpenAPI document. */
  listWebfontsQuery(params: ListWebfontsParams = {}): Record<string, QueryValue> {
    return {
      capability: params.capability,
      family: params.family,
      sort: params.sort,
      subset: params.subset,
      "$.xgafv": params.xgafv,
      access_token: params.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
    };
  }

  /** `GET /v1/webfonts` — retrieve the list of fonts served by the Google Fonts API. */
  async listWebfonts(
    params: ListWebfontsParams = {},
    options: RequestOptions = {}
  ): Promise<WebfontList> {
    return this.request<WebfontList>("GET", "/v1/webfonts", {}, this.listWebfontsQuery(params), options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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

/** Convenience factory mirroring `new WebfontsClient(options)`. */
export function createClient(options: ClientOptions = {}): WebfontsClient {
  return new WebfontsClient(options);
}
