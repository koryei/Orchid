/**
 * Zero-dependency TypeScript SDK for the GameSparks Game Details API
 * (`apisguru-apis-gamesparks.net-game-details-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described by one short row of {@link ENDPOINT_TABLE} and
 * executed by the single generic {@link OrchidClient.request} function.
 */
import { ENDPOINT_TABLE, fillPath, pathParamNames, type EndpointRow } from "./endpoints/index";

export { ENDPOINT_TABLE, fillPath, pathParamNames };
export type { EndpointRow };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_TABLE.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arguments for one generic endpoint call. */
export interface CallArgs {
  /** Values for the `{name}` placeholders of the path template. */
  pathParams?: Readonly<Record<string, string | number>>;
  /** Query-string parameters. */
  query?: Readonly<Record<string, QueryValue>>;
  /** JSON request body (serialized with `JSON.stringify`). */
  body?: unknown;
  /** Per-call abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Token sent in the `accessToken` header when present. */
  accessToken?: string;
  /** Credentials sent as HTTP Basic authorization when present. */
  basicAuth?: { readonly username: string; readonly password: string };
  /** JWT sent in the `jwt` header when present. */
  jwt?: string;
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

const DEFAULT_BASE_URL = "https://config2.gamesparks.net";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const JSON_CONTENT_TYPE = "application/json;charset=UTF-8";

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

/**
 * Typed client for the GameSparks Game Details API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const games = await client.call("listUsingGET");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly basicAuth: ClientOptions["basicAuth"];
  private readonly jwt: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.basicAuth = options.basicAuth;
    this.jwt = options.jwt;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** The endpoint row with the given operation id. */
  endpoint(operationId: string): EndpointRow {
    const row = ENDPOINT_TABLE.find((entry) => entry.operationId === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return row;
  }

  /** Execute one operation by its operation id. */
  async call<T = unknown>(operationId: string, args: CallArgs = {}): Promise<T> {
    const row = this.endpoint(operationId);
    return this.request<T>(row, args);
  }

  /** Execute one operation described by an explicit method/path pair. */
  async callEndpoint<T = unknown>(method: string, path: string, args: CallArgs = {}): Promise<T> {
    const row: EndpointRow = { method: method.toUpperCase(), path, operationId: `${method}_${path}` };
    return this.request<T>(row, args);
  }

  /** The single generic request implementation shared by every endpoint. */
  private async request<T>(row: EndpointRow, args: CallArgs): Promise<T> {
    const path = fillPath(row.path, args.pathParams ?? {});
    const url = this.buildUrl(path, args.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", JSON_CONTENT_TYPE);
        if (this.accessToken !== undefined) {
          headers.set("accessToken", sanitizeHeaderValue(this.accessToken));
        }
        if (this.jwt !== undefined) {
          headers.set("jwt", sanitizeHeaderValue(this.jwt));
        }
        if (this.basicAuth !== undefined) {
          const raw = `${this.basicAuth.username}:${this.basicAuth.password}`;
          headers.set("Authorization", `Basic ${btoa(sanitizeHeaderValue(raw))}`);
        }

        const init: RequestInit = { method: row.method, headers, signal: controller.signal };
        if (args.body !== undefined && row.method !== "GET" && row.method !== "HEAD") {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(args.body);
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
        throw new ApiError(`HTTP ${response.status} for ${row.method} ${path}`, response.status, parsed);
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
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${row.method} ${row.path}`);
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
