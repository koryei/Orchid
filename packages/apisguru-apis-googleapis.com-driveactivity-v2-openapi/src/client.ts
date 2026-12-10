/**
 * Zero-dependency TypeScript SDK for the Google Drive Activity API v2
 * (`apisguru-apis-googleapis.com-driveactivity-v2-openapi`).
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
  { method: "POST", path: "/v2/activity:query", operationId: "driveactivity.activity.query" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A time range during which something happened. */
export interface TimeRange {
  readonly startTime?: string;
  readonly endTime?: string;
}

/** Information about the actor of a Drive activity. */
export interface Actor {
  readonly user?: { readonly knownUser?: { readonly personName?: string; readonly isCurrentUser?: boolean } };
  readonly administrator?: Record<string, never>;
  readonly anonymous?: Record<string, never>;
  readonly system?: { readonly type?: string };
  readonly impersonation?: { readonly impersonatedUser?: unknown };
}

/** A lightweight reference to the target of activity. */
export interface TargetReference {
  readonly driveItem?: { readonly name?: string; readonly title?: string };
  readonly drive?: { readonly name?: string; readonly title?: string };
  readonly teamDrive?: { readonly name?: string; readonly title?: string };
}

/** Information about the target of activity. */
export interface Target {
  readonly driveItem?: {
    readonly name?: string;
    readonly title?: string;
    readonly mimeType?: string;
    readonly driveFolder?: { readonly type?: string };
  };
  readonly drive?: { readonly name?: string; readonly title?: string };
  readonly teamDrive?: { readonly name?: string; readonly title?: string };
  readonly fileComment?: { readonly legacyCommentId?: string; readonly linkToDiscussion?: string };
}

/** Data describing the type and additional information of an action. */
export interface ActionDetail {
  readonly create?: { readonly new?: Record<string, never>; readonly upload?: Record<string, never> };
  readonly edit?: Record<string, never>;
  readonly delete?: { readonly type?: string };
  readonly restore?: { readonly type?: string };
  readonly rename?: { readonly oldTitle?: string; readonly newTitle?: string };
  readonly move?: { readonly addedParents?: readonly TargetReference[]; readonly removedParents?: readonly TargetReference[] };
  readonly permissionChange?: { readonly addedPermissions?: readonly unknown[]; readonly removedPermissions?: readonly unknown[] };
  readonly comment?: { readonly post?: { readonly subtype?: string } };
  readonly settingsChange?: { readonly restrictionChanges?: readonly unknown[] };
}

/** Information about a single action. */
export interface Action {
  readonly actor?: Actor;
  readonly detail?: ActionDetail;
  readonly target?: Target;
  readonly timeRange?: TimeRange;
  readonly timestamp?: string;
}

/** A single Drive activity comprising one or more actions. */
export interface DriveActivity {
  readonly actions?: readonly Action[];
  readonly actors?: readonly Actor[];
  readonly targets?: readonly Target[];
  readonly primaryActionDetail?: ActionDetail;
  readonly timeRange?: TimeRange;
  readonly timestamp?: string;
}

/** How individual activities are consolidated. */
export interface ConsolidationStrategy {
  readonly none?: Record<string, never>;
  readonly legacy?: Record<string, never>;
}

/** Request body for `POST /v2/activity:query`. */
export interface QueryDriveActivityRequest {
  /** Return activities for this Drive item. The format is `items/ITEM_ID`. */
  readonly itemName?: string;
  /** Return activities for this Drive folder plus all descendants. */
  readonly ancestorName?: string;
  /** How to consolidate related actions that make up the activity. */
  readonly consolidationStrategy?: ConsolidationStrategy;
  /** Filter string, e.g. `time > 1452409200000 AND time <= 1492812924310`. */
  readonly filter?: string;
  /** Minimum number of activities desired in the response. */
  readonly pageSize?: number;
  /** Token identifying which page of results to return. */
  readonly pageToken?: string;
}

/** Response body of `POST /v2/activity:query`. */
export interface QueryDriveActivityResponse {
  readonly activities?: readonly DriveActivity[];
  readonly nextPageToken?: string;
}

/** Google common query parameters accepted by every operation. */
export interface GoogleQueryParams {
  /** OAuth access token. */
  access_token?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string for quota purposes (max 40 characters). */
  quotaUser?: string;
  /** V1 error format. */
  "$.xgafv"?: "1" | "2";
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.queryActivity}. */
export interface QueryActivityParams extends GoogleQueryParams {
  /** The query request body. */
  body?: QueryDriveActivityRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://driveactivity.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const GOOGLE_PARAM_KEYS: readonly (keyof GoogleQueryParams)[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
];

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

function googleQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const key of GOOGLE_PARAM_KEYS) {
    const value = params[key];
    if (value !== undefined) {
      query[key] = value;
    }
  }
  return query;
}

/**
 * Typed client for the Google Drive Activity API v2.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const page = await client.queryActivity({ body: { itemName: "items/123" } });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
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

  /**
   * `POST /v2/activity:query` — query past activity in Google Drive.
   *
   * @see https://developers.google.com/drive/activity/v2/reference/rest/v2/activity/query
   */
  async queryActivity(
    params: QueryActivityParams = {},
    options: RequestOptions = {}
  ): Promise<QueryDriveActivityResponse> {
    const query = googleQuery(params);
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    if (query.access_token === undefined && this.accessToken !== undefined) {
      query.access_token = this.accessToken;
    }
    return this.request<QueryDriveActivityResponse>(
      "POST",
      "/v2/activity:query",
      query,
      params.body ?? {},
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
        if (this.accessToken !== undefined && !headers.has("Authorization")) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const payload = JSON.stringify(body ?? {});
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
