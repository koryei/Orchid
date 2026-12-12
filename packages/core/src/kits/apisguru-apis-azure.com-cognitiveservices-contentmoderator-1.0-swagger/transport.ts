import { headerValue, isBinary, assertSafeJson, assertSafePath, sleep } from "./guards";
import type { ClientOptions, RequestOptions, RequestPayloadLike } from "./params";
import type { FetchLike, QueryValue } from "./types";

/** Default origin used when the OpenAPI document declares no server. */
export const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE = [429, 502, 503, 504];
const FORBIDDEN_KEYS = ["__proto__", "constructor", "prototype"];
const JSON_TYPE = "application/json";
const TEXT_TYPE = "text/plain";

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

/** Converts a binary source into a Blob, decoding base64 payloads. */
export function toBlob(
  value: Blob | { readonly data: string | ArrayBuffer; readonly type?: string; readonly encoding?: "base64" | "utf8" }
): Blob {
  if (value instanceof Blob) {
    return value;
  }
  const type = value.type ?? "application/octet-stream";
  if (value.encoding === "base64" && typeof value.data === "string") {
    return new Blob([Uint8Array.from(atob(value.data), (char) => char.charCodeAt(0))], { type });
  }
  return new Blob([value.data], { type });
}

function decodeBody(text: string, ok: boolean): unknown {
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
 * Table-driven transport shared by every Content Moderator operation.
 *
 * One generic request function handles URL construction, auth headers,
 * timeouts, abort forwarding, retries with backoff and body encoding.
 */
export class ContentModeratorTransport {
  readonly baseUrl: string;
  private readonly key: string | undefined;
  private readonly extraHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchImpl: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private inflight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.key = options.subscriptionKey;
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  /**
   * Builds a same-origin URL for a known endpoint path.
   *
   * Paths are resolved relative to the configured base so protocol-relative
   * inputs (`//host/path`) cannot retarget the request host.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`;
    const url = new URL(path.startsWith("/") ? path.slice(1) : path, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL credentials are not allowed");
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.includes(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > 8192) {
          throw new Error(`Query parameter too long: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Sets the text content type unless the caller already chose one. */
  textOptions(options: RequestOptions): RequestOptions {
    return { ...options, contentType: options.contentType ?? TEXT_TYPE };
  }

  /** Executes one operation through the retrying request pipeline. */
  async request<T>(
    method: string,
    path: string,
    options: RequestOptions = {},
    query: Record<string, QueryValue> = {},
    body?: RequestPayloadLike
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (this.tokenProvider && this.inflight === null) {
      this.inflight = this.tokenProvider().finally(() => {
        this.inflight = null;
      });
    }
    const token = this.inflight ? await this.inflight : undefined;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.extraHeaders)) {
          headers.set(headerValue(key), headerValue(value));
        }
        headers.set("Accept", JSON_TYPE);
        if (this.key !== undefined) {
          headers.set("Ocp-Apim-Subscription-Key", headerValue(this.key));
        }
        if (token !== undefined) {
          headers.set("Authorization", headerValue(`Bearer ${token}`));
        }
        if (options.correlationId !== undefined) {
          headers.set("X-Correlation-Id", headerValue(options.correlationId));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          const contentType = options.contentType;
          if (typeof body === "string") {
            headers.set("Content-Type", contentType ?? TEXT_TYPE);
            init.body = body;
          } else if (body instanceof FormData || body instanceof URLSearchParams) {
            init.body = body;
          } else if (isBinary(body)) {
            headers.set("Content-Type", contentType ?? "application/octet-stream");
            init.body = body as BodyInit;
          } else {
            assertSafeJson(body);
            headers.set("Content-Type", contentType ?? JSON_TYPE);
            init.body = JSON.stringify(body);
          }
        }

        const response = await this.fetchImpl(url, init);
        const parsed = decodeBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (!RETRYABLE.includes(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
        }
        const wait = Number(response.headers.get("Retry-After") ?? "0");
        await sleep(wait > 0 ? Math.min(wait * 1000, 2_000) : this.baseDelayMs * (attempt + 1));
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }
}
