/**
 * Zero-dependency TypeScript SDK for the EVE Online ESI API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */
import { ENDPOINT_SPECS } from "./endpoints.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_SPECS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type QueryValue = string | number | boolean | undefined | null;
export type PathValue = string | number;

export interface RequestOptions {
  pathParams?: Record<string, PathValue> | undefined;
  query?: Record<string, QueryValue> | undefined;
  body?: unknown;
  headers?: Record<string, string> | undefined;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  accessToken?: string | (() => string | Promise<string>);
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  timeoutMs?: number;
}

export interface RetryOptions {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  timeoutMs: number;
}

export class EsiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly retryAfterSeconds: number | undefined;

  constructor(message: string, status: number, body: unknown, retryAfterSeconds?: number) {
    super(message);
    this.name = "EsiError";
    this.status = status;
    this.body = body;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const DEFAULT_BASE_URL = "https://esi.evetech.net/latest";
const RETRYABLE_STATUS = new Set([420, 429, 502, 503, 504]);

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

export function expandPath(template: string, params: Record<string, PathValue> | undefined): string {
  if (template.includes("..")) {
    throw new Error("Path traversal segments are not allowed");
  }
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params?.[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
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

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) return undefined;
  const looksJson = contentType.includes("json") || /^\s*[{[]/.test(text);
  if (!looksJson) return text;
  return JSON.parse(text);
}

export class EsiClient {
  readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  readonly retry: RetryOptions;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.toString().replace(/\/+$/, "");
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.retry = {
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 25,
      maxDelayMs: options.maxDelayMs ?? 2000,
      timeoutMs: options.timeoutMs ?? 30000,
    };
  }

  buildUrl(pathTemplate: string, options: RequestOptions = {}): string {
    const base = assertSafeBaseUrl(this.baseUrl);
    const expanded = expandPath(pathTemplate, options.pathParams);
    const rel = expanded.startsWith("/") ? expanded : `/${expanded}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${rel}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.append(key, String(value));
    }
    return url.toString();
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken === undefined) return undefined;
    return typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
  }

  async request<T>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<T> {
    const { response, body } = await this.requestWithMeta<T>(method, pathTemplate, options);
    void response;
    return body;
  }

  async requestWithMeta<T>(
    method: string,
    pathTemplate: string,
    options: RequestOptions = {},
  ): Promise<{ response: Response; body: T }> {
    const url = this.buildUrl(pathTemplate, options);
    const token = await this.resolveToken();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.retry.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (token) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      let payload: string | undefined;
      if (options.body !== undefined) {
        payload = JSON.stringify(options.body);
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.retry.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        if (response.ok) {
          const parsed = text.length > 0 ? parseBody(text, contentType) : undefined;
          return { response, body: parsed as T };
        }
        let parsed: unknown = text;
        try {
          parsed = text.length > 0 ? parseBody(text, contentType) : undefined;
        } catch {
          parsed = text;
        }
        const retryAfterHeader = response.headers.get("Retry-After");
        const retryAfterSeconds = retryAfterHeader === null ? undefined : Number(retryAfterHeader);
        const error = new EsiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          Number.isFinite(retryAfterSeconds) ? retryAfterSeconds : undefined,
        );
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.retry.maxRetries) {
          lastError = error;
          await delay(this.backoff(attempt, retryAfterSeconds));
          continue;
        }
        throw error;
      } catch (error) {
        if (error instanceof EsiError) throw error;
        lastError = error;
        if (attempt >= this.retry.maxRetries) throw error;
        await delay(this.backoff(attempt, undefined));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private backoff(attempt: number, retryAfterSeconds: number | undefined): number {
    if (retryAfterSeconds !== undefined && retryAfterSeconds >= 0) {
      return Math.min(retryAfterSeconds * 1000, this.retry.maxDelayMs);
    }
    return Math.min(this.retry.baseDelayMs * 2 ** attempt, this.retry.maxDelayMs);
  }

  /** Invoke an operation by its OpenAPI operationId. */
  async call<T>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }

  /** Find the manifest entry for an operationId. */
  endpoint(operationId: string): SdkEndpoint | undefined {
    return SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  }
}

export function createClient(options: ClientOptions = {}): EsiClient {
  return new EsiClient(options);
}
