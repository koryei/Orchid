/**
 * Zero-dependency TypeScript SDK for the Firebase Cloud Messaging Data API
 * (`apisguru-apis-googleapis.com-fcmdata-v1beta1-openapi`).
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
  {
    method: "GET",
    path: "/v1beta1/{parent}/deliveryData",
    operationId: "fcmdata.projects.androidApps.deliveryData.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Represents a whole or partial calendar date. */
export interface GoogleTypeDate {
  readonly year?: number;
  readonly month?: number;
  readonly day?: number;
}

/** Delivery performance percentages for successfully delivered messages. */
export interface DeliveryPerformancePercents {
  readonly delayedDeviceDoze?: number;
  readonly delayedDeviceOffline?: number;
  readonly delayedMessageThrottled?: number;
  readonly delayedUserStopped?: number;
  readonly deliveredNoDelay?: number;
}

/** Additional general insights about message delivery. */
export interface MessageInsightPercents {
  readonly priorityLowered?: number;
}

/** Mutually exclusive breakdown of message delivery outcomes. */
export interface MessageOutcomePercents {
  readonly delivered?: number;
  readonly droppedAppForceStopped?: number;
  readonly droppedDeviceInactive?: number;
  readonly droppedTooManyPendingMessages?: number;
  readonly pending?: number;
}

/** Data detailing messaging delivery. */
export interface FirebaseFcmData {
  readonly countMessagesAccepted?: string;
  readonly deliveryPerformancePercents?: DeliveryPerformancePercents;
  readonly messageInsightPercents?: MessageInsightPercents;
  readonly messageOutcomePercents?: MessageOutcomePercents;
}

/** Message delivery data for a given date, app and analytics label combination. */
export interface AndroidDeliveryData {
  readonly analyticsLabel?: string;
  readonly appId?: string;
  readonly data?: FirebaseFcmData;
  readonly date?: GoogleTypeDate;
}

/** Response message for ListAndroidDeliveryData. */
export interface ListAndroidDeliveryDataResponse {
  readonly androidDeliveryData?: readonly AndroidDeliveryData[];
  readonly nextPageToken?: string;
}

/** Optional query parameters shared by every Google API method. */
export interface GoogleQueryOptions {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly upload_protocol?: string;
  readonly uploadType?: string;
}

/** Query parameters for `projects.androidApps.deliveryData.list`. */
export interface ListDeliveryDataParams extends GoogleQueryOptions {
  /** The maximum number of entries to return (server caps at 10,000). */
  readonly pageSize?: number;
  /** A page token received from a previous list call. */
  readonly pageToken?: string;
}

/** Constructor options for {@link FcmDataClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization` when provided. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://fcmdata.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map((segment) => encodeURIComponent(segment)).join("/");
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

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      out[key] = value as QueryValue;
    }
  }
  return out;
}

/**
 * Typed client for the Firebase Cloud Messaging Data API.
 *
 * @example
 * const client = new FcmDataClient({ accessToken: process.env.TOKEN });
 * const page = await client.listDeliveryData("projects/demo/androidApps/com.demo");
 */
export class FcmDataClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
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
   * `GET /v1beta1/{parent}/deliveryData` — list aggregate delivery data for
   * the given Android application.
   *
   * @param parent Required. `projects/{project_id}/androidApps/{app_id}`.
   * @param params Optional paging and Google API query parameters.
   */
  async listDeliveryData(
    parent: string,
    params: ListDeliveryDataParams = {},
    options: RequestOptions = {}
  ): Promise<ListAndroidDeliveryDataResponse> {
    return this.request<ListAndroidDeliveryDataResponse>(
      "GET",
      "/v1beta1/{parent}/deliveryData",
      { parent },
      toQuery(params),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.accessToken) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new FcmDataClient(options)`. */
export function createClient(options: ClientOptions = {}): FcmDataClient {
  return new FcmDataClient(options);
}
