/**
 * Zero-dependency TypeScript SDK for the Loket.nl API v2.
 * Transport uses pure Web Standards only: fetch, URL, Headers and AbortController.
 */
import type { Endpoint } from "./endpoints/index.js";
import { ENDPOINTS, pathParams } from "./endpoints/index.js";

export type { Endpoint } from "./endpoints/index.js";

/** One OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Full manifest of OpenAPI operations implemented by this SDK. */
export const SDK_ENDPOINTS: SdkEndpoint[] = ENDPOINTS.map((endpoint: Endpoint) => ({
  method: endpoint.method,
  path: endpoint.path,
  operationId: endpoint.operationId,
}));

/** Default API origin taken from the OpenAPI server definition. */
export const DEFAULT_BASE_URL = "https://api.loket.nl/v2";

/** Arbitrary JSON payload shape. */
export type JsonValue = unknown;

/** Query parameter values accepted by the SDK. */
export type QueryValue = string | number | boolean | undefined;

/** Per-call options shared by every SDK method. */
export interface CallOptions {
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Media type sent in the `Accept` header. */
  accept?: string;
  /** Signal that aborts the underlying request. */
  signal?: AbortSignal;
}

/** Configuration for {@link LoketClient}. */
export interface LoketClientConfig {
  baseUrl?: string;
  /** OAuth 2.0 bearer access token. */
  token?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

/** Arguments accepted by {@link LoketClient.request}. */
export interface RequestOptions extends CallOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: JsonValue;
}

/** Error thrown for non-successful HTTP responses and transport failures. */
export class LoketError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LoketError";
    this.status = status;
    this.body = body;
  }
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new LoketError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(value: string | null, fallbackMs: number): number {
  if (!value) return fallbackMs;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, 2000);
  return fallbackMs;
}

function fillPath(template: string, params?: Record<string, string | number>): string {
  let path = template;
  for (const name of pathParams(template)) {
    const value = params?.[name];
    if (value === undefined) {
      throw new LoketError(`Missing path parameter: ${name}`, 0, undefined);
    }
    path = path.split(`{${name}}`).join(encodeURIComponent(String(value)));
  }
  return path;
}

/** Client for the Loket.nl API v2. */
export class LoketClient {
  private readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: LoketClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.token = config.token;
    this.headers = config.headers ?? {};
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
  }

  /** Performs one OpenAPI operation described by an endpoint table row. */
  async call(endpoint: SdkEndpoint, options: RequestOptions = {}): Promise<unknown> {
    return this.request(endpoint.method, endpoint.path, options);
  }

  /** Generic request against any path of the API. */
  async request(method: string, template: string, options: RequestOptions = {}): Promise<unknown> {
    const url = this.buildUrl(template, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt++) {
      const headers = this.buildHeaders(options);
      if (payload !== undefined) headers.set("Content-Type", "application/json");
      const controller = options.signal ? undefined : new AbortController();
      const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      const signal = options.signal ?? controller?.signal;

      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body: payload, signal });
        if (timer !== undefined) clearTimeout(timer);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new LoketError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) return parsed;
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          await delay(parseRetryAfter(response.headers.get("Retry-After"), this.baseDelayMs * (attempt + 1)));
          continue;
        }
        throw new LoketError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        if (timer !== undefined) clearTimeout(timer);
        if (error instanceof LoketError && error.status >= 400 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      }
    }
  }

  private buildUrl(
    template: string,
    pathValues?: Record<string, string | number>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new LoketError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
    }
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${fillPath(template, pathValues)}`);
    if (url.origin !== base.origin) {
      throw new LoketError("URL origin mismatch (SSRF blocked)", 0, undefined);
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) continue;
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private buildHeaders(call?: CallOptions): Headers {
    const headers = new Headers();
    headers.set("Accept", call?.accept ?? "application/json");
    const merge = (source: Record<string, string>): void => {
      for (const [name, value] of Object.entries(source)) {
        headers.set(name, sanitizeHeader(name, value));
      }
    };
    merge(this.headers);
    merge(call?.headers ?? {});
    if (this.token) {
      headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${this.token}`));
    }
    return headers;
  }
}
