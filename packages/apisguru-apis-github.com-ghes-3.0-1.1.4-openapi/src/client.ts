/**
 * Zero-dependency TypeScript SDK for the GitHub v3 REST API
 * (`apisguru-apis-github.com-ghes-3.0-1.1.4-openapi`).
 *
 * The client is built exclusively on Web Standards: `fetch`, `URL`, `Headers`
 * and `AbortController`. Every operation of the OpenAPI document is described
 * by {@link SDK_ENDPOINTS} and can be invoked through
 * {@link GithubClient.request}.
 */
import { ROUTE_MANIFEST } from "./routes";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | readonly (string | number)[]
  | null
  | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Derive a stable, unique operation id from an HTTP method and a path. */
function toOperationId(method: string, path: string): string {
  const segments =
    path === "/"
      ? ["root"]
      : path
          .split("/")
          .filter((segment) => segment.length > 0)
          .map((segment) => segment.replace(/[{}]/g, ""));
  return `${method.toLowerCase()}-${segments.join("-")}`;
}

/**
 * Parse a compact route manifest (`<path> <METHOD>[,<METHOD>...]` per line)
 * into endpoint descriptors.
 */
export function parseRouteManifest(manifest: string): EndpointSpec[] {
  const endpoints: EndpointSpec[] = [];
  for (const line of manifest.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.length === 0) continue;
    const separator = trimmed.indexOf(" ");
    if (separator <= 0) continue;
    const path = trimmed.slice(0, separator);
    for (const rawMethod of trimmed.slice(separator + 1).split(",")) {
      const method = rawMethod.trim().toUpperCase();
      if (method.length === 0) continue;
      endpoints.push({ method, path, operationId: toOperationId(method, path) });
    }
  }
  return endpoints;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = parseRouteManifest(ROUTE_MANIFEST);

/** Lookup table keyed by `${METHOD} ${path}`. */
const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint])
);

/** Find an endpoint descriptor by HTTP method and path template. */
export function findEndpoint(method: string, path: string): EndpointSpec | undefined {
  return ENDPOINT_INDEX.get(`${method.toUpperCase()} ${path}`);
}

/** Constructor options for {@link GithubClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.github.com`. */
  baseUrl?: string;
  /** Personal access token / installation token sent as `Authorization`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for throttling, gateway errors and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
  /** API media type sent in the `Accept` header (default `application/vnd.github+json`). */
  accept?: string;
}

/** Per-call options for {@link GithubClient.request}. */
export interface RequestOptions {
  /** Values substituted into `{placeholders}` of the path template. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters; arrays are appended repeatedly. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal, forwarded to the request. */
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

const DEFAULT_BASE_URL = "https://api.github.com";
const DEFAULT_ACCEPT = "application/vnd.github+json";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 5_000;

/** Reject header values containing CRLF (header injection). */
function sanitizeHeaderValue(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

/** Reject path traversal and separator characters, then percent-encode. */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parsePayload(text: string, contentType: string, ok: boolean, status: number): unknown {
  if (text.length === 0) return undefined;
  const looksJson = contentType.includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) return text;
  try {
    return JSON.parse(text);
  } catch (error) {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the GitHub v3 REST API.
 *
 * @example
 * const client = new GithubClient({ token: "ghp_example" });
 * const repos = await client.request("GET", "/user/repos");
 */
export class GithubClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accept: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.accept = options.accept ?? DEFAULT_ACCEPT;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== "function") {
      throw new Error("No fetch implementation available");
    }
    this.fetchFn = fetchImpl;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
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
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of {@link SDK_ENDPOINTS}. */
  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const upperMethod = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", this.accept);
        headers.set("User-Agent", "orchid-ghes-sdk");
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue("Authorization", `token ${this.token}`));
        }
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(key, value));
        }
        let payload: string | undefined;
        if (options.body !== undefined) {
          payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parsePayload(
          text,
          response.headers.get("content-type") ?? "",
          response.ok,
          response.status
        );

        if (response.ok) {
          return parsed as T;
        }
        if (attempt < this.maxRetries && this.isRetryable(response)) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upperMethod} ${path}`, response.status, parsed);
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

  /** `GET` convenience wrapper. */
  get<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("GET", path, options);
  }

  /** `POST` convenience wrapper. */
  post<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("POST", path, options);
  }

  /** `PUT` convenience wrapper. */
  put<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PUT", path, options);
  }

  /** `PATCH` convenience wrapper. */
  patch<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("PATCH", path, options);
  }

  /** `DELETE` convenience wrapper. */
  delete<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("DELETE", path, options);
  }

  /** `HEAD` convenience wrapper. */
  head<T = unknown>(path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>("HEAD", path, options);
  }

  private isRetryable(response: Response): boolean {
    if (RETRYABLE_STATUS.has(response.status)) return true;
    return response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0";
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("retry-after") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    const reset = Number(response.headers.get("x-ratelimit-reset") ?? "0");
    if (Number.isFinite(reset) && reset > 0) {
      const waitMs = reset * 1000 - Date.now();
      if (waitMs > 0) return Math.min(waitMs, MAX_RETRY_DELAY_MS);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new GithubClient(options)`. */
export function createClient(options: ClientOptions = {}): GithubClient {
  return new GithubClient(options);
}
