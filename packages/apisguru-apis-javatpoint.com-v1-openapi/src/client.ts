/**
 * Zero-dependency TypeScript SDK for the Firebase Cloud Messaging API
 * (`apisguru-apis-javatpoint.com-v1-openapi`).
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
  { method: "POST", path: "/v1/{parent}/messages:send", operationId: "fcm.projects.messages.send" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary key/value payload. */
export type StringMap = Record<string, string>;

/** Represents a color in the RGBA color space. */
export interface Color {
  alpha?: number;
  red?: number;
  green?: number;
  blue?: number;
}

/** Settings to control notification LED. */
export interface LightSettings {
  color?: Color;
  lightOffDuration?: string;
  lightOnDuration?: string;
}

/** Notification to send to Android devices. */
export interface AndroidNotification {
  title?: string;
  body?: string;
  icon?: string;
  color?: string;
  sound?: string;
  tag?: string;
  clickAction?: string;
  image?: string;
  ticker?: string;
  sticky?: boolean;
  localOnly?: boolean;
  channelId?: string;
  eventTime?: string;
  notificationPriority?: string;
  visibility?: string;
  notificationCount?: number;
  lightSettings?: LightSettings;
  defaultSound?: boolean;
  defaultVibrateTimings?: boolean;
  defaultLightSettings?: boolean;
  vibrateTimings?: readonly string[];
  titleLocKey?: string;
  titleLocArgs?: readonly string[];
  bodyLocKey?: string;
  bodyLocArgs?: readonly string[];
  bypassProxyNotification?: boolean;
}

/** Options for features provided by the FCM SDK for Android. */
export interface AndroidFcmOptions {
  analyticsLabel?: string;
}

/** Android specific options for messages sent through the FCM connection server. */
export interface AndroidConfig {
  collapseKey?: string;
  priority?: string;
  ttl?: string;
  restrictedPackageName?: string;
  data?: StringMap;
  notification?: AndroidNotification;
  fcmOptions?: AndroidFcmOptions;
  directBootOk?: boolean;
}

/** Options for features provided by the FCM SDK for iOS. */
export interface ApnsFcmOptions {
  analyticsLabel?: string;
  image?: string;
}

/** Apple Push Notification Service specific options. */
export interface ApnsConfig {
  headers?: StringMap;
  payload?: Record<string, unknown>;
  fcmOptions?: ApnsFcmOptions;
}

/** Platform independent options for features provided by the FCM SDKs. */
export interface FcmOptions {
  analyticsLabel?: string;
}

/** Basic notification template to use across all platforms. */
export interface Notification {
  title?: string;
  body?: string;
  image?: string;
}

/** Options for features provided by the FCM SDK for Web. */
export interface WebpushFcmOptions {
  link?: string;
  analyticsLabel?: string;
}

/** Webpush protocol options. */
export interface WebpushConfig {
  headers?: StringMap;
  data?: StringMap;
  notification?: Record<string, unknown>;
  fcmOptions?: WebpushFcmOptions;
}

/** Message to send by Firebase Cloud Messaging Service. */
export interface Message {
  name?: string;
  data?: StringMap;
  notification?: Notification;
  android?: AndroidConfig;
  webpush?: WebpushConfig;
  apns?: ApnsConfig;
  fcmOptions?: FcmOptions;
  token?: string;
  topic?: string;
  condition?: string;
}

/** Request to send a message to specified target. */
export interface SendMessageRequest {
  message?: Message;
  validateOnly?: boolean;
}

/** Query parameters shared by every Google-style discovery endpoint. */
export interface GlobalQueryParams {
  /** V1 error format. */
  dollarXgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Required unless an OAuth 2.0 token is provided. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user, an arbitrary string up to 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.sendMessage}. */
export interface SendMessageParams extends GlobalQueryParams {
  /** Firebase project id, formatted as `projects/{project_id}`. */
  parent: string;
  /** Message to send. */
  body?: SendMessageRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://fcm.googleapis.com";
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

function encodeParent(parent: string): string {
  const trimmed = parent.trim().replace(/^\/+/, "").replace(/\/+$/, "");
  if (trimmed.length === 0) {
    throw new Error("parent is required");
  }
  if (trimmed.split("/").some((segment) => segment === ".." || segment === ".")) {
    throw new Error("parent must not contain path traversal segments");
  }
  return trimmed
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Typed client for the Firebase Cloud Messaging API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.FCM_TOKEN });
 * await client.sendMessage({ parent: "projects/my-project", body: { message: { topic: "weather" } } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (relative.includes("\\") || /(^|\/)\.\.?(\/|$)/.test(relative)) {
      throw new Error("Path traversal is not allowed");
    }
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
   * `POST /v1/{parent}/messages:send` — send a message to the specified target
   * (a registration token, topic or condition).
   */
  async sendMessage(params: SendMessageParams, options: RequestOptions = {}): Promise<Message> {
    const path = `/v1/${encodeParent(params.parent)}/messages:send`;
    const query: Record<string, QueryValue> = {
      "$.xgafv": params.dollarXgafv,
      access_token: params.accessToken,
      alt: params.alt,
      callback: params.callback,
      fields: params.fields,
      key: params.key ?? this.apiKey,
      oauth_token: params.oauthToken,
      prettyPrint: params.prettyPrint,
      quotaUser: params.quotaUser,
      upload_protocol: params.uploadProtocol,
      uploadType: params.uploadType,
    };
    return this.request<Message>("POST", path, query, params.body, options);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
