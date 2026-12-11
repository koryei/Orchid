/**
 * Zero-dependency TypeScript SDK for the Zalando Shop API
 * (`apisguru-apis-zalando.com-v1.0-swagger`).
 *
 * Every operation of the OpenAPI document is one row of a small dispatch
 * table: a shared request pipeline turns a row plus its arguments into an
 * HTTP call. Only Web Standards are used (`fetch`, `URL`, `Headers`,
 * `AbortController`), and hostile input is treated as untrusted: path
 * parameters are traversal checked, query keys are prototype-pollution
 * checked, header values are CRLF checked, response bodies are size capped
 * and bearer tokens are never echoed into error messages.
 */
import type { OrchidClientMethods } from "./client-methods";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  PathValue,
  QueryInput,
  RequestOptions,
  TokenProvider,
} from "./types";

export type * from "./types";
export type { OrchidClientMethods } from "./client-methods";

/** One OpenAPI operation: its path template and its operation id. */
export type Row = readonly [path: string, operationId: string];

/** Every operation of the OpenAPI document, in document order. */
export const ROWS: readonly Row[] = [
  ["/article-reviews", "getArticleReviews"],
  ["/article-reviews-summaries", "getArticleReviewsSummaries"],
  ["/article-reviews-summaries/{articleModelId}", "getArticleReviewsSummaryByModelId"],
  ["/article-reviews/{reviewId}", "getArticleReview"],
  ["/articles", "searchArticles"],
  ["/articles/{articleId}", "getArticle"],
  ["/articles/{articleId}/media", "getArticleMedia"],
  ["/articles/{articleId}/reviews", "getArticleReviewsByArticle"],
  ["/articles/{articleId}/reviews-summary", "getArticleReviewsSummary"],
  ["/articles/{articleId}/units", "getArticleUnits"],
  ["/articles/{articleId}/units/{unitId}", "getArticleUnit"],
  ["/brands", "searchBrands"],
  ["/brands/{key}", "getBrand"],
  ["/categories", "searchCategories"],
  ["/categories/{key}", "getCategory"],
  ["/domains", "getDomains"],
  ["/facets", "getFacets"],
  ["/filters", "getFilters"],
  ["/filters/{filterName}", "getFilter"],
  ["/recommendations/{articleIds}", "getRecommendations"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

/** Names of the path parameters of a path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const segment of template.split("/")) {
    if (segment.startsWith("{")) {
      names.push(segment.slice(1, -1));
    }
  }
  return names;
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

/** Error thrown when hostile input is rejected before or after a request. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

type QueryBag = Record<string, QueryInput>;

const BASE_URL = "https://api.zalando.com";
const ACCEPT_LANGUAGE = "en-GB";
const RETRYABLE = [429, 502, 503, 504];
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_PARAM_LENGTH = 2048;
const MAX_SEGMENTS = 64;
const REDACTED = "[REDACTED]";

/** Is the given key a prototype-pollution sink name? */
export function isPollutionKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Decode percent escapes repeatedly (up to three rounds) to defeat double encoding. */
function fullyDecoded(input: string): string {
  let value = input;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(value);
    } catch {
      throw new SecurityError("Malformed percent-encoding in parameter");
    }
    if (next === value) {
      return value;
    }
    value = next;
  }
  return value;
}

/** Reject one path segment that tries to escape its position, after full decoding. */
function assertSegment(part: string): void {
  if (part.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Path parameter too long");
  }
  if (CONTROL_CHARS.test(part)) {
    throw new SecurityError("Control character in path parameter");
  }
  const plain = fullyDecoded(part);
  if (
    plain === "." ||
    plain === ".." ||
    plain.includes("..") ||
    plain.includes("/") ||
    plain.includes("\\") ||
    CONTROL_CHARS.test(plain)
  ) {
    throw new SecurityError("Path traversal blocked");
  }
}

/** Encode one path parameter (`style: simple` arrays joined with commas). */
export function encodePathSegment(value: PathValue): string {
  if (Array.isArray(value)) {
    if (value.length > MAX_SEGMENTS) {
      throw new SecurityError("Too many path parameter values");
    }
    return value
      .map((item) => {
        const raw = String(item);
        assertSegment(raw);
        return encodeURIComponent(raw);
      })
      .join(",");
  }
  const raw = String(value);
  if (raw.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Path parameter too long");
  }
  return raw
    .split("/")
    .map((part) => {
      assertSegment(part);
      return encodeURIComponent(part);
    })
    .join("/");
}

/** Fill a path template with encoded parameter values. */
function fillPath(template: string, values: readonly PathValue[]): string {
  let index = 0;
  return template
    .split("/")
    .map((segment) => (segment.startsWith("{") ? encodePathSegment(values[index++] as PathValue) : segment))
    .join("/");
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Drop prototype-pollution keys from a parsed JSON payload. */
function sanitize<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isPollutionKey(key)) {
        continue;
      }
      clean[key] = sanitize(entry);
    }
    return clean as unknown as T;
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return sanitize(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text.slice(0, 512));
    }
    return text.slice(0, 512);
  }
}

function headerValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new SecurityError("Header value too long");
  }
  return value;
}

function headerName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

/** Remove any secret material from a message before it escapes the SDK. */
function redact(message: string, secrets: readonly string[]): string {
  let safe = message;
  for (const secret of secrets) {
    if (secret.length >= 8) {
      safe = safe.split(secret).join(REDACTED);
    }
  }
  return safe;
}

/** Is this argument a per-call options bag rather than a parameter bag? */
function isOptions(value: unknown): boolean {
  return typeof value === "object" && value !== null && "signal" in value;
}

/**
 * Typed client for the Zalando Shop API.
 *
 * @example
 * const client = new OrchidClient();
 * const article = await client.getArticle("BE824G002-C11");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider?: TokenProvider;
  private tokenInFlight: Promise<string> | null = null;
  private cachedToken: string | null = null;

  constructor(options: ClientOptions = {}) {
    const base = (options.baseUrl ?? BASE_URL).replace(/\/$/, "");
    const parsed = new URL(base);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
    }
    this.baseUrl = base;
    this.origin = parsed.origin;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.getAccessToken;
    const target = this as unknown as Record<string, (...args: readonly unknown[]) => Promise<unknown>>;
    for (const row of ROWS) {
      target[row[1]] = (...args: readonly unknown[]): Promise<unknown> => this.dispatch(row, args);
    }
  }

  /** Run one table row: split path parameters from the parameter and option bags. */
  private dispatch(row: Row, args: readonly unknown[]): Promise<unknown> {
    const count = pathParamNames(row[0]).length;
    let params = args[count];
    let options = args[count + 1] as RequestOptions | undefined;
    if (count === 0 && options === undefined && isOptions(params)) {
      options = params as RequestOptions;
      params = undefined;
    }
    const path = fillPath(row[0], args.slice(0, count) as readonly PathValue[]);
    return this.request("GET", path, (params ?? {}) as QueryBag, options ?? {});
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryBag = {}): URL {
    if (ABSOLUTE_URL.test(path) || path.startsWith("//") || path.includes("\\")) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    const normalized = path.startsWith("/") ? path : `/${path}`;
    for (const part of normalized.split("/")) {
      assertSegment(part);
    }
    const url = new URL(`${this.baseUrl}${normalized}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isPollutionKey(key)) {
        throw new SecurityError("Prototype pollution key blocked");
      }
      this.appendQuery(url.searchParams, key, value);
    }
    return url;
  }

  private appendQuery(params: URLSearchParams, key: string, value: QueryInput): void {
    if (value === undefined || value === null || value === "") {
      return;
    }
    if (!HEADER_NAME.test(key)) {
      throw new SecurityError("Invalid query parameter name");
    }
    if (Array.isArray(value)) {
      const items = value.filter((item) => item !== "").map((item) => String(item));
      if (items.length === 0) {
        return;
      }
      if (key === "sale") {
        params.append(key, items.join(","));
      } else {
        for (const item of items) {
          params.append(key, item);
        }
      }
      return;
    }
    params.append(key, String(value));
  }

  /** Single-flight access token acquisition: concurrent callers share one refresh. */
  private async accessToken(): Promise<string | null> {
    if (!this.tokenProvider) {
      return null;
    }
    if (this.cachedToken !== null) {
      return this.cachedToken;
    }
    if (this.tokenInFlight === null) {
      this.tokenInFlight = this.tokenProvider()
        .then((token) => {
          if (typeof token !== "string" || token.length === 0) {
            throw new SecurityError("Token provider returned an empty token");
          }
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.tokenInFlight = null;
        });
    }
    return this.tokenInFlight;
  }

  /** Invalidate the cached token (e.g. after a 401) so the next call refreshes once. */
  invalidateToken(): void {
    this.cachedToken = null;
  }

  private async readBody(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    const text = await response.text();
    if (text.length > MAX_BODY_BYTES) {
      throw new ApiError("Response body too large", response.status, undefined);
    }
    return text;
  }

  private async request<T>(method: string, path: string, query: QueryBag, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path, query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(headerName(key), headerValue(value));
    }
    headers.set("Accept", "application/json");
    headers.set("Accept-Language", ACCEPT_LANGUAGE);
    const token = await this.accessToken();
    if (token !== null) {
      headers.set("Authorization", headerValue(`Bearer ${token}`));
    }
    const secrets = token === null ? [] : [token];

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const body = parseBody(await this.readBody(response), response.ok);
        if (response.ok) {
          return body as T;
        }
        if (response.status === 401) {
          this.invalidateToken();
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await wait(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`, secrets), response.status, body);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (error instanceof SecurityError) {
          throw new SecurityError(redact(error.message, secrets));
        }
        if (attempt >= this.maxRetries) {
          const message = error instanceof Error ? error.message : "Request failed";
          throw new ApiError(redact(message, secrets), 0, undefined);
        }
        await wait(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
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

/** Generated method surface of {@link OrchidClient}. */
export interface OrchidClient extends OrchidClientMethods {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
