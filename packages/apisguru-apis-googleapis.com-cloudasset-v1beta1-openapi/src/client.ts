/**
 * Zero-dependency TypeScript SDK for the Cloud Asset API
 * (`apisguru-apis-googleapis.com-cloudasset-v1beta1-openapi`).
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
  { method: "GET", path: "/v1beta1/{name}", operationId: "cloudasset.projects.operations.get" },
  {
    method: "GET",
    path: "/v1beta1/{parent}:batchGetAssetsHistory",
    operationId: "cloudasset.projects.batchGetAssetsHistory",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}:exportAssets",
    operationId: "cloudasset.projects.exportAssets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Content type selector shared by the asset operations. */
export type ContentType = "CONTENT_TYPE_UNSPECIFIED" | "RESOURCE" | "IAM_POLICY";

/** Width of a long-running operation response. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Readonly<Record<string, unknown>>[];
}

/** A long-running operation returned by `POST /v1beta1/{parent}:exportAssets`. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly response?: Readonly<Record<string, unknown>>;
  readonly error?: Status;
}

/** A textual CEL expression attached to an IAM binding. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Associates members with a role. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** Audit log configuration for one permission type. */
export interface AuditLogConfig {
  readonly logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  readonly exemptedMembers?: readonly string[];
}

/** Audit configuration for a service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** IAM policy document. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
}

/** A time window specified by `startTime` (exclusive) and `endTime` (inclusive). */
export interface TimeWindow {
  readonly startTime?: string;
  readonly endTime?: string;
}

/** A Google Cloud resource representation. */
export interface Resource {
  readonly version?: string;
  readonly discoveryDocumentUri?: string;
  readonly discoveryName?: string;
  readonly resourceUrl?: string;
  readonly parent?: string;
  readonly location?: string;
  readonly data?: Readonly<Record<string, unknown>>;
}

/** An asset in Google Cloud. */
export interface Asset {
  readonly name?: string;
  readonly assetType?: string;
  readonly resource?: Resource;
  readonly iamPolicy?: Policy;
  readonly orgPolicy?: readonly Readonly<Record<string, unknown>>[];
  readonly accessLevel?: Readonly<Record<string, unknown>>;
  readonly accessPolicy?: Readonly<Record<string, unknown>>;
  readonly servicePerimeter?: Readonly<Record<string, unknown>>;
}

/** An asset plus the time window during which it was observed. */
export interface TemporalAsset {
  readonly window?: TimeWindow;
  readonly asset?: Asset;
  readonly deleted?: boolean;
}

/** Response of `GET /v1beta1/{parent}:batchGetAssetsHistory`. */
export interface BatchGetAssetsHistoryResponse {
  readonly assets?: readonly TemporalAsset[];
}

/** Cloud Storage destination for an export. */
export interface GcsDestination {
  readonly uri?: string;
  readonly uriPrefix?: string;
}

/** Output configuration for an export. */
export interface OutputConfig {
  readonly gcsDestination?: GcsDestination;
}

/** Body of `POST /v1beta1/{parent}:exportAssets`. */
export interface ExportAssetsRequest {
  readonly readTime?: string;
  readonly assetTypes?: readonly string[];
  readonly contentType?: ContentType;
  readonly outputConfig?: OutputConfig;
}

/** Optional Google JSON error/format parameters available on every operation. */
export interface CommonParams {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Query parameters accepted by `GET /v1beta1/{parent}:batchGetAssetsHistory`. */
export interface BatchGetAssetsHistoryParams extends CommonParams {
  assetNames?: readonly string[];
  contentType?: ContentType;
  readTimeWindowStartTime?: string;
  readTimeWindowEndTime?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://cloudasset.googleapis.com";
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

/** Percent-encode a resource name while preserving its `/` separators. */
function encodeResourceName(value: string): string {
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error("Invalid resource name segment");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/** Substitute `{key}` placeholders of an OpenAPI path template. */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string) => {
    const raw = params[key];
    if (raw === undefined || raw.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(raw);
  });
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
 * Typed client for the Cloud Asset API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const op = await client.getOperation("projects/p/operations/o");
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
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

  /** `GET /v1beta1/{name}` — latest state of a long-running operation. */
  async getOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = expandPath("/v1beta1/{name}", { name });
    return this.request<Operation>("GET", path, this.withKey(commonQuery(params)), undefined, options);
  }

  /** `GET /v1beta1/{parent}:batchGetAssetsHistory` — asset update history. */
  async batchGetAssetsHistory(
    parent: string,
    params: BatchGetAssetsHistoryParams = {},
    options: RequestOptions = {}
  ): Promise<BatchGetAssetsHistoryResponse> {
    const path = expandPath("/v1beta1/{parent}:batchGetAssetsHistory", { parent });
    const query = this.withKey({
      ...commonQuery(params),
      assetNames: params.assetNames?.join(","),
      contentType: params.contentType,
      "readTimeWindow.startTime": params.readTimeWindowStartTime,
      "readTimeWindow.endTime": params.readTimeWindowEndTime,
    });
    return this.request<BatchGetAssetsHistoryResponse>("GET", path, query, undefined, options);
  }

  /** `POST /v1beta1/{parent}:exportAssets` — export assets to Cloud Storage. */
  async exportAssets(
    parent: string,
    body: ExportAssetsRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = expandPath("/v1beta1/{parent}:exportAssets", { parent });
    return this.request<Operation>("POST", path, this.withKey(commonQuery(params)), body, options);
  }

  private withKey(query: Record<string, QueryValue>): Record<string, QueryValue> {
    if (query.key === undefined && this.apiKey !== undefined) {
      return { ...query, key: this.apiKey };
    }
    return query;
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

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
