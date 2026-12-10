/**
 * Zero-dependency TypeScript SDK for the Google Cloud Advisory Notifications API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-advisorynotifications-v1-openapi.json`.
 */
import type {
  ListNotificationsResponse,
  Notification,
  NotificationView,
  Settings,
  SystemQueryParameters,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AdvisoryNotificationsClient}. */
export interface AdvisoryNotificationsClientOptions {
  /** API root, defaults to `https://advisorynotifications.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async access token supplier, invoked before every request (supports refresh). */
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
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AdvisoryNotificationsApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AdvisoryNotificationsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://advisorynotifications.googleapis.com";

function assertNoControlChars(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`${label} must not contain CR, LF or NUL characters`);
  }
  return value;
}

/**
 * Encodes one resource name segment-wise. Google resource names legitimately
 * contain `/` (`organizations/{org}/locations/{location}/notifications/{id}`),
 * so each segment is encoded separately and traversal segments are rejected.
 */
function encodeResourceName(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  assertNoControlChars(raw, "Path parameter");
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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
    return encodeResourceName(String(value));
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
  if (err instanceof AdvisoryNotificationsApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Advisory Notifications API v1. */
export class AdvisoryNotificationsClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AdvisoryNotificationsClientOptions = {}) {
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
          err instanceof AdvisoryNotificationsApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, assertNoControlChars(value, "Header value"));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, assertNoControlChars(value, "Header value"));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", assertNoControlChars(`Bearer ${bearer}`, "Authorization header"));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData) {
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
      const error = new AdvisoryNotificationsApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `GET /v1/{name}` - Gets a notification.
   *
   * `name` is a full resource name such as
   * `organizations/{organization}/locations/{location}/notifications/{notification}`.
   */
  getNotification(
    name: string,
    options: { languageCode?: string } & SystemQueryParameters = {}
  ): Promise<Notification> {
    const { languageCode, ...system } = options;
    return this.request<Notification>("GET", "/v1/{name}", {
      pathParams: { name },
      query: { languageCode, ...system },
    });
  }

  /**
   * `PATCH /v1/{name}` - Update notification settings.
   *
   * `name` is `organizations/{organization}/locations/{location}/settings`.
   */
  updateSettings(name: string, body: Settings, system: SystemQueryParameters = {}): Promise<Settings> {
    return this.request<Settings>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: { ...system },
      body,
    });
  }

  /**
   * `GET /v1/{parent}/notifications` - Lists notifications under a given parent.
   *
   * `parent` is `organizations/{organization}/locations/{location}` or
   * `projects/{project}/locations/{location}`.
   */
  listNotifications(
    parent: string,
    options: {
      languageCode?: string;
      pageSize?: number;
      pageToken?: string;
      view?: NotificationView;
    } & SystemQueryParameters = {}
  ): Promise<ListNotificationsResponse> {
    const { languageCode, pageSize, pageToken, view, ...system } = options;
    return this.request<ListNotificationsResponse>("GET", "/v1/{parent}/notifications", {
      pathParams: { parent },
      query: { languageCode, pageSize, pageToken, view, ...system },
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "advisorynotifications.projects.locations.notifications.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "advisorynotifications.organizations.locations.updateSettings",
  },
  {
    method: "GET",
    path: "/v1/{parent}/notifications",
    operationId: "advisorynotifications.projects.locations.notifications.list",
  },
];
