/**
 * Zero-dependency TypeScript SDK for the Google Cloud Video Intelligence API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-videointelligence-v1-openapi.json`.
 */
import type {
  AnnotateVideoRequest,
  GoogleApiSystemParameters,
  GoogleLongrunningCancelOperationRequest,
  GoogleLongrunningListOperationsResponse,
  GoogleLongrunningOperation,
  GoogleProtobufEmpty,
  ListOperationsQuery,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link VideoIntelligenceClient}. */
export interface VideoIntelligenceClientOptions {
  /** API root, defaults to `https://videointelligence.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token (an OAuth 2.0 access token). */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Developer API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  /** Values for the `{placeholder}` segments of the path template. */
  pathParams?: Record<string, string | number | boolean>;
  /** Query string parameters; `undefined` values are omitted. */
  query?: Record<string, string | number | boolean | undefined>;
  /** JSON body (objects are serialized) or an already-encoded body. */
  body?: unknown;
  /** Per-request header overrides. */
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class VideoIntelligenceError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VideoIntelligenceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://videointelligence.googleapis.com";

/** Rejects header values that could smuggle a second header (CRLF injection). */
function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Validates and encodes one path parameter.
 *
 * Google resource names legitimately contain `/` (e.g.
 * `projects/p/locations/l/operations/o`), so slashes are preserved, but
 * traversal segments, control characters and pre-encoded escapes are refused.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\") || raw.includes("%") || raw.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map(encodeURIComponent).join("/");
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
  if (err instanceof VideoIntelligenceError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Video Intelligence API v1. */
export class VideoIntelligenceClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: VideoIntelligenceClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query = this.apiKey === undefined ? opts.query : { key: this.apiKey, ...opts.query };
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof VideoIntelligenceError && err.retryAfterMs !== undefined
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
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new VideoIntelligenceError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- operations ---------------------------------------------------------

  /** `DELETE /v1/operations/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string, params?: GoogleApiSystemParameters): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>("DELETE", "/v1/operations/{name}", {
      pathParams: { name },
      query: { ...params },
    });
  }

  /** `GET /v1/operations/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string, params?: GoogleApiSystemParameters): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("GET", "/v1/operations/{name}", {
      pathParams: { name },
      query: { ...params },
    });
  }

  /** `POST /v1/operations/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(name: string, params?: GoogleApiSystemParameters): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>("POST", "/v1/operations/{name}:cancel", {
      pathParams: { name },
      query: { ...params },
    });
  }

  /** `DELETE /v1/{name}` - Deletes a long-running operation by resource name. */
  deleteProjectOperation(name: string, params?: GoogleApiSystemParameters): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: { ...params },
    });
  }

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation by resource name. */
  getProjectOperation(name: string, params?: GoogleApiSystemParameters): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("GET", "/v1/{name}", {
      pathParams: { name },
      query: { ...params },
    });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, query?: ListOperationsQuery): Promise<GoogleLongrunningListOperationsResponse> {
    return this.request<GoogleLongrunningListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query: { ...query },
    });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation by resource name. */
  cancelProjectOperation(
    name: string,
    body?: GoogleLongrunningCancelOperationRequest,
    params?: GoogleApiSystemParameters
  ): Promise<GoogleProtobufEmpty> {
    return this.request<GoogleProtobufEmpty>("POST", "/v1/{name}:cancel", {
      pathParams: { name },
      query: { ...params },
      body,
    });
  }

  // ---- videos -------------------------------------------------------------

  /** `POST /v1/videos:annotate` - Performs asynchronous video annotation. */
  annotateVideo(body: AnnotateVideoRequest, params?: GoogleApiSystemParameters): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/videos:annotate", {
      query: { ...params },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/operations/{name}", operationId: "videointelligence.operations.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/operations/{name}", operationId: "videointelligence.operations.projects.locations.operations.get" },
  { method: "POST", path: "/v1/operations/{name}:cancel", operationId: "videointelligence.operations.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/videos:annotate", operationId: "videointelligence.videos.annotate" },
  { method: "DELETE", path: "/v1/{name}", operationId: "videointelligence.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "videointelligence.projects.locations.operations.get" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "videointelligence.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "videointelligence.projects.locations.operations.cancel" },
];
