/**
 * Zero-dependency TypeScript SDK for the Google Cloud Asset API
 * (`apisguru-apis-googleapis.com-cloudasset-v1p1beta1-openapi`).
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
  { method: "GET", path: "/v1p1beta1/{scope}/iamPolicies:searchAll", operationId: "cloudasset.iamPolicies.searchAll" },
  { method: "GET", path: "/v1p1beta1/{scope}/resources:searchAll", operationId: "cloudasset.resources.searchAll" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** A relative Resource Manager scope such as `projects/12345` or `organizations/123`. */
export type Scope = string;

/** An IAM binding associating members with a role. */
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

/** An Identity and Access Management policy. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
  readonly auditConfigs?: readonly unknown[];
}

/** Explanation about an IAM policy search result. */
export interface Explanation {
  readonly matchedPermissions?: Record<string, { permissions?: readonly string[] }>;
}

/** The result for an IAM policy search. */
export interface IamPolicySearchResult {
  readonly resource?: string;
  readonly project?: string;
  readonly policy?: Policy;
  readonly explanation?: Explanation;
}

/** Search all IAM policies response. */
export interface SearchAllIamPoliciesResponse {
  readonly results?: readonly IamPolicySearchResult[];
  readonly nextPageToken?: string;
}

/** The standard metadata of a cloud resource. */
export interface StandardResourceMetadata {
  readonly name?: string;
  readonly assetType?: string;
  readonly project?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly location?: string;
  readonly labels?: Record<string, string>;
  readonly networkTags?: readonly string[];
  readonly additionalAttributes?: readonly string[];
}

/** Search all resources response. */
export interface SearchAllResourcesResponse {
  readonly results?: readonly StandardResourceMetadata[];
  readonly nextPageToken?: string;
}

/** Query parameters accepted by every Google API operation. */
export interface GlobalParams {
  /** V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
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
  /** Quota quotaUser string, up to 40 characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw` or `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media` or `multipart`). */
  uploadType?: string;
}

/** Parameters accepted by {@link OrchidClient.searchAllIamPolicies}. */
export interface SearchAllIamPoliciesParams extends GlobalParams {
  /** Required. The relative name of an asset the search is limited to. */
  scope: Scope;
  /** Optional. Page size for search result pagination (capped at 500). */
  pageSize?: number;
  /** Optional. Page token returned by a previous call. */
  pageToken?: string;
  /** Optional. The query statement. */
  query?: string;
}

/** Parameters accepted by {@link OrchidClient.searchAllResources}. */
export interface SearchAllResourcesParams extends GlobalParams {
  /** Required. The relative name of an asset the search is limited to. */
  scope: Scope;
  /** Optional. Asset types to search; all supported types when empty. */
  assetTypes?: readonly string[];
  /** Optional. Comma separated list of fields specifying the sort order. */
  orderBy?: string;
  /** Optional. Page size for search result pagination (capped at 500). */
  pageSize?: number;
  /** Optional. Page token returned by a previous call. */
  pageToken?: string;
  /** Optional. The query statement. */
  query?: string;
}

/** Constructor options for {@link OrchidClient}. */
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

const DEFAULT_BASE_URL = "https://cloudasset.googleapis.com";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

function globalQuery(params: GlobalParams): Record<string, QueryValue> {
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
 * Typed client for the Google Cloud Asset API.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.searchAllResources({ scope: "projects/12345" });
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
    appendQuery(url, query ?? {});
    return url;
  }

  /** `GET /v1p1beta1/{scope}/iamPolicies:searchAll` — search all IAM policies in a scope. */
  async searchAllIamPolicies(
    params: SearchAllIamPoliciesParams,
    options: RequestOptions = {}
  ): Promise<SearchAllIamPoliciesResponse> {
    return this.request<SearchAllIamPoliciesResponse>(
      "GET",
      `/v1p1beta1/${encodeScope(params.scope)}/iamPolicies:searchAll`,
      {
        ...globalQuery(params),
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        query: params.query,
      },
      options
    );
  }

  /** `GET /v1p1beta1/{scope}/resources:searchAll` — search all resources in a scope. */
  async searchAllResources(
    params: SearchAllResourcesParams,
    options: RequestOptions = {}
  ): Promise<SearchAllResourcesResponse> {
    return this.request<SearchAllResourcesResponse>(
      "GET",
      `/v1p1beta1/${encodeScope(params.scope)}/resources:searchAll`,
      {
        ...globalQuery(params),
        assetTypes: params.assetTypes,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        query: params.query,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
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

function encodeScope(scope: string): string {
  const trimmed = scope.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("scope must not be empty");
  }
  return trimmed.split("/").map(encodeURIComponent).join("/");
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
