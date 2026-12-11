/**
 * Zero-dependency TypeScript SDK for the Gitea API
 * (`apisguru-apis-gitea.io-1.20.0-dev-539-g5e389228f-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is described by
 * one row of the table in `./endpoints`, and dispatched through a single
 * generic request function.
 */
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map(
  ([method, path, operationId]): EndpointSpec => ({ method, path, operationId })
);

/** Lookup of `operationId -> endpoint row`, built once from the table. */
const BY_OPERATION_ID: ReadonlyMap<string, EndpointRow> = new Map(
  ENDPOINT_TABLE.map((row) => [row[2], row] as const)
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Per-request options. */
export interface RequestOptions {
  /** Values substituted into `{placeholders}` of the path template. */
  pathParams?: Record<string, ParamValue>;
  /** Values appended to the query string. */
  query?: Record<string, ParamValue | readonly ParamValue[]>;
  /** JSON-serialisable request body (sent as `application/json`). */
  body?: unknown;
  /** Raw request body, sent verbatim (wins over `body`). */
  rawBody?: string;
  /** Content type of `rawBody` (default `application/json`). */
  contentType?: string;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Cancellation signal. */
  signal?: AbortSignal;
  /** Per-call timeout in milliseconds. */
  timeoutMs?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://gitea.com/api/v1`. */
  baseUrl?: string;
  /** Token sent in the `Authorization` header as `token <value>`. */
  token?: string;
  /** Credentials sent as HTTP Basic auth. */
  basicAuth?: { username: string; password: string };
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

/** Default API root of the OpenAPI document (`servers[0].url` is `/api/v1`). */
export const DEFAULT_BASE_URL = "https://gitea.com/api/v1";

const RETRYABLE = new Set<number>([429, 502, 503, 504]);

/** Base64 encoding that works on every runtime (no Node `Buffer`). */
function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function assertNoCrlf(value: string): string {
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
      return text;
    }
    return text;
  }
}

/**
 * Typed client for the Gitea API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GITEA_TOKEN });
 * const repos = await client.call("userListRepos", { pathParams: { username: "gitea" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly basicAuth: { username: string; password: string } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Every operation exposed by this client. */
  get endpoints(): readonly EndpointSpec[] {
    return SDK_ENDPOINTS;
  }

  /** Build a URL for a path template, filling `{placeholders}` and the query. */
  buildUrl(path: string, options: Pick<RequestOptions, "pathParams" | "query"> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const filled = relative.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = options.pathParams?.[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== "") {
            url.searchParams.append(key, String(item));
          }
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const row = BY_OPERATION_ID.get(operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(row[0], row[1], options);
  }

  /** Dispatch one operation by method and path template. */
  async send<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    return this.request<T>(method, path, options);
  }

  /** The single generic request function every operation goes through. */
  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options);
    const verb = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timeoutMs = options.timeoutMs ?? this.timeoutMs;
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, assertNoCrlf(value));
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `token ${assertNoCrlf(this.token)}`);
        } else if (this.basicAuth !== undefined) {
          headers.set(
            "Authorization",
            `Basic ${toBase64(`${this.basicAuth.username}:${this.basicAuth.password}`)}`
          );
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, assertNoCrlf(value));
        }
        headers.set("Accept", "application/json");

        let init: RequestInit = { method: verb, headers, signal: controller.signal };
        if (options.rawBody !== undefined) {
          headers.set("Content-Type", options.contentType ?? "application/json");
          init = { ...init, body: options.rawBody };
        } else if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init = { ...init, body: JSON.stringify(options.body) };
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${verb} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${verb} ${path}`);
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
