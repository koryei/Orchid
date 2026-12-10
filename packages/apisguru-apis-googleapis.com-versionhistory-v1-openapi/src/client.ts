/**
 * Zero-dependency TypeScript SDK for the Version History API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link VersionHistoryClient}. */
export interface ClientOptions {
  /** API root; defaults to `https://versionhistory.googleapis.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Standard Google API system parameters accepted by every endpoint. */
export interface SystemParameters {
  /** V1 error format ("1" or "2"). */
  dollarXgafv?: "1" | "2";
  /** OAuth access token (alternative to the client access token). */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Partial-response field selector. */
  fields?: string;
  /** API key for this call. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Pretty-print the response. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications. */
  quotaUser?: string;
  /** Upload protocol (only meaningful for upload endpoints). */
  uploadProtocol?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
}

/** Pagination and filtering options shared by the list endpoints. */
export interface ListOptions extends SystemParameters {
  /** Maximum number of resources to return in one page. */
  pageSize?: number;
  /** Token from a previous call used to fetch the next page. */
  pageToken?: string;
  /** Filter expression, e.g. `channel<=beta, version >= 80`. */
  filter?: string;
  /** Ordering expression, e.g. `starttime asc`. */
  orderBy?: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** A `google-datetime` timestamp interval. */
export interface Interval {
  /** Exclusive end of the interval (RFC 3339). */
  endTime?: string;
  /** Inclusive start of the interval (RFC 3339). */
  startTime?: string;
}

/** Channel type discriminator. */
export type ChannelType =
  | "CHANNEL_TYPE_UNSPECIFIED"
  | "STABLE"
  | "BETA"
  | "DEV"
  | "CANARY"
  | "CANARY_ASAN"
  | "ALL"
  | "EXTENDED"
  | "LTS"
  | "LTC";

/** Platform type discriminator. */
export type PlatformType =
  | "PLATFORM_TYPE_UNSPECIFIED"
  | "WIN"
  | "WIN64"
  | "MAC"
  | "LINUX"
  | "ANDROID"
  | "WEBVIEW"
  | "IOS"
  | "ALL"
  | "MAC_ARM64"
  | "LACROS"
  | "LACROS_ARM32"
  | "CHROMEOS"
  | "LACROS_ARM64"
  | "FUCHSIA";

/** Each Channel is owned by a Platform and owns a collection of versions. */
export interface Channel {
  /** Type of channel. */
  channelType?: ChannelType;
  /** Channel name: `{product}/platforms/{platform}/channels/{channel}`. */
  name?: string;
}

/** Each Platform is owned by a Product and owns a collection of channels. */
export interface Platform {
  /** Platform name: `{product}/platforms/{platform}`. */
  name?: string;
  /** Type of platform. */
  platformType?: PlatformType;
}

/** Each Version is owned by a Channel and owns a collection of releases. */
export interface Version {
  /** Version name: `{product}/platforms/{platform}/channels/{channel}/versions/{version}`. */
  name?: string;
  /** Version number, e.g. `84.0.4147.38`. */
  version?: string;
}

/** A Release is owned by a Version. */
export interface Release {
  /** Rollout fraction in `[0, 1]`. */
  fraction?: number;
  /** Rollout fraction group (int64 encoded as a string). */
  fractionGroup?: string;
  /** Release name including the `releases/{release}` segment. */
  name?: string;
  /** Timestamp interval of when the release was live. */
  serving?: Interval;
  /** Version number of this release. */
  version?: string;
}

/** Response message for `ListChannels`. */
export interface ListChannelsResponse {
  channels?: Channel[];
  nextPageToken?: string;
}

/** Response message for `ListPlatforms`. */
export interface ListPlatformsResponse {
  nextPageToken?: string;
  platforms?: Platform[];
}

/** Response message for `ListReleases`. */
export interface ListReleasesResponse {
  nextPageToken?: string;
  releases?: Release[];
}

/** Response message for `ListVersions`. */
export interface ListVersionsResponse {
  nextPageToken?: string;
  versions?: Version[];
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

const DEFAULT_BASE_URL = "https://versionhistory.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_SEGMENT = /(^\.\.?$|%2e|%2f|[\u0000-\u001f\u007f\\])/i;
const CRLF = /[\r\n\u0000]/;

const SYSTEM_PARAM_NAMES: Readonly<Record<keyof SystemParameters, string>> = {
  dollarXgafv: "$.xgafv",
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  key: "key",
  oauthToken: "oauth_token",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadProtocol: "upload_protocol",
  uploadType: "uploadType",
};

/** Convert typed list/system options into raw query parameters. */
export function toQuery(options: ListOptions = {}): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, name] of Object.entries(SYSTEM_PARAM_NAMES)) {
    const value = options[key as keyof SystemParameters];
    if (value !== undefined) {
      query[name] = value;
    }
  }
  if (options.pageSize !== undefined) {
    query["pageSize"] = options.pageSize;
  }
  if (options.pageToken !== undefined) {
    query["pageToken"] = options.pageToken;
  }
  if (options.filter !== undefined) {
    query["filter"] = options.filter;
  }
  if (options.orderBy !== undefined) {
    query["orderBy"] = options.orderBy;
  }
  return query;
}

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a path parameter. Google resource names are slash separated
 * (`chrome/platforms/win/channels/beta`), so each segment is encoded on its own
 * while dot segments, control characters and backslashes are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      if (UNSAFE_SEGMENT.test(segment)) {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Version History API.
 *
 * @example
 * const client = new VersionHistoryClient({ apiKey });
 * const page = await client.listPlatforms("chrome");
 */
export class VersionHistoryClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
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
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (this.apiKey !== undefined) {
      url.searchParams.set("key", this.apiKey);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `GET /v1/{parent}/channels` (`versionhistory.platforms.channels.list`). */
  listChannels(parent: string, options: ListOptions = {}): Promise<ListChannelsResponse> {
    return this.request<ListChannelsResponse>("GET", "/v1/{parent}/channels", { parent }, {
      query: toQuery(options),
    });
  }

  /** `GET /v1/{parent}/platforms` (`versionhistory.platforms.list`). */
  listPlatforms(parent: string, options: ListOptions = {}): Promise<ListPlatformsResponse> {
    return this.request<ListPlatformsResponse>("GET", "/v1/{parent}/platforms", { parent }, {
      query: toQuery(options),
    });
  }

  /** `GET /v1/{parent}/versions` (`versionhistory.platforms.channels.versions.list`). */
  listVersions(parent: string, options: ListOptions = {}): Promise<ListVersionsResponse> {
    return this.request<ListVersionsResponse>("GET", "/v1/{parent}/versions", { parent }, {
      query: toQuery(options),
    });
  }

  /** `GET /v1/{parent}/releases` (`versionhistory.platforms.channels.versions.releases.list`). */
  listReleases(parent: string, options: ListOptions = {}): Promise<ListReleasesResponse> {
    return this.request<ListReleasesResponse>("GET", "/v1/{parent}/releases", { parent }, {
      query: toQuery(options),
    });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);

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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

/** Convenience factory mirroring `new VersionHistoryClient(options)`. */
export function createClient(options: ClientOptions = {}): VersionHistoryClient {
  return new VersionHistoryClient(options);
}
