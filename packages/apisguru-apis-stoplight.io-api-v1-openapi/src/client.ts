/**
 * Zero-dependency TypeScript SDK for the Stoplight API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * No runtime npm dependencies.
 *
 * Every operation is declared in {@link SDK_ENDPOINTS} with 100% parity
 * against `specs/valid/apisguru-apis-stoplight.io-api-v1-openapi.json`.
 */
import type {
  AnonPublishRequest,
  AnonPublishResponse,
  ExportFormat,
  ExportResponse,
  ImportRequest,
  ImportResponse,
  PublishResponse,
  UnpublishResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link StoplightClient}. */
export interface StoplightClientOptions {
  /** API root, defaults to `https://api.stoplight.io/v1`. */
  baseUrl?: string;
  /** Static API key sent in the `Authorization` header. */
  token?: string;
  /** Async API key supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class StoplightApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StoplightApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://api.stoplight.io/v1";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof StoplightApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Stoplight API v1. */
export class StoplightClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: StoplightClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof StoplightApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const credential = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (credential) {
      headers.set("Authorization", rejectHeaderInjection(credential));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (
        typeof opts.body === "string" ||
        opts.body instanceof FormData ||
        opts.body instanceof URLSearchParams ||
        opts.body instanceof Blob ||
        opts.body instanceof ArrayBuffer
      ) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, {
        method,
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new StoplightApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /** `POST /versions/publish/anon` - Anonymously publish a specification to API Docs. */
  publishAnonymous(body: AnonPublishRequest): Promise<AnonPublishResponse> {
    return this.request<AnonPublishResponse>("POST", "/versions/publish/anon", { body });
  }

  /** `GET /versions/{versionId}/export/{format}` - Export a version to a specification format. */
  exportVersion(versionId: string, format: ExportFormat): Promise<ExportResponse> {
    return this.request<ExportResponse>("GET", "/versions/{versionId}/export/{format}", {
      pathParams: { versionId, format },
    });
  }

  /** `PUT /versions/{versionId}/import` - Import a specification into an existing version. */
  importVersion(versionId: string, body: ImportRequest): Promise<ImportResponse> {
    return this.request<ImportResponse>("PUT", "/versions/{versionId}/import", {
      pathParams: { versionId },
      body,
    });
  }

  /** `POST /versions/{versionId}/publish` - Re-publish a version using stored settings. */
  publishVersion(versionId: string): Promise<PublishResponse> {
    return this.request<PublishResponse>("POST", "/versions/{versionId}/publish", {
      pathParams: { versionId },
    });
  }

  /** `PUT /versions/{versionId}/unpublish` - Unpublish the documentation of a version. */
  unpublishVersion(versionId: string): Promise<UnpublishResponse> {
    return this.request<UnpublishResponse>("PUT", "/versions/{versionId}/unpublish", {
      pathParams: { versionId },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/versions/publish/anon", operationId: "publishAnonymous" },
  { method: "GET", path: "/versions/{versionId}/export/{format}", operationId: "exportVersion" },
  { method: "PUT", path: "/versions/{versionId}/import", operationId: "importVersion" },
  { method: "POST", path: "/versions/{versionId}/publish", operationId: "publishVersion" },
  { method: "PUT", path: "/versions/{versionId}/unpublish", operationId: "unpublishVersion" },
];
