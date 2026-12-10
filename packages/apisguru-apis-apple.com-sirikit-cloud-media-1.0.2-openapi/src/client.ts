/**
 * Zero-dependency TypeScript SDK for the SiriKit Cloud Media API 1.0.2.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation is declared in {@link SDK_ENDPOINTS} with 100% parity
 * against `specs/valid/apisguru-apis-apple.com-sirikit-cloud-media-1.0.2-openapi.json`.
 */
import type {
  AddMediaIntentHandlingInvocation,
  AddMediaIntentHandlingInvocationResponse,
  ExtensionConfig,
  PlayMediaIntentHandlingInvocation,
  PlayMediaIntentHandlingInvocationResponse,
  PlayMediaRequest,
  Queue,
  UpdateActivityRequest,
  UpdateActivityResponse,
  UpdateMediaAffinityIntentHandlingInvocation,
  UpdateMediaAffinityIntentHandlingInvocationResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Headers understood by the SiriKit cloud extension protocol.
 * `sessionId`, `requestTimeout`, `userAgent` and `acceptLanguage` are required
 * by the specification for most operations; the SDK forwards whatever the
 * caller provides and leaves enforcement to the server.
 */
export interface CloudExtensionHeaders {
  /** `x-applecloudextension-session-id` (1-128 chars). */
  sessionId?: string;
  /** `x-applecloudextension-retry-count` (uint32 >= 1). */
  retryCount?: number;
  /** `Request-Timeout` in seconds (uint32 >= 1). */
  requestTimeout?: number;
  /** `User-Agent`, must match `AppleCloudExtension/x.y.z`. */
  userAgent?: string;
  /** `Accept-Language`. */
  acceptLanguage?: string;
  /** `If-None-Match` entity tag (configuration only). */
  ifNoneMatch?: string;
  /** `Cache-Control` (configuration only). */
  cacheControl?: string;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Abort signal forwarded to `fetch`. */
  signal?: AbortSignal;
  /** Additional raw headers merged after the typed ones. */
  extraHeaders?: Record<string, string>;
}

/** Configuration for {@link SirikitMediaClient}. */
export interface SirikitMediaClientOptions {
  /** API root, defaults to `https://cloudextension-testservice.local/api`. */
  baseUrl?: string;
  /** Headers merged into every request. */
  headers?: CloudExtensionHeaders;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Error thrown for any non-2xx response or transport failure. */
export class SirikitMediaApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Server-hinted delay before retrying, when a `Retry-After` header was sent. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SirikitMediaApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://cloudextension-testservice.local/api";

/** Status codes that are retried automatically. */
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Mapping of typed header fields to their wire names. */
const HEADER_NAMES: Readonly<Record<keyof CloudExtensionHeaders, string>> = {
  sessionId: "x-applecloudextension-session-id",
  retryCount: "x-applecloudextension-retry-count",
  requestTimeout: "Request-Timeout",
  userAgent: "User-Agent",
  acceptLanguage: "Accept-Language",
  ifNoneMatch: "If-None-Match",
  cacheControl: "Cache-Control",
};

function assertNoHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function headerValue(value: string | number): string {
  return assertNoHeaderInjection(String(value));
}

/**
 * Applies typed extension headers to a `Headers` instance.
 * Values containing CR/LF are rejected to prevent header injection.
 */
export function applyHeaders(target: Headers, source: CloudExtensionHeaders): Headers {
  for (const [key, name] of Object.entries(HEADER_NAMES)) {
    const value = source[key as keyof CloudExtensionHeaders];
    if (value !== undefined) {
      target.set(name, headerValue(value));
    }
  }
  return target;
}

/**
 * Resolves a path against the configured base URL, rejecting anything that
 * could escape the configured origin (SSRF / path traversal).
 */
export function buildUrl(baseUrl: string, pathTemplate: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (/[\r\n]/.test(pathTemplate)) {
    throw new Error("Path must not contain CR or LF");
  }
  if (pathTemplate.includes("..")) {
    throw new Error(`Unsafe path: ${pathTemplate}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = pathTemplate.startsWith("/") ? pathTemplate : `/${pathTemplate}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  return url.toString();
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof SirikitMediaApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the SiriKit Cloud Media API 1.0.2. */
export class SirikitMediaClient {
  readonly baseUrl: string;
  private readonly headers: CloudExtensionHeaders;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: SirikitMediaClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /**
   * Low-level transport with retries, timeouts and abort support.
   * Returns `null` for body-less responses (204, 304).
   */
  async request<T>(
    method: string,
    path: string,
    body?: unknown,
    options: RequestOptions & { headers?: CloudExtensionHeaders } = {}
  ): Promise<T | null> {
    const url = buildUrl(this.baseUrl, path);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, body, options);
      } catch (err) {
        if (attempt >= this.maxRetries || options.signal?.aborted === true || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof SirikitMediaApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(
    method: string,
    url: string,
    body: unknown,
    options: RequestOptions & { headers?: CloudExtensionHeaders }
  ): Promise<T | null> {
    const headers = new Headers();
    applyHeaders(headers, this.headers);
    if (options.headers) {
      applyHeaders(headers, options.headers);
    }
    for (const [key, value] of Object.entries(options.extraHeaders ?? {})) {
      headers.set(key, headerValue(value));
    }
    headers.set("Accept", "application/json, application/jose");
    let payload: BodyInit | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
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
      if (response.status === 304) {
        return null;
      }
      if (!response.ok) {
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "");
        const error = new SirikitMediaApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
        const retryAfter = Number(response.headers.get("Retry-After") ?? "");
        if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
          error.retryAfterMs = Math.min(retryAfter * 1000, 5_000);
        }
        throw error;
      }
      if (response.status === 204 || text.length === 0) {
        return null;
      }
      return parseBody(text, response.headers.get("Content-Type") ?? "") as T;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  /**
   * `GET /configuration` - Configuration Resource.
   * Returns `null` when the server answers `304 Not Modified`.
   */
  getConfiguration(headers: CloudExtensionHeaders = {}, options: RequestOptions = {}): Promise<ExtensionConfig | null> {
    return this.request<ExtensionConfig>("GET", "/configuration", undefined, { ...options, headers });
  }

  /** `POST /intent/addMedia` - addMedia intent handling. */
  addMedia(
    invocations: readonly AddMediaIntentHandlingInvocation[],
    headers: CloudExtensionHeaders = {},
    options: RequestOptions = {}
  ): Promise<AddMediaIntentHandlingInvocationResponse[]> {
    return this.request<AddMediaIntentHandlingInvocationResponse[]>("POST", "/intent/addMedia", invocations, {
      ...options,
      headers,
    }) as Promise<AddMediaIntentHandlingInvocationResponse[]>;
  }

  /** `POST /intent/playMedia` - playMedia intent handling. */
  playMedia(
    invocations: readonly PlayMediaIntentHandlingInvocation[],
    headers: CloudExtensionHeaders = {},
    options: RequestOptions = {}
  ): Promise<PlayMediaIntentHandlingInvocationResponse[]> {
    return this.request<PlayMediaIntentHandlingInvocationResponse[]>("POST", "/intent/playMedia", invocations, {
      ...options,
      headers,
    }) as Promise<PlayMediaIntentHandlingInvocationResponse[]>;
  }

  /** `POST /intent/updateMediaAffinity` - updateMediaAffinity intent handling. */
  updateMediaAffinity(
    invocations: readonly UpdateMediaAffinityIntentHandlingInvocation[],
    headers: CloudExtensionHeaders = {},
    options: RequestOptions = {}
  ): Promise<UpdateMediaAffinityIntentHandlingInvocationResponse[]> {
    return this.request<UpdateMediaAffinityIntentHandlingInvocationResponse[]>(
      "POST",
      "/intent/updateMediaAffinity",
      invocations,
      { ...options, headers }
    ) as Promise<UpdateMediaAffinityIntentHandlingInvocationResponse[]>;
  }

  /**
   * `POST /queues/playMedia` - starts playback for a media request.
   * Returns `null` for `204 No Content`.
   */
  playMediaOnQueue(
    request: PlayMediaRequest,
    headers: CloudExtensionHeaders = {},
    options: RequestOptions = {}
  ): Promise<Queue | null> {
    return this.request<Queue>("POST", "/queues/playMedia", request, { ...options, headers });
  }

  /**
   * `POST /queues/updateActivity` - reports playback activity.
   * Returns `null` for `204 No Content`.
   */
  updateActivityOnQueue(
    request: UpdateActivityRequest,
    headers: CloudExtensionHeaders = {},
    options: RequestOptions = {}
  ): Promise<UpdateActivityResponse | null> {
    return this.request<UpdateActivityResponse>("POST", "/queues/updateActivity", request, { ...options, headers });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/configuration", operationId: "extensionConfiguration" },
  { method: "POST", path: "/intent/addMedia", operationId: "addMediaIntentHandling" },
  { method: "POST", path: "/intent/playMedia", operationId: "playMediaIntentHandling" },
  { method: "POST", path: "/intent/updateMediaAffinity", operationId: "updateMediaAffinityIntentHandling" },
  { method: "POST", path: "/queues/playMedia", operationId: "playMediaOnQueue" },
  { method: "POST", path: "/queues/updateActivity", operationId: "updateActivityOnQueue" },
];
