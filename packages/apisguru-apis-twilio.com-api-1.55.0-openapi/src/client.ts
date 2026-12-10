/**
 * Zero-dependency TypeScript SDK for the Twilio REST API
 * (`apisguru-apis-twilio.com-api-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is exposed
 * through `SDK_ENDPOINTS` and the `OrchidClient.call` dispatcher.
 */

import { SDK_ENDPOINTS } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type ParamValue = string | number | boolean | readonly string[] | null | undefined;

/** Input accepted by {@link OrchidClient.call}. */
export interface OperationInput {
  /** Values substituted into `{placeholders}` of the operation path. */
  pathParams?: Record<string, ParamValue>;
  /** Query-string parameters. */
  query?: Record<string, ParamValue>;
  /** Form-encoded request body parameters. */
  body?: Record<string, ParamValue>;
  /** Extra headers for this single call. */
  headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.twilio.com`. */
  baseUrl?: string;
  /** Basic-auth username (Twilio account SID). */
  username?: string;
  /** Basic-auth password (Twilio auth token). */
  password?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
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

export const DEFAULT_BASE_URL = "https://api.twilio.com";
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

function appendParams(target: URLSearchParams, params: Record<string, ParamValue> | undefined): void {
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        target.append(key, item);
      }
    } else {
      target.append(key, String(value));
    }
  }
}

function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Typed client for the Twilio REST API.
 *
 * @example
 * const client = new OrchidClient({ username: sid, password: token });
 * const accounts = await client.call("ListAccount");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.username = options.username;
    this.password = options.password;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for an operation path and its parameters. */
  buildUrl(
    path: string,
    pathParams?: Record<string, ParamValue>,
    query?: Record<string, ParamValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = pathParams?.[name];
      if (value === undefined || value === null || Array.isArray(value)) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendParams(url.searchParams, query);
    return url;
  }

  /** Operations whose path placeholders are all covered by the given names. */
  endpointsRequiring(requiredPathParams: readonly string[]): readonly EndpointSpec[] {
    return SDK_ENDPOINTS.filter((endpoint) =>
      pathParamNames(endpoint.path).every((name) => requiredPathParams.includes(name))
    );
  }

  /** Dispatch any operation by its OpenAPI `operationId`. */
  async call<T = unknown>(
    operationId: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, input, options);
  }

  /** Low-level request against an explicit method and path template. */
  async request<T = unknown>(
    method: string,
    path: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, input.pathParams, input.query);
    const bodyParams = input.body;
    const hasBody =
      bodyParams !== undefined &&
      Object.values(bodyParams).some((value) => value !== undefined && value !== null);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(input.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.username !== undefined || this.password !== undefined) {
          headers.set(
            "Authorization",
            `Basic ${btoa(`${this.username ?? ""}:${this.password ?? ""}`)}`
          );
        }
        let body: string | undefined;
        if (hasBody) {
          const form = new URLSearchParams();
          appendParams(form, bodyParams);
          body = form.toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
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

export { SDK_ENDPOINTS };
