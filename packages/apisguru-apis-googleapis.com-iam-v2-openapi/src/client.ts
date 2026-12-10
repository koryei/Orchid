/**
 * Zero-dependency TypeScript SDK for the Google Cloud IAM v2 API
 * (`apisguru-apis-googleapis.com-iam-v2-openapi`).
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
  { method: "DELETE", path: "/v2/{name}", operationId: "iam.policies.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "iam.policies.operations.get" },
  { method: "PUT", path: "/v2/{name}", operationId: "iam.policies.update" },
  { method: "GET", path: "/v2/{parent}", operationId: "iam.policies.listPolicies" },
  { method: "POST", path: "/v2/{parent}", operationId: "iam.policies.createPolicy" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A long-running operation returned by the mutating policy calls. */
export interface GoogleLongrunningOperation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
  readonly error?: GoogleRpcStatus;
}

/** Canonical error status embedded in operations. */
export interface GoogleRpcStatus {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A CEL expression attached to deny rules. */
export interface GoogleTypeExpr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** A deny rule inside an IAM policy. */
export interface GoogleIamV2DenyRule {
  readonly deniedPrincipals?: readonly string[];
  readonly exceptionPrincipals?: readonly string[];
  readonly deniedPermissions?: readonly string[];
  readonly exceptionPermissions?: readonly string[];
  readonly denialCondition?: GoogleTypeExpr;
}

/** A single rule of an IAM policy. */
export interface GoogleIamV2PolicyRule {
  readonly denyRule?: GoogleIamV2DenyRule;
  readonly description?: string;
}

/** Data for an IAM deny policy. */
export interface GoogleIamV2Policy {
  readonly name?: string;
  readonly uid?: string;
  readonly kind?: string;
  readonly displayName?: string;
  readonly annotations?: Record<string, string>;
  readonly etag?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly deleteTime?: string;
  readonly rules?: readonly GoogleIamV2PolicyRule[];
}

/** Response message for `ListPolicies`. */
export interface GoogleIamV2ListPoliciesResponse {
  readonly policies?: readonly GoogleIamV2Policy[];
  readonly nextPageToken?: string;
}

/**
 * Query parameters accepted by the operations of this API: the eleven
 * document-wide parameters plus the operation-specific `etag`, `pageSize`,
 * `pageToken` and `policyId`.
 */
export type CommonQuery = {
  /** V1 error format (`1` or `2`). */
  "$.xgafv"?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key of the calling project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
  /** Expected etag of the policy to delete. */
  etag?: string;
  /** Maximum number of policies to return. */
  pageSize?: number;
  /** Page token from a previous ListPoliciesResponse. */
  pageToken?: string;
  /** ID to use for a newly created policy. */
  policyId?: string;
};

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller abort signal forwarded to the underlying fetch. */
  signal?: AbortSignal;
  /** Query parameters appended to the request URL. */
  query?: CommonQuery;
}

/** Constructor options for {@link IamClient}. */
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

const DEFAULT_BASE_URL = "https://iam.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH_CHARS = /[\u0000-\u001f\u007f\\]/;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate a path parameter before it is interpolated into a request path.
 *
 * Google resource names arrive already percent-encoded (e.g. `%2F`), so the
 * value is kept verbatim, but traversal, control characters and backslashes are
 * rejected - including when hidden behind one or more levels of encoding.
 */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (UNSAFE_PATH_CHARS.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  let decoded = raw;
  for (let depth = 0; depth < 3; depth += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..") || UNSAFE_PATH_CHARS.test(decoded)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw;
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
 * Typed client for the Google Cloud IAM v2 deny-policy API.
 *
 * @example
 * const client = new IamClient();
 * const page = await client.listPolicies("policies/example.com%2Fprojects%2Fdemo/denypolicies");
 */
export class IamClient {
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
  buildUrl(path: string, pathParams: Record<string, PathValue> = {}, query?: CommonQuery): URL {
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

  /** `DELETE /v2/{name}` — deletes a policy. This action is permanent. */
  async deletePolicy(
    name: string,
    etag?: string,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    const query: CommonQuery = { ...options.query, etag };
    return this.request<GoogleLongrunningOperation>("DELETE", "/v2/{name}", { name }, query, options);
  }

  /** `GET /v2/{name}` — gets the latest state of a long-running operation. */
  async getOperation(name: string, options: RequestOptions = {}): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "GET",
      "/v2/{name}",
      { name },
      options.query,
      options
    );
  }

  /** `PUT /v2/{name}` — updates the specified policy. */
  async updatePolicy(
    name: string,
    policy: GoogleIamV2Policy,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "PUT",
      "/v2/{name}",
      { name },
      options.query,
      options,
      policy
    );
  }

  /** `GET /v2/{parent}` — retrieves the policies attached to a resource. */
  async listPolicies(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<GoogleIamV2ListPoliciesResponse> {
    const query: CommonQuery = { ...options.query, ...params };
    return this.request<GoogleIamV2ListPoliciesResponse>(
      "GET",
      "/v2/{parent}",
      { parent },
      query,
      options
    );
  }

  /** `POST /v2/{parent}` — creates a policy. */
  async createPolicy(
    parent: string,
    policy: GoogleIamV2Policy,
    policyId?: string,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    const query: CommonQuery = { ...options.query, policyId };
    return this.request<GoogleLongrunningOperation>(
      "POST",
      "/v2/{parent}",
      { parent },
      query,
      options,
      policy
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: CommonQuery | undefined,
    options: RequestOptions,
    body?: unknown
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
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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

/** Convenience factory mirroring `new IamClient(options)`. */
export function createClient(options: ClientOptions = {}): IamClient {
  return new IamClient(options);
}
