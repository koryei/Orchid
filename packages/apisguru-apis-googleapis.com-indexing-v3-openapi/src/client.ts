/**
 * Zero-dependency TypeScript SDK for the Web Search Indexing API v3
 * (`apisguru-apis-googleapis.com-indexing-v3-openapi`).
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
  { method: "GET", path: "/v3/urlNotifications/metadata", operationId: "indexing.urlNotifications.getMetadata" },
  { method: "POST", path: "/v3/urlNotifications:publish", operationId: "indexing.urlNotifications.publish" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The URL life cycle event Google is notified about. */
export type NotificationType = "URL_NOTIFICATION_TYPE_UNSPECIFIED" | "URL_UPDATED" | "URL_DELETED";

/**
 * `UrlNotification` describes one event in the life cycle of a Web Document.
 */
export interface UrlNotification {
  /** Creation timestamp, ignored when sent by a caller. */
  readonly notifyTime?: string;
  /** The URL life cycle event Google is being notified about. */
  readonly type?: NotificationType;
  /** The URL the notification refers to. */
  readonly url?: string;
}

/** Summary of the most recent notifications received for a URL. */
export interface UrlNotificationMetadata {
  /** Latest notification received with type `URL_REMOVED`. */
  readonly latestRemove?: UrlNotification;
  /** Latest notification received with type `URL_UPDATED`. */
  readonly latestUpdate?: UrlNotification;
  /** URL to which this metadata refers. */
  readonly url?: string;
}

/** Output for a publish call. */
export interface PublishUrlNotificationResponse {
  /** Description of the notification events received for this URL. */
  readonly urlNotificationMetadata?: UrlNotificationMetadata;
}

/** Google API "V1 error format" selector. */
export type XgafvFormat = "1" | "2";

/** Data format for the response. */
export type AltFormat = "json" | "media" | "proto";

/**
 * Common Google API system parameters accepted by every operation.
 * `$`-prefixed keys are exposed under their camelCase field name.
 */
export interface CommonParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: XgafvFormat;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota-accounting identifier (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  uploadType?: string;
}

/** Parameters accepted by {@link IndexingClient.getMetadata}. */
export interface GetMetadataParams extends CommonParams {
  /** URL that is being queried. */
  url?: string;
}

/** Parameters accepted by {@link IndexingClient.publish}. */
export interface PublishParams extends CommonParams {
  /** The notification describing the URL life cycle event. */
  body?: UrlNotification;
}

/** Constructor options for {@link IndexingClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://indexing.googleapis.com/";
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Web Search Indexing API v3.
 *
 * @example
 * const client = new IndexingClient({ accessToken: token });
 * await client.publish({ body: { url: "https://example.com/a", type: "URL_UPDATED" } });
 */
export class IndexingClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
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

  /** `GET /v3/urlNotifications/metadata` — metadata for a previously notified URL. */
  async getMetadata(
    params: GetMetadataParams = {},
    options: RequestOptions = {}
  ): Promise<UrlNotificationMetadata> {
    return this.request<UrlNotificationMetadata>(
      "GET",
      "/v3/urlNotifications/metadata",
      { url: params.url, ...commonQuery(params) },
      undefined,
      options
    );
  }

  /** `POST /v3/urlNotifications:publish` — notify Google that a URL changed. */
  async publish(
    params: PublishParams = {},
    options: RequestOptions = {}
  ): Promise<PublishUrlNotificationResponse> {
    return this.request<PublishUrlNotificationResponse>(
      "POST",
      "/v3/urlNotifications:publish",
      commonQuery(params),
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new IndexingClient(options)`. */
export function createClient(options: ClientOptions = {}): IndexingClient {
  return new IndexingClient(options);
}
