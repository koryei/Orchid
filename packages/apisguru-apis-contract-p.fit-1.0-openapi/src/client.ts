/**
 * Zero-dependency TypeScript SDK for the Contract.fit API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */
import { ENDPOINTS, findEndpoint, type EndpointRow } from "./endpoints/index.js";

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type QueryValue = string | number | boolean | undefined;

export interface RequestOptions {
  /** Path parameters substituted into `{name}` placeholders of the path template. */
  params?: Record<string, string | number>;
  /** Query string parameters. */
  query?: Record<string, QueryValue>;
  /** Extra request headers (CRLF sequences are rejected). */
  headers?: Record<string, string>;
  /** JSON request body. */
  body?: unknown;
  /** FormData request body (file uploads). */
  form?: FormData;
  /** Abort signal forwarded to fetch. */
  signal?: AbortSignal;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as `X-API-Key`. */
  apiKey?: string;
  /** HTTP basic credentials. */
  basic?: { username: string; password: string };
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

export interface EndpointCall {
  method: string;
  path: string;
  operationId: string;
  response: unknown;
  status: number;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINTS.map((row: EndpointRow) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

const DEFAULT_BASE_URL = "https://cfportal.contract-p.fit/api";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function fillPath(template: string, params: Record<string, string | number>): string {
  const segments = template.split("/").map((segment) => {
    if (!segment.startsWith("{") || !segment.endsWith("}")) {
      return segment;
    }
    const name = segment.slice(1, -1);
    const value = params[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    if (name === ".." || String(value).includes("..")) {
      throw new Error(`Path traversal blocked in parameter "${name}"`);
    }
    return encodeURIComponent(String(value));
  });
  return segments.join("/");
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, QueryValue>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, status: number, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

export class ContractFitClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = { ...(options.headers ?? {}) };
    if (options.token) this.headers["Authorization"] = `Bearer ${options.token}`;
    else if (options.basic) {
      const raw = `${options.basic.username}:${options.basic.password}`;
      this.headers["Authorization"] = `Basic ${btoa(raw)}`;
    }
    if (options.apiKey) this.headers["X-API-Key"] = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Generic request used by every generated endpoint method. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<unknown> {
    const resolved = fillPath(path, options.params ?? {});
    const url = buildUrl(this.baseUrl, resolved, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeader(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeader(value));
      }
      let payload: BodyInit | undefined;
      if (options.form) {
        payload = options.form;
      } else if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.status, response.ok);
        if (response.ok) {
          return parsed;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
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

  /** Invoke one operation by its OpenAPI operationId. */
  async call(operationId: string, options: RequestOptions = {}): Promise<EndpointCall> {
    const row = findEndpoint(operationId);
    if (!row) {
      throw new Error(`Unknown operationId "${operationId}"`);
    }
    const response = await this.request(row[0], row[1], options);
    return { method: row[0], path: row[1], operationId: row[2], response, status: 200 };
  }

  /** Typed convenience wrappers for the auth endpoints. */
  async login(username: string, password: string): Promise<{ authentication_token: string }> {
    const result = await this.request("POST", "/auth", { body: { username, password } });
    return result as { authentication_token: string };
  }

  async logout(): Promise<unknown> {
    return this.request("POST", "/auth/logout");
  }

  async me(): Promise<Record<string, unknown>> {
    const result = await this.request("GET", "/users/me");
    return (result ?? {}) as Record<string, unknown>;
  }

  async uploadDocument(
    inboxId: string,
    file: Blob,
    options: { sync?: boolean; experimental?: boolean; keyValueFlag?: boolean } = {}
  ): Promise<unknown> {
    const form = new FormData();
    form.set("file", file);
    if (options.sync !== undefined) form.set("sync", String(options.sync));
    if (options.experimental !== undefined) form.set("experimental", String(options.experimental));
    if (options.keyValueFlag !== undefined) form.set("key_value_flag", String(options.keyValueFlag));
    return this.request("POST", "/documents/{inbox_id}", { params: { inbox_id: inboxId }, form });
  }

  async getDocument(documentId: string): Promise<unknown> {
    return this.request("GET", "/documents/{document_id}", { params: { document_id: documentId } });
  }

  async reprocessDocument(documentId: string, name = "reprocessed"): Promise<unknown> {
    return this.request("POST", "/documents/{document_id}/reprocess", {
      params: { document_id: documentId },
      query: { name },
    });
  }
}

export function createClient(options: ClientOptions = {}): ContractFitClient {
  return new ContractFitClient(options);
}
