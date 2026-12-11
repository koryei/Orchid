/**
 * Zero-dependency TypeScript SDK for the Chaingateway.io V2 blockchain API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

import { ENDPOINTS, type EndpointRow } from "./endpoints.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  /** Path parameters keyed by the placeholder name used in the OpenAPI path. */
  params?: Record<string, string | number>;
  /** Query string parameters. Empty, null and undefined values are dropped. */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** JSON request body, serialized with JSON.stringify. */
  body?: unknown;
  /** Plain text request body, sent as text/plain. */
  text?: string;
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Abort the request from the outside. */
  signal?: AbortSignal;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((row: EndpointRow) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

const DEFAULT_BASE_URL = "https://dev.api.chaingateway.io";

const RETRYABLE = new Set([429, 502, 503, 504]);

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

export function buildUrl(
  baseUrl: string,
  path: string,
  params: Record<string, string | number> = {},
  query: Record<string, string | number | boolean | undefined | null> = {}
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const filled = rel.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  if (/\{[^}]+\}/.test(filled)) {
    throw new Error(`Unresolved path parameter in ${filled}`);
  }
  const url = new URL(`${base.origin}${basePath}${filled}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (!url.pathname.startsWith(basePath === "" ? "/" : basePath)) {
    throw new Error("Path escape blocked");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ChainGatewayClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  async request<T = unknown>(
    method: string,
    path: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, options.params ?? {}, options.query ?? {});
    const upper = method.toUpperCase();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      if (this.apiKey) {
        headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      } else if (options.text !== undefined) {
        payload = options.text;
        headers.set("Content-Type", "text/plain");
      }
      headers.set("Accept", "application/json");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined && upper !== "GET" && upper !== "HEAD") {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Dispatch an endpoint by its operationId from the bundled endpoint table. */
  async call<T = unknown>(
    operationId: string,
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ENDPOINTS.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(row[0], row[1], options);
  }
}

export function createClient(options: ClientOptions = {}): ChainGatewayClient {
  return new ChainGatewayClient(options);
}

export { ENDPOINTS, type EndpointRow };
