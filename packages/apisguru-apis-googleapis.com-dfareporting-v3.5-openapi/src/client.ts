/**
 * Zero-dependency TypeScript SDK for the Campaign Manager 360 API
 * (`apisguru-apis-googleapis.com-dfareporting-v3.5-openapi`).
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
    method: "POST",
    path: "/userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets",
    operationId: "dfareporting.media.upload",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Binary payload accepted by the media upload endpoint. */
export type MediaBody = string | ArrayBuffer | Uint8Array | Blob;

/** V1 error format selector (`$.xgafv`). */
export type Xgafv = "1" | "2";

/** Data format selector (`alt`). */
export type AltFormat = "json" | "media" | "proto";

/** Creative Asset ID. */
export interface CreativeAssetId {
  name?: string;
  type?: "IMAGE" | "FLASH" | "VIDEO" | "HTML" | "HTML_IMAGE" | "AUDIO";
}

/** Click-through URL. */
export interface CreativeClickThroughUrl {
  computedClickThroughUrl?: string;
  customClickThroughUrl?: string;
  landingPageId?: string;
}

/** Represents a DimensionValue resource. */
export interface DimensionValue {
  dimensionName?: string;
  etag?: string;
  id?: string;
  kind?: string;
  matchType?: "EXACT" | "BEGINS_WITH" | "CONTAINS" | "WILDCARD_EXPRESSION";
  value?: string;
}

/** Represents the dimensions of ads, placements, creatives, or creative assets. */
export interface Size {
  height?: number;
  iab?: boolean;
  id?: string;
  kind?: string;
  width?: number;
}

/** Offset Position. */
export interface OffsetPosition {
  left?: number;
  top?: number;
}

/** Popup Window Properties. */
export interface PopupWindowProperties {
  dimension?: Size;
  offset?: OffsetPosition;
  positionType?: "CENTER" | "COORDINATES";
  showAddressBar?: boolean;
  showMenuBar?: boolean;
  showScrollBar?: boolean;
  showStatusBar?: boolean;
  showToolBar?: boolean;
  title?: string;
}

/** Creative Custom Event. */
export interface CreativeCustomEvent {
  advertiserCustomEventId?: string;
  advertiserCustomEventName?: string;
  advertiserCustomEventType?: "ADVERTISER_EVENT_TIMER" | "ADVERTISER_EVENT_EXIT" | "ADVERTISER_EVENT_COUNTER";
  artworkLabel?: string;
  artworkType?: "ARTWORK_TYPE_FLASH" | "ARTWORK_TYPE_HTML5" | "ARTWORK_TYPE_MIXED" | "ARTWORK_TYPE_IMAGE";
  exitClickThroughUrl?: CreativeClickThroughUrl;
  id?: string;
  popupWindowProperties?: PopupWindowProperties;
  targetType?: "TARGET_BLANK" | "TARGET_TOP" | "TARGET_SELF" | "TARGET_PARENT" | "TARGET_POPUP";
  videoReportingId?: string;
}

/** Creative Click Tag. */
export interface ClickTag {
  clickThroughUrl?: CreativeClickThroughUrl;
  eventName?: string;
  name?: string;
}

/** Extra information added to operations that support Scotty media requests. */
export interface MediaRequestInfo {
  currentBytes?: string;
  customData?: string;
  diffObjectVersion?: string;
  finalStatus?: number;
  notificationType?: "START" | "PROGRESS" | "END" | "RESPONSE_SENT" | "ERROR";
  requestId?: string;
  requestReceivedParamsServingInfo?: string;
  totalBytes?: string;
  totalBytesIsEstimated?: boolean;
}

/** Media response metadata returned by the media backends. */
export interface MediaResponseInfo {
  customData?: string;
  dataStorageTransform?: string;
  dynamicDropTarget?: string;
  dynamicDropzone?: string;
  requestClass?: "UNKNOWN_REQUEST_CLASS" | "LATENCY_SENSITIVE" | "PRODUCTION_BATCH" | "BEST_EFFORT";
  scottyAgentUserId?: string;
  scottyCustomerLog?: string;
  trafficClassField?: "BE1" | "AF1" | "AF2" | "AF3" | "AF4" | "NC1" | "NC0" | "BE0" | "LLQ" | "LLQ1" | "LLQ2";
  verifyHashFromHeader?: boolean;
}

/** CreativeAssets contains properties of a creative asset file. */
export interface CreativeAssetMetadata {
  assetIdentifier?: CreativeAssetId;
  clickTags?: ClickTag[];
  counterCustomEvents?: CreativeCustomEvent[];
  detectedFeatures?: string[];
  exitCustomEvents?: CreativeCustomEvent[];
  id?: string;
  idDimensionValue?: DimensionValue;
  kind?: string;
  mediaRequestInfo?: MediaRequestInfo;
  mediaResponseInfo?: MediaResponseInfo;
  richMedia?: boolean;
  timerCustomEvents?: CreativeCustomEvent[];
  warnedValidationRules?: string[];
}

/** Parameters accepted by {@link OrchidClient.uploadCreativeAsset}. */
export interface UploadCreativeAssetParams {
  /** User profile ID associated with this request. */
  profileId: string;
  /** Advertiser ID of this creative. */
  advertiserId: string;
  /** Raw asset bytes (application/octet-stream). */
  body: MediaBody;
  /** Content type of the upload, defaults to `application/octet-stream`. */
  contentType?: string;
  /** V1 error format. */
  xgafv?: Xgafv;
  /** OAuth access token (query parameter). */
  accessToken?: string;
  /** Data format for response. */
  alt?: AltFormat;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for this request. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota user for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (raw, multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol (media, multipart). */
  uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as a bearer header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://dfareporting.googleapis.com/dfareporting/v3.5";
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

function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = values[name];
    if (value === undefined) {
      return match;
    }
    return encodeURIComponent(value);
  });
}

function toBodyInit(body: MediaBody): BodyInit {
  if (typeof body === "string" || body instanceof Blob) {
    return body;
  }
  if (body instanceof ArrayBuffer) {
    return body;
  }
  const buffer = new ArrayBuffer(body.byteLength);
  new Uint8Array(buffer).set(body);
  return buffer;
}

/**
 * Typed client for the Campaign Manager 360 API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const asset = await client.uploadCreativeAsset({
 *   profileId: "1234",
 *   advertiserId: "5678",
 *   body: bytes,
 * });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [param, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(param, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets`
   * Inserts a new creative asset (`dfareporting.media.upload`).
   */
  async uploadCreativeAsset(
    params: UploadCreativeAssetParams,
    options: RequestOptions = {}
  ): Promise<CreativeAssetMetadata> {
    const path = fillPath("/userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets", {
      profileId: params.profileId,
      advertiserId: params.advertiserId,
    });
    const query: Record<string, QueryValue> = {
      "$.xgafv": params.xgafv,
      access_token: params.accessToken ?? this.accessToken,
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
    return this.request<CreativeAssetMetadata>(
      "POST",
      path,
      query,
      params.body,
      params.contentType ?? "application/octet-stream",
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: MediaBody | undefined,
    contentType: string,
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
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = toBodyInit(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
