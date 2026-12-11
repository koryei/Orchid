/**
 * Zero-dependency TypeScript SDK for the LUIS Authoring Client
 * (`apisguru-apis-azure.com-cognitiveservices-luis-authoring-2.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every caller-supplied value is treated as hostile: path segments, query
 * values, headers and bodies are validated before a request is built, and
 * error messages never carry credentials.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  assertSafeHeader,
  assertSafePath,
  assertSafeSegment,
  encodeBody,
  hasSchemeOverride,
  isDangerousKey,
  redactSecrets,
  sanitizeQuery,
} from "./harness";

export { SDK_ENDPOINTS };
export type { EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Options accepted by every SDK operation. */
export interface RequestOptions {
  /** Path parameters substituted into `{placeholder}` segments. */
  params?: Record<string, string | number>;
  /** Query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Raw request body (sent verbatim, e.g. for binary payloads). */
  rawBody?: string;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first templated server of the OpenAPI document. */
  baseUrl?: string;
  /** LUIS authoring subscription key (sent as `Ocp-Apim-Subscription-Key`). */
  subscriptionKey?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || (!contentType && /^[[{"]/.test(text.trim()))) {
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

function fillPath(template: string, params: Record<string, string | number>): string {
  for (const key of Object.keys(params)) {
    if (isDangerousKey(key)) {
      throw new Error(`Prototype pollution blocked in path parameter "${key}"`);
    }
  }
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    const safe = assertSafeSegment(String(value), `path parameter ${name}`);
    return encodeURIComponent(safe);
  });
}

/**
 * Typed client for the LUIS Authoring API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey: process.env.LUIS_KEY });
 * const apps = await client.call("Apps_List");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionKey = options.subscriptionKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = assertSafePath(path.startsWith("/") ? path : `/${path}`);
    if (hasSchemeOverride(relative)) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const cleanQuery = sanitizeQuery((query ?? {}) as Record<string, unknown>);
    for (const [key, value] of Object.entries(cleanQuery)) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Invoke an operation by its OpenAPI `operationId`. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Invoke an operation by HTTP method + path template. */
  async callEndpoint<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    return this.request<T>(method.toUpperCase(), path, options);
  }

  /** Redact the subscription key from any text that may reach a caller. */
  private redact(text: string): string {
    const masked = redactSecrets(text);
    if (!this.subscriptionKey || this.subscriptionKey.length < 4) {
      return masked;
    }
    return masked.split(this.subscriptionKey).join("[REDACTED]");
  }

  private buildHeaders(options: RequestOptions): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      if (isDangerousKey(key)) {
        throw new Error("Prototype pollution blocked in header name");
      }
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      if (isDangerousKey(key)) {
        throw new Error("Prototype pollution blocked in header name");
      }
      assertSafeHeader(key, value);
      headers.set(key, value);
    }
    if (this.subscriptionKey) {
      headers.set("Ocp-Apim-Subscription-Key", this.subscriptionKey);
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(method: string, template: string, options: RequestOptions): Promise<T> {
    const path = fillPath(template, options.params ?? {});
    const url = this.buildUrl(path, options.query);
    const headers = this.buildHeaders(options);
    const payload = encodeBody(options.rawBody, options.body);
    if (payload !== undefined && options.rawBody === undefined) {
      headers.set("Content-Type", "application/json");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error("aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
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
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${template}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        const aborted = options.signal?.aborted === true;
        if (aborted || attempt >= this.maxRetries) {
          const message = error instanceof Error ? this.redact(error.message) : "Request failed";
          throw new Error(message);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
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
