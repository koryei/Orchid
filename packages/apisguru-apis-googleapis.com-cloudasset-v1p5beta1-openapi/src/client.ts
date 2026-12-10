/**
 * Zero-dependency TypeScript SDK for the Google Cloud Asset API
 * (`apisguru-apis-googleapis.com-cloudasset-v1p5beta1-openapi`, version v1p5beta1).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (`paths`). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/v1p5beta1/{parent}/assets",
    operationId: "cloudasset.assets.list",
  },
];

/** API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://cloudasset.googleapis.com";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The `$.xgafv` error format selector. */
export type XgafvFormat = "1" | "2";

/** The `alt` response data format selector. */
export type AltFormat = "json" | "media" | "proto";

/** The `contentType` asset content selector. */
export type AssetContentType =
  | "CONTENT_TYPE_UNSPECIFIED"
  | "RESOURCE"
  | "IAM_POLICY"
  | "ORG_POLICY"
  | "ACCESS_POLICY";

/**
 * Query parameters shared by every method of the API
 * (`components.parameters` in the OpenAPI document).
 */
export interface GlobalParams {
  /** `$.xgafv` — V1 error format. */
  xgafv?: XgafvFormat;
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: AltFormat;
  /** `callback` — JSONP callback name. */
  callback?: string;
  /** `fields` — selector for a partial response. */
  fields?: string;
  /** `key` — API key. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — pretty-printed response with indentation. */
  prettyPrint?: boolean;
  /** `quotaUser` — quota identifier for the request (max 40 characters). */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
}

/** Parameters accepted by {@link CloudAssetClient.listAssets}. */
export interface ListAssetsParams extends GlobalParams {
  /**
   * Required. Organization or project the assets belong to.
   * Format: `organizations/[organization-number]`, `projects/[project-id]`
   * or `projects/[project-number]`.
   */
  parent: string;
  /**
   * Asset types to snapshot, e.g. `compute.googleapis.com/Disk`.
   * Regular expressions such as `compute.googleapis.com.*` are supported.
   */
  assetTypes?: readonly string[];
  /** Asset content type; when omitted only the asset name is returned. */
  contentType?: AssetContentType;
  /** Maximum number of assets per page (default 100, maximum 1000). */
  pageSize?: number;
  /** `next_page_token` from a previous `ListAssetsResponse`. */
  pageToken?: string;
  /** Snapshot timestamp between now and now minus 35 days (RFC 3339). */
  readTime?: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link CloudAssetClient}. */
export interface ClientOptions {
  /** API root; defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** An IAM policy attached to a Google Cloud resource. */
export interface Policy {
  readonly [key: string]: unknown;
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
}

/** A single principal-to-role IAM binding. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** A Common Expression Language expression. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Audit logging configuration for one service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** Logging configuration for one permission type. */
export interface AuditLogConfig {
  readonly logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  readonly exemptedMembers?: readonly string[];
}

/** An organization policy applied to a resource. */
export interface OrgPolicy {
  readonly [key: string]: unknown;
  readonly constraint?: string;
  readonly version?: number;
  readonly etag?: string;
  readonly updateTime?: string;
}

/** A representation of a Google Cloud resource. */
export interface Resource {
  readonly [key: string]: unknown;
  readonly version?: string;
  readonly discoveryDocumentUri?: string;
  readonly discoveryName?: string;
  readonly resourceUrl?: string;
  readonly parent?: string;
  readonly location?: string;
  readonly data?: Record<string, unknown>;
}

/** An asset in Google Cloud. */
export interface Asset {
  readonly [key: string]: unknown;
  readonly name?: string;
  readonly assetType?: string;
  readonly ancestors?: readonly string[];
  readonly updateTime?: string;
  readonly resource?: Resource;
  readonly iamPolicy?: Policy;
  readonly orgPolicy?: readonly OrgPolicy[];
}

/** Response payload of `GET /v1p5beta1/{parent}/assets`. */
export interface ListAssetsResponse {
  readonly assets?: readonly Asset[];
  readonly nextPageToken?: string;
  readonly readTime?: string;
}

const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const TRAVERSAL_SEGMENTS = new Set<string>([".", ".."]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function assertNoCrlf(value: string, label: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Encode a resource-name path parameter, rejecting traversal segments. */
function encodeResourceName(value: string): string {
  assertNoCrlf(value, "path parameter");
  const segments = value
    .split("/")
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0);
  if (segments.length === 0) {
    throw new Error("parent must not be empty");
  }
  return segments
    .map((segment) => {
      if (TRAVERSAL_SEGMENTS.has(segment)) {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function toQuery(params: GlobalParams, extra: Record<string, QueryValue>): Record<string, QueryValue> {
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
    ...extra,
  };
}

/**
 * Typed client for the Google Cloud Asset API.
 *
 * @example
 * const client = new CloudAssetClient({ accessToken });
 * const page = await client.listAssets({ parent: "projects/my-project", pageSize: 50 });
 */
export class CloudAssetClient {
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
    const root = new URL(base);
    if (root.protocol !== "https:" && root.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${root.protocol}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.origin !== root.origin) {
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
   * `GET /v1p5beta1/{parent}/assets`
   * (`cloudasset.assets.list`) — lists assets with time and resource type filters.
   */
  async listAssets(params: ListAssetsParams, options: RequestOptions = {}): Promise<ListAssetsResponse> {
    const { parent, assetTypes, contentType, pageSize, pageToken, readTime } = params;
    const path = `/v1p5beta1/${encodeResourceName(parent)}/assets`;
    const query = toQuery(params, {
      assetTypes: assetTypes && assetTypes.length > 0 ? assetTypes.join(",") : undefined,
      contentType,
      pageSize,
      pageToken,
      readTime,
      key: params.key ?? this.apiKey,
    });
    return this.request<ListAssetsResponse>("GET", path, query, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
          headers.set(name, assertNoCrlf(value, "header value"));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertNoCrlf(this.accessToken, "access token")}`);
        }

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

/** Convenience factory mirroring `new CloudAssetClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudAssetClient {
  return new CloudAssetClient(options);
}
