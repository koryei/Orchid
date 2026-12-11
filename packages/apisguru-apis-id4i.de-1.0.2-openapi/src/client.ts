/**
 * Zero-dependency TypeScript SDK for the ID4i HTTP API (v1.0.2).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * Every OpenAPI operation is described by one short table row and executed by a
 * single generic request function, which keeps the bundle small and the parity
 * between the spec, the SDK manifest and the MCP server exact.
 */
import { PART_1 } from "./endpoints/part-1";
import { PART_2 } from "./endpoints/part-2";
import { PART_3 } from "./endpoints/part-3";
import { PART_4 } from "./endpoints/part-4";
import { PART_5 } from "./endpoints/part-5";

/** Default API origin (ID4i production backend). */
export const DEFAULT_BASE_URL = "https://backend.id4i.de";

/**
 * One OpenAPI operation.
 *
 * Tuple layout: `[method, path, operationId, requiredPathParameterNames[]]`.
 */
export type EndpointRow = readonly [string, string, string, readonly string[]];

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Names of the path template parameters that must be supplied. */
  readonly pathParams: readonly string[];
}

/** Every operation table row of the API, in spec order. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [...PART_1, ...PART_2, ...PART_3, ...PART_4, ...PART_5];

function toSpec(row: EndpointRow): EndpointSpec {
  return { method: row[0], path: row[1], operationId: row[2], pathParams: row[3] };
}

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(toSpec);

/** Look up an operation by its OpenAPI `operationId`. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** Configuration for {@link Id4iClient}. */
export interface Id4iClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  backoffMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Arguments accepted by {@link Id4iClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Path template parameters, keyed by their template name. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; arrays are repeated, `undefined` is skipped. */
  query?: Record<string, string | number | boolean | readonly (string | number)[] | undefined>;
  /** JSON request body. */
  body?: unknown;
  /** Raw request body (takes precedence over `body`). */
  raw?: string | ArrayBuffer;
  /** Content type of `raw` / `body` (default `application/json`). */
  contentType?: string;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode one path segment, rejecting traversal attempts. */
export function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function appendQuery(url: URL, query: CallOptions["query"]): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    if (typeof record.message === "string" && record.message.length > 0) {
      return record.message;
    }
    if (typeof record.errorId === "string" && record.errorId.length > 0) {
      return record.errorId;
    }
  }
  return undefined;
}

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      return text;
    }
    throw new ApiError(`Malformed JSON error response (${status})`, status, text);
  }
}

/** Client for the ID4i HTTP API. */
export class Id4iClient {
  readonly baseUrl: string;
  private readonly config: Id4iClientConfig;

  constructor(config: Id4iClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  /** Resolve an endpoint's URL, validating path parameters and origin. */
  buildUrl(
    endpoint: EndpointSpec,
    pathParams: Record<string, string | number | boolean> = {},
    query?: CallOptions["query"],
  ): string {
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path template: ${resolved}`);
    }
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async call<T = unknown>(endpoint: EndpointSpec, options: CallOptions = {}): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const backoffMs = this.config.backoffMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);

    let payload: string | ArrayBuffer | undefined;
    if (options.raw !== undefined) {
      payload = options.raw;
    } else if (options.body !== undefined) {
      payload = JSON.stringify(options.body);
    }
    const method = endpoint.method.toUpperCase();
    const sendsBody = payload !== undefined && method !== "GET" && method !== "HEAD";

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (sendsBody) {
        headers.set("Content-Type", options.contentType ?? "application/json");
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (sendsBody) {
          init.body = payload;
        }
        const response = await fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : backoffMs * (attempt + 1));
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(backoffMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Execute an operation looked up by its OpenAPI `operationId`. */
  async invoke<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = findEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.call<T>(endpoint, options);
  }
}

/** Create an {@link Id4iClient}. */
export function createClient(config: Id4iClientConfig = {}): Id4iClient {
  return new Id4iClient(config);
}
