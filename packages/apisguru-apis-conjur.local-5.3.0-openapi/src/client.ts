/**
 * Zero-dependency TypeScript SDK for the Conjur API
 * (`apisguru-apis-conjur.local-5.3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the endpoint table and executed by a
 * single generic request function, which keeps the bundle small.
 */
import { ENDPOINT_TABLE, fillPath, pathParameters } from "./endpoints/index";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link ConjurClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Conjur access token, sent as `Authorization: Token token=<token>`. */
  accessToken?: string;
  /** Basic credentials, sent as `Authorization: Basic <base64>`. */
  basicAuth?: { readonly username: string; readonly password: string };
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
  /** Query-string parameters. */
  query?: Readonly<Record<string, QueryValue>>;
  /** Request body: a string is sent verbatim, anything else as JSON. */
  body?: unknown;
  /** Content type of the request body. */
  contentType?: string;
  /** Extra headers for this call only. */
  headers?: Readonly<Record<string, string>>;
  /** Path parameter values, URL-encoded before substitution. */
  params?: Readonly<Record<string, PathValue>>;
  /** Caller-provided abort signal. */
  signal?: AbortSignal;
}

/** Parameters of {@link ConjurClient.call}. */
export interface CallParams extends RequestOptions {
  /** HTTP method, e.g. `GET`. */
  method: string;
  /** Path template, e.g. `/secrets/{account}/{kind}/{identifier}`. */
  path: string;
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

const DEFAULT_BASE_URL = "http://conjur.local";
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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (!contentType.includes("json")) {
    return text;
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

function encodeBasic(username: string, password: string): string {
  const raw = `${username}:${password}`;
  if (typeof btoa === "function") {
    return `Basic ${btoa(raw)}`;
  }
  const buffer = (globalThis as { Buffer?: { from(input: string, enc: string): { toString(enc: string): string } } })
    .Buffer;
  if (buffer) {
    return `Basic ${buffer.from(raw, "utf8").toString("base64")}`;
  }
  throw new Error("No base64 encoder available");
}

function toPathValues(params: Readonly<Record<string, PathValue>> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(params ?? {})) {
    out[key] = String(value);
  }
  return out;
}

/**
 * Typed client for the Conjur API.
 *
 * @example
 * const client = new ConjurClient({ accessToken: process.env.CONJUR_TOKEN });
 * const me = await client.operation("whoAmI");
 */
export class ConjurClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly basicAuth: ClientOptions["basicAuth"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.basicAuth = options.basicAuth;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    path: string,
    query?: Readonly<Record<string, QueryValue>>,
    params?: Readonly<Record<string, PathValue>>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path, toPathValues(params));
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Path parameter names required by a path template. */
  static pathParameters(path: string): readonly string[] {
    return pathParameters(path).map((param) => param.name);
  }

  /** Execute any operation of the API through one generic request pipeline. */
  async call<T = unknown>(params: CallParams): Promise<T> {
    const { method, path, query, body, contentType, headers: callHeaders, params: pathParams, signal } = params;
    const url = this.buildUrl(path, query, pathParams);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Token token=${this.accessToken}`));
        } else if (this.basicAuth !== undefined) {
          headers.set("Authorization", encodeBasic(this.basicAuth.username, this.basicAuth.password));
        }
        for (const [key, value] of Object.entries(callHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        let payload: string | undefined;
        if (body !== undefined) {
          const type = contentType ?? (typeof body === "string" ? "text/plain" : "application/json");
          headers.set("Content-Type", type);
          payload = typeof body === "string" ? body : JSON.stringify(body);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  /** Execute a named operation (`operationId`) from the OpenAPI document. */
  operation<T = unknown>(
    operationId: string,
    params: Readonly<Record<string, PathValue>> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ENDPOINT_TABLE.find((entry) => entry[2] === operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const values: Record<string, PathValue> = {};
    for (const param of pathParameters(row[1])) {
      const value = params[param.name];
      if (value !== undefined) {
        values[param.name] = value;
      }
    }
    return this.call<T>({ ...options, method: row[0], path: row[1], params: values });
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ConjurClient(options)`. */
export function createClient(options: ClientOptions = {}): ConjurClient {
  return new ConjurClient(options);
}
