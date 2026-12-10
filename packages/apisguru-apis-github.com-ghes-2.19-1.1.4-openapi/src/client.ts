/**
 * Zero-dependency TypeScript SDK for the GitHub v3 REST API
 * (GitHub Enterprise Server 2.19, `apisguru-apis-github.com-ghes-2.19-1.1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_TRIPLES } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TRIPLES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted for a `{placeholder}` path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.github.com`. */
  baseUrl?: string;
  /** Personal access token or installation token sent as a Bearer credential. */
  token?: string;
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
  /** Values for `{placeholder}` segments of the path template. */
  pathParams?: Record<string, PathValue>;
  /** Query-string parameters; `null`, `undefined` and empty strings are omitted. */
  query?: Record<string, QueryValue>;
  /** JSON body (objects are serialized) or raw string body. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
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
const DEFAULT_ACCEPT = "application/vnd.github.v3+json";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function parsePayload(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * attempt;
}

/** Names of the `{placeholder}` segments of a path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM_PATTERN)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Typed client for the GitHub v3 REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GITHUB_TOKEN });
 * const zen = await client.getZen();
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
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Look up one operation of the manifest by its OpenAPI `operationId`. */
  endpointFor(operationId: string): EndpointSpec {
    const endpoint = ENDPOINT_INDEX.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return endpoint;
  }

  /** Build a same-origin URL for a path template, resolving placeholders and query parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const resolved = template.replace(PATH_PARAM_PATTERN, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const base = this.baseUrl.replace(/\/+$/, "");
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke one operation by `operationId`, e.g. `client.call("repos/get", { pathParams: { owner: "octocat", repo: "hello-world" } })`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = this.endpointFor(operationId);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Invoke any `(method, path template)` pair of the API. */
  async request<T = unknown>(method: string, template: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    const verb = method.toUpperCase();
    let attempt = 0;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.token) {
          headers.set("Authorization", `Bearer ${this.token}`);
        }
        headers.set("Accept", headers.get("Accept") ?? DEFAULT_ACCEPT);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }

        const init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (options.body !== undefined && verb !== "GET" && verb !== "HEAD") {
          init.body = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        if (response.ok) {
          return parsePayload(text) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${verb} ${template}`,
          response.status,
          parsePayload(text)
        );
      } catch (error) {
        if (error instanceof ApiError || options.signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.baseDelayMs * attempt);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** `GET /zen` — a random git zen quote. */
  async getZen(): Promise<string> {
    return this.call<string>("meta/get-zen");
  }

  /** `GET /` — hypermedia links to the API resources. */
  async getApiRoot(): Promise<Record<string, unknown>> {
    return this.call<Record<string, unknown>>("meta/root");
  }

  /** `GET /rate_limit` — the current rate-limit overview. */
  async getRateLimit(): Promise<Record<string, unknown>> {
    return this.call<Record<string, unknown>>("rate-limit/get");
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
