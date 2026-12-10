/**
 * Zero-dependency TypeScript SDK for the GitHub Enterprise Server REST API
 * (`apisguru-apis-github.com-ghes-2.18-1.1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS };
export type { EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters keyed by name; arrays are repeated as the same key. */
export type QueryInput = Record<string, QueryValue | readonly QueryValue[]>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.github.com`. For GHES use `https://HOSTNAME/api/v3`. */
  baseUrl?: string;
  /** Personal access token sent as `Authorization: token <token>`. */
  token?: string;
  /** Default `Accept` media type (GitHub previews are requested per call). */
  accept?: string;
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

/** Per-call options for {@link OrchidClient.request}. */
export interface RequestOptions {
  /** Values substituted into `{name}` segments of the endpoint path. */
  pathParams?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: QueryInput;
  /** JSON request body (serialized automatically). */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** `Accept` media type for this call only. */
  accept?: string;
  /** Caller abort signal, forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed JSON payloads. */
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

const DEFAULT_BASE_URL = "https://api.github.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function asArray(value: QueryValue | readonly QueryValue[]): readonly QueryValue[] {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean" ||
    value === null ||
    value === undefined
  ) {
    return [value];
  }
  return value;
}

function fillPath(path: string, params: Record<string, string | number> | undefined): string {
  return path.replace(PATH_PARAM, (_match: string, name: string): string => {
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    const raw = String(value);
    if (raw === "." || raw === ".." || raw.includes("/") || raw.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${name}`);
    }
    return encodeURIComponent(raw);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      if (ok) {
        throw new ApiError("Malformed JSON response", 200, text);
      }
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the GitHub Enterprise Server REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GITHUB_TOKEN });
 * const repo = await client.getRepository("octocat", "Hello-World");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly accept: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.accept = options.accept ?? "application/vnd.github.v3+json";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path, expanding `{param}` segments. */
  buildUrl(path: string, pathParams?: Record<string, string | number>, query?: QueryInput): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = fillPath(path, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      for (const item of asArray(value)) {
        if (item !== undefined && item !== null && item !== "") {
          url.searchParams.append(key, String(item));
        }
      }
    }
    return url;
  }

  /** Perform any of the 100% covered OpenAPI operations and decode the response. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url.toString(), {
          method,
          headers: this.buildHeaders(options.headers, options.accept, payload !== undefined),
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);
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

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }

  /** `GET /` - hypermedia links to resources accessible in the REST API. */
  getRoot(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/", options);
  }

  /** `GET /meta` - GitHub Enterprise Server meta information. */
  getMeta(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/meta", options);
  }

  /** `GET /rate_limit` - current rate limit status. */
  getRateLimit(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/rate_limit", options);
  }

  /** `GET /octocat` - the octocat as ASCII art. */
  getOctocat(speech?: string, options: RequestOptions = {}): Promise<string> {
    return this.request("GET", "/octocat", { ...options, query: { ...options.query, s: speech } });
  }

  /** `GET /users/{username}` - a single user. */
  getUser(username: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/users/{username}", { ...options, pathParams: { username } });
  }

  /** `GET /repos/{owner}/{repo}` - a single repository. */
  getRepository(owner: string, repo: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.request("GET", "/repos/{owner}/{repo}", { ...options, pathParams: { owner, repo } });
  }

  /** `GET /repos/{owner}/{repo}/issues` - issues of a repository. */
  listRepositoryIssues(
    owner: string,
    repo: string,
    query: QueryInput = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>[]> {
    return this.request("GET", "/repos/{owner}/{repo}/issues", {
      ...options,
      pathParams: { owner, repo },
      query,
    });
  }

  /** `GET /user/repos` - repositories of the authenticated user. */
  listAuthenticatedUserRepositories(
    query: QueryInput = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>[]> {
    return this.request("GET", "/user/repos", { ...options, query });
  }

  private buildHeaders(
    extra: Record<string, string> | undefined,
    accept: string | undefined,
    hasBody: boolean
  ): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries({ ...this.headers, ...extra })) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", sanitizeHeaderValue(accept ?? this.accept));
    headers.set("User-Agent", "orchid-sdk");
    if (this.token !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`token ${this.token}`));
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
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
