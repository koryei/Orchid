/**
 * Zero-dependency TypeScript SDK for the Gambit Communications MIMIC REST API
 * (`apisguru-apis-gambitcomm.local-mimic-21.00-openapi`).
 *
 * Every operation is described once in the endpoint tables and driven through a
 * single generic request function. Only Web Standards are used: `fetch`, `URL`,
 * `Headers` and `AbortController`.
 */
import { ENDPOINT_TABLE, pathParams, type EndpointRow } from "./endpoints/index";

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

/** Operation id to table row lookup. */
const ROWS: ReadonlyMap<string, EndpointRow> = new Map(ENDPOINT_TABLE.map((row) => [row[2], row]));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query parameter. */
export type ParamValue = string | number | boolean | readonly string[] | null | undefined;

/** Arbitrary JSON request body. */
export type JsonBody = unknown;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Credentials sent as HTTP basic auth. */
  username?: string;
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 25). */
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

const DEFAULT_BASE_URL = "http://gambitcomm.local";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function checkHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodeParam(value: ParamValue): string {
  if (Array.isArray(value)) {
    return value.map((entry) => encodeURIComponent(String(entry))).join(",");
  }
  return encodeURIComponent(String(value));
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the MIMIC REST API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl: "http://gambitcomm.local" });
 * const version = await client.call("get_version");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly auth: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.auth =
      options.username === undefined
        ? undefined
        : `Basic ${btoa(`${options.username}:${options.password ?? ""}`)}`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 25;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Resolve a path template with the given parameters. */
  resolvePath(template: string, params: Record<string, ParamValue>): string {
    let path = template;
    for (const name of pathParams(template)) {
      const value = params[name];
      if (value === undefined || value === null) {
        throw new Error(`Missing required path parameter "${name}" for ${template}`);
      }
      path = path.split(`{${name}}`).join(encodeParam(value));
    }
    return path;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, ParamValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, Array.isArray(value) ? value.join(",") : String(value));
      }
    }
    return url;
  }

  /** Call one operation by `operationId` with path, query and body inputs. */
  async call<T = unknown>(
    operationId: string,
    params: Record<string, ParamValue> = {},
    body?: JsonBody,
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ROWS.get(operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(row[0], row[1], params, body, options);
  }

  /** Low-level generic request against an arbitrary method/path template. */
  async request<T>(
    method: string,
    template: string,
    params: Record<string, ParamValue> = {},
    body?: JsonBody,
    options: RequestOptions = {}
  ): Promise<T> {
    const pathNames = new Set(pathParams(template));
    const query: Record<string, ParamValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (!pathNames.has(key)) {
        query[key] = value;
      }
    }
    const url = this.buildUrl(this.resolvePath(template, params), query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, checkHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.auth !== undefined) {
          headers.set("Authorization", this.auth);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
