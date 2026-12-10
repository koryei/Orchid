import { ENDPOINT_TABLE } from "./endpoints.generated";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (pure Web Standards subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Slug used for the root path when deriving operation ids. */
const ROOT_SLUG = "root";

function pathSlug(path: string): string {
  const slug = path
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
  return slug.length > 0 ? slug : ROOT_SLUG;
}

/**
 * Expand the compact endpoint table (`PATH METHOD METHOD ...` per line) shipped
 * in `endpoints.generated.ts` into the full `SDK_ENDPOINTS` manifest.
 *
 * Operation ids are derived deterministically as `<path-slug>-<method>`, with a
 * numeric suffix on the rare occasion of a collision.
 */
export function parseEndpointTable(table: string): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  const seen = new Map<string, number>();
  for (const rawLine of table.split("\n")) {
    const line = rawLine.trim();
    if (line.length === 0) {
      continue;
    }
    const separator = line.indexOf(" ");
    if (separator <= 0) {
      continue;
    }
    const path = line.slice(0, separator);
    const slug = pathSlug(path);
    for (const method of line.slice(separator + 1).split(" ")) {
      if (method.length === 0) {
        continue;
      }
      const base = `${slug}-${method.toLowerCase()}`;
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      endpoints.push({
        method: method.toUpperCase(),
        path,
        operationId: count === 1 ? base : `${base}-${count}`,
      });
    }
  }
  return endpoints;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseEndpointTable(ENDPOINT_TABLE);

/** Default API root (GitHub.com); GitHub Enterprise Server uses `https://<hostname>/api/v3`. */
export const DEFAULT_BASE_URL = "https://api.github.com";

/** Media type sent when the caller provides no `Accept` header. */
export const DEFAULT_ACCEPT = "application/vnd.github.v3+json";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth/PAT token sent as `Authorization: token <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters; `undefined`, `null` and `""` are dropped. */
  query?: Record<string, QueryValue>;
  /** Per-call headers merged over the client headers. */
  headers?: Record<string, string>;
  /** JSON request body. */
  body?: unknown;
  /** Caller abort signal forwarded to the in-flight request. */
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

function fillPath(template: string, params: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params?.[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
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
 * Typed zero-dependency client for the GitHub REST API, using only
 * `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "https://ghe.example.com/api/v3", token });
 * const repos = await client.get("/orgs/octo-org/repos");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The endpoint manifest of this client. */
  endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** The endpoint manifest entry for a `METHOD path` pair, if documented. */
  endpoint(method: string, path: string): EndpointSpec | undefined {
    const upper = method.toUpperCase();
    return SDK_ENDPOINTS.find((entry) => entry.method === upper && entry.path === path);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** Execute a documented operation and decode its JSON response. */
  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(fillPath(path, options.pathParams), options.query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (!headers.has("Accept")) {
      headers.set("Accept", DEFAULT_ACCEPT);
    }
    if (this.token !== undefined && !headers.has("Authorization")) {
      headers.set("Authorization", `token ${sanitizeHeaderValue(this.token)}`);
    }
    let payload: string | undefined;
    if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
    }

    const upper = method.toUpperCase();
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${upper} ${path}`);
  }

  /** `GET` shortcut over {@link OrchidClient.request}. */
  async get<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", path, options);
  }

  /** `POST` shortcut over {@link OrchidClient.request}. */
  async post<T = unknown>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", path, { ...options, body });
  }

  /** `PATCH` shortcut over {@link OrchidClient.request}. */
  async patch<T = unknown>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PATCH", path, { ...options, body });
  }

  /** `PUT` shortcut over {@link OrchidClient.request}. */
  async put<T = unknown>(path: string, body: unknown, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PUT", path, { ...options, body });
  }

  /** `DELETE` shortcut over {@link OrchidClient.request}. */
  async delete<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("DELETE", path, options);
  }

  /** `GET /` — hypermedia links to the resources of this API. */
  async root(options: RequestOptions = {}): Promise<Record<string, string>> {
    return this.get<Record<string, string>>("/", options);
  }

  /** `GET /meta` — GitHub Enterprise Server meta information. */
  async getMeta(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.get<Record<string, unknown>>("/meta", options);
  }

  /** `GET /emojis` — every emoji available on the instance. */
  async getEmojis(options: RequestOptions = {}): Promise<Record<string, string>> {
    return this.get<Record<string, string>>("/emojis", options);
  }

  /** `GET /rate_limit` — the current rate-limit status. */
  async getRateLimit(options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.get<Record<string, unknown>>("/rate_limit", options);
  }

  /** `GET /orgs/{org}/repos` — repositories of an organization. */
  async listOrgRepos(org: string, options: RequestOptions = {}): Promise<Record<string, unknown>[]> {
    return this.request<Record<string, unknown>[]>("GET", "/orgs/{org}/repos", {
      ...options,
      pathParams: { ...options.pathParams, org },
    });
  }

  /** `GET /repos/{owner}/{repo}` — a single repository. */
  async getRepo(
    owner: string,
    repo: string,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("GET", "/repos/{owner}/{repo}", {
      ...options,
      pathParams: { ...options.pathParams, owner, repo },
    });
  }

  /** `POST /repos/{owner}/{repo}/issues` — create an issue. */
  async createIssue(
    owner: string,
    repo: string,
    body: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>("POST", "/repos/{owner}/{repo}/issues", {
      ...options,
      pathParams: { ...options.pathParams, owner, repo },
      body,
    });
  }

  /** `GET /notifications` — notifications of the authenticated user. */
  async listNotifications(options: RequestOptions = {}): Promise<Record<string, unknown>[]> {
    return this.get<Record<string, unknown>[]>("/notifications", options);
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
