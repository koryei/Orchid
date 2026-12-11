import { ApiError } from "./index";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values accepted for a single query parameter (repeated parameters allowed). */
export type QueryParams = Readonly<
  Record<string, QueryValue | readonly (string | number | boolean)[]>
>;

/** Path parameters keyed by the `{placeholder}` name used in the OpenAPI path. */
export type PathParams = Readonly<Record<string, string | number>>;

/** Constructor options shared by generated clients. */
export interface HttpClientOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  parse?: (response: Response, text: string) => unknown;
}

/** Parsed HTTP response returned by {@link HttpClient.send}. */
export interface ApiResponse<T = unknown> {
  readonly status: number;
  readonly headers: Headers;
  readonly data: T;
}

/** Defaults applied when an option is omitted. */
export const HTTP_DEFAULTS: Readonly<{
  baseUrl: string;
  timeoutMs: number;
  maxRetries: number;
  baseDelayMs: number;
}> = { baseUrl: "", timeoutMs: 30_000, maxRetries: 2, baseDelayMs: 50 };

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;
const FORBIDDEN_SEGMENT = /^(?:\.{1,2}|)$/;

/** Rejects header values carrying CRLF, which would split the header block. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Decodes a response body, preserving non-JSON payloads as text. */
export function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^[[{]/.test(text.trim())) {
    try {
      return JSON.parse(text);
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }
  return text;
}

/**
 * Substitutes `{placeholders}` in an OpenAPI path template.
 *
 * Values are URL-encoded and traversal segments are rejected so a caller
 * supplied value can never escape the endpoint's path prefix.
 */
export function expandPath(template: string, params: PathParams = {}): string {
  return template.replace(PATH_PARAM_PATTERN, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (FORBIDDEN_SEGMENT.test(raw) || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

/** Appends query parameters, repeating array values as the OpenAPI spec allows. */
export function buildQueryString(query: QueryParams = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        search.append(key, String(entry));
      }
    } else {
      search.append(key, String(value));
    }
  }
  return search.toString();
}

/** Joins a base URL with an endpoint path and query string, blocking SSRF. */
export function buildUrl(baseUrl: string, path: string, query?: QueryParams): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of new URLSearchParams(buildQueryString(query))) {
    url.searchParams.append(key, value);
  }
  return url;
}

/** Bounded exponential backoff honouring a `Retry-After` header. */
export function retryDelay(
  retryAfterHeader: string | null,
  attempt: number,
  baseDelayMs: number
): number {
  const retryAfter = Number(retryAfterHeader ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Shared Web-Standards HTTP client with timeout, retry and abort forwarding. */
export class HttpClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: HttpClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? HTTP_DEFAULTS.baseUrl;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
    this.maxRetries = options.maxRetries ?? HTTP_DEFAULTS.maxRetries;
    this.baseDelayMs = options.baseDelayMs ?? HTTP_DEFAULTS.baseDelayMs;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Executes a request and returns only the decoded body. */
  async request<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & { path?: PathParams } = {}
  ): Promise<T> {
    const response = await this.send<T>(method, pathTemplate, options);
    return response.data;
  }

  /** Executes a request and keeps the status code and headers of the response. */
  async send<T = unknown>(
    method: string,
    pathTemplate: string,
    options: RequestOptions & { path?: PathParams } = {}
  ): Promise<ApiResponse<T>> {
    const path = expandPath(pathTemplate, options.path);
    const url = this.buildUrl(path, options.query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(options.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method: upperMethod, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const data = options.parse
          ? options.parse(response, text)
          : parseBody(text, response.headers.get("content-type") ?? "");

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: data as T };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${upperMethod} ${path}`,
          response.status,
          data
        );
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
    throw new Error(`Request failed: ${upperMethod} ${path}`);
  }
}
