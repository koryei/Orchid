/**
 * Zero-dependency TypeScript SDK for the Urlbox API
 * (`apisguru-apis-urlbox.io-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/render/sync", operationId: "renderSync" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Output formats supported by the render endpoint. */
export type RenderFormat = "png" | "jpg" | "pdf" | "svg" | "mp4" | "webp" | "webm" | "html";

/** Page-readiness strategies supported by the render endpoint. */
export type WaitUntil = "requestsfinished" | "mostrequestsfinished" | "loaded" | "domloaded";

/** Body accepted by `POST /v1/render/sync` (Urlbox `RenderRequest`). */
export interface RenderRequest {
  /** The URL to render as an image or video. */
  url?: string;
  /** The raw HTML to render as an image or video. */
  html?: string;
  block_ads?: boolean;
  click_accept?: boolean;
  delay?: string;
  format?: RenderFormat;
  full_page?: boolean;
  gpu?: boolean;
  height?: number;
  hide_cookie_banners?: boolean;
  metadata?: boolean;
  retina?: boolean;
  selector?: string;
  thumb_height?: number;
  thumb_width?: number;
  wait_for?: string;
  wait_to_leave?: string;
  wait_until?: WaitUntil;
  width?: number;
}

/** Successful body returned by `POST /v1/render/sync` (Urlbox `RenderResponse`). */
export interface RenderResponse {
  /** The URL where the rendered output is stored. */
  renderUrl?: string;
  /** The size of the rendered output in bytes. */
  size?: number;
}

/** Body returned alongside a `307` long-running redirect (Urlbox `RedirectResponse`). */
export interface RedirectResponse {
  /** A human-readable message indicating the need to follow the redirect. */
  message: string;
  /** The URL to follow for the long-running request. */
  location: string;
}

/** Rate-limit and render-account metadata reported by Urlbox response headers. */
export interface RenderMeta {
  readonly rendersAllowed: number | null;
  readonly rendersReset: string | null;
  readonly rendersUsed: number | null;
  readonly acceptedBy: string | null;
  readonly cacheStatus: string | null;
  readonly cacheKey: string | null;
  readonly renderedBy: string | null;
  readonly requestId: string | null;
}

/** Result of a render call: decoded body plus response metadata. */
export interface RenderResult {
  readonly data: RenderResponse;
  readonly meta: RenderMeta;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Secret API key sent as a bearer token. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 60000). */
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

/** Error thrown when Urlbox answers `307` for a long-running render. */
export class RedirectError extends ApiError {
  readonly location: string;

  constructor(message: string, location: string, body: unknown) {
    super(message, 307, body);
    this.name = "RedirectError";
    this.location = location;
  }
}

const DEFAULT_BASE_URL = "https://api.urlbox.io";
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

function headerInt(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null || raw.length === 0) {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function readMeta(headers: Headers): RenderMeta {
  return {
    rendersAllowed: headerInt(headers, "x-renders-allowed"),
    rendersReset: headers.get("x-renders-reset"),
    rendersUsed: headerInt(headers, "x-renders-used"),
    acceptedBy: headers.get("x-urlbox-acceptedby"),
    cacheStatus: headers.get("x-urlbox-cache-status"),
    cacheKey: headers.get("x-urlbox-cachekey"),
    renderedBy: headers.get("x-urlbox-renderedby"),
    requestId: headers.get("x-urlbox-requestid"),
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function toRenderResponse(value: unknown): RenderResponse {
  const record = asRecord(value);
  const out: { renderUrl?: string; size?: number } = {};
  const renderUrl = record["renderUrl"];
  if (typeof renderUrl === "string") {
    out.renderUrl = renderUrl;
  }
  const size = record["size"];
  if (typeof size === "number") {
    out.size = size;
  }
  return out;
}

/**
 * Typed client for the Urlbox API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.URLBOX_SECRET });
 * const { data } = await client.renderSync({ url: "https://example.com", format: "png" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | null | undefined>): URL {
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

  /**
   * `POST /v1/render/sync` — render a URL or raw HTML as an image, PDF or video.
   *
   * Throws {@link RedirectError} when Urlbox answers `307` for a long-running
   * render, and {@link ApiError} for any other failure status.
   */
  async renderSync(request: RenderRequest, options: RequestOptions = {}): Promise<RenderResult> {
    if (request.url === undefined && request.html === undefined) {
      throw new Error("renderSync requires either `url` or `html`");
    }
    const response = await this.send("POST", "/v1/render/sync", request, options);
    return { data: toRenderResponse(response.body), meta: readMeta(response.headers) };
  }

  private async send(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<{ body: unknown; headers: Headers }> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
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
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.status === 307) {
          const parsed = asRecord(parseBody(text, false));
          const location = String(parsed["location"] ?? response.headers.get("Location") ?? "");
          const message = String(parsed["message"] ?? "Please follow the redirect to continue your long running request");
          throw new RedirectError(message, location, parsed);
        }

        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return { body: parsed, headers: response.headers };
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
