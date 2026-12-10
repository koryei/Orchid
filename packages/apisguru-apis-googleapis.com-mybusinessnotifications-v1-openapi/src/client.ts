/**
 * Zero-dependency TypeScript SDK for the My Business Notifications API
 * (`apisguru-apis-googleapis.com-mybusinessnotifications-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The only operation resources are notification settings of a business
 * account, addressed by the resource name `accounts/{accountId}/notificationSetting`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the My Business Notifications document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "mybusinessnotifications.accounts.getNotificationSetting",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "mybusinessnotifications.accounts.updateNotificationSetting",
  },
];

/** Notification types an account can subscribe to. */
export type NotificationType =
  | "NOTIFICATION_TYPE_UNSPECIFIED"
  | "GOOGLE_UPDATE"
  | "NEW_REVIEW"
  | "UPDATED_REVIEW"
  | "NEW_CUSTOMER_MEDIA"
  | "NEW_QUESTION"
  | "UPDATED_QUESTION"
  | "NEW_ANSWER"
  | "UPDATED_ANSWER"
  | "DUPLICATE_LOCATION"
  | "LOSS_OF_VOICE_OF_MERCHANT"
  | "VOICE_OF_MERCHANT_UPDATED";

/**
 * A Google Pub/Sub topic where notifications are published when a location is
 * updated or has a new review. There is one notification setting per account.
 */
export interface NotificationSetting {
  /** `accounts/{account_id}/notificationSetting`. */
  readonly name?: string;
  /** Types of notifications sent to the Pub/Sub topic. */
  readonly notificationTypes?: readonly NotificationType[];
  /** Pub/Sub topic receiving the notifications. */
  readonly pubsubTopic?: string;
}

/** V1 error format selector (`$.xgafv`). */
export type Xgafv = "1" | "2";

/** Data format for the response. */
export type Alt = "json" | "media" | "proto";

/** Google-standard query parameters shared by every operation. */
export interface GoogleQueryParams {
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: Alt;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (e.g. `raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. `media`, `multipart`). */
  uploadType?: string;
}

/** Arguments of `GET /v1/{name}`. */
export interface GetNotificationSettingParams {
  /** Resource name of the notification setting, e.g. `accounts/123/notificationSetting`. */
  name: string;
  /** Google-standard query parameters. */
  query?: GoogleQueryParams;
}

/** Arguments of `PATCH /v1/{name}`. */
export interface UpdateNotificationSettingParams {
  /** Resource name this setting is for: `accounts/{account_id}/notificationSetting`. */
  name: string;
  /** Specific fields to update; the only editable field is `notification_setting`. */
  updateMask?: string;
  /** Setting payload. Omit to send an empty body. */
  body?: NotificationSetting;
  /** Google-standard query parameters. */
  query?: GoogleQueryParams;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

const DEFAULT_BASE_URL = "https://mybusinessnotifications.googleapis.com";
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

/**
 * Encode a resource-name path value segment by segment: `/` stays a path
 * separator (Google resource names are multi-segment) while `.`/`..` segments
 * and empty segments are rejected so path traversal is impossible.
 */
function encodePathValue(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter "${name}" must not be empty`);
  }
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error(`Path parameter "${name}" contains an empty segment`);
      }
      if (segment === "." || segment === "..") {
        throw new Error(`Path parameter "${name}" contains a traversal segment`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${key}"`);
    }
    return encodePathValue(key, value);
  });
}

function toQuery(params: GoogleQueryParams | undefined): Record<string, QueryValue> {
  if (params === undefined) {
    return {};
  }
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
 * Typed client for the My Business Notifications API.
 *
 * @example
 * const client = new OrchidClient();
 * const setting = await client.getNotificationSetting({ name: "accounts/123/notificationSetting" });
 */
export class OrchidClient {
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

  /** `GET /v1/{name}` — returns the Pub/Sub notification settings of an account. */
  getNotificationSetting(
    params: GetNotificationSettingParams,
    options: RequestOptions = {}
  ): Promise<NotificationSetting> {
    return this.request<NotificationSetting>("GET", fillPath("/v1/{name}", { name: params.name }), {
      query: toQuery(params.query),
      signal: options.signal,
    });
  }

  /** `PATCH /v1/{name}` — sets the Pub/Sub topic and notification types of an account. */
  updateNotificationSetting(
    params: UpdateNotificationSettingParams,
    options: RequestOptions = {}
  ): Promise<NotificationSetting> {
    const query: Record<string, QueryValue> = { ...toQuery(params.query) };
    if (params.updateMask !== undefined) {
      query.updateMask = params.updateMask;
    }
    return this.request<NotificationSetting>("PATCH", fillPath("/v1/{name}", { name: params.name }), {
      query,
      json: params.body,
      signal: options.signal,
    });
  }

  private async request<T>(
    method: string,
    path: string,
    init: {
      query?: Record<string, QueryValue>;
      json?: unknown;
      signal?: AbortSignal;
    }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        let body: BodyInit | undefined;
        if (init.json !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.json);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          requestInit.body = body;
        }
        const response = await this.fetchFn(url, requestInit);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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
