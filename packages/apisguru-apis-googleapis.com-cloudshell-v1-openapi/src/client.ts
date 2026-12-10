/**
 * Zero-dependency TypeScript SDK for the Google Cloud Shell API
 * (`apisguru-apis-googleapis.com-cloudshell-v1-openapi`).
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
  { method: "POST", path: "/v1/{environment}:addPublicKey", operationId: "cloudshell.users.environments.addPublicKey" },
  {
    method: "POST",
    path: "/v1/{environment}:removePublicKey",
    operationId: "cloudshell.users.environments.removePublicKey",
  },
  { method: "DELETE", path: "/v1/{name}", operationId: "cloudshell.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudshell.users.environments.get" },
  { method: "POST", path: "/v1/{name}:authorize", operationId: "cloudshell.users.environments.authorize" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "cloudshell.operations.cancel" },
  { method: "POST", path: "/v1/{name}:start", operationId: "cloudshell.users.environments.start" },
];

/** HTTP verbs used by the Cloud Shell API. */
export type HttpMethod = "GET" | "POST" | "DELETE";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Current execution state of an environment. */
export type EnvironmentState = "STATE_UNSPECIFIED" | "SUSPENDED" | "PENDING" | "RUNNING" | "DELETING";

/** A generic empty message (used by delete/cancel responses). */
export type Empty = Record<string, unknown>;

/** Error status attached to a failed long-running operation. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by mutating Cloud Shell calls. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Record<string, unknown>;
  readonly response?: Record<string, unknown>;
  readonly error?: Status;
}

/** A Cloud Shell environment (docker image + persistent home directory). */
export interface Environment {
  readonly name?: string;
  readonly id?: string;
  readonly dockerImage?: string;
  readonly publicKeys?: readonly string[];
  readonly sshHost?: string;
  readonly sshPort?: number;
  readonly sshUsername?: string;
  readonly webHost?: string;
  readonly state?: EnvironmentState;
}

/** Request body for `addPublicKey`. */
export interface AddPublicKeyRequest {
  readonly key?: string;
}

/** Request body for `removePublicKey`. */
export interface RemovePublicKeyRequest {
  readonly key?: string;
}

/** Request body for `authorize`. */
export interface AuthorizeEnvironmentRequest {
  readonly accessToken?: string;
  readonly expireTime?: string;
  readonly idToken?: string;
}

/** Request body for `start`. */
export interface StartEnvironmentRequest {
  readonly accessToken?: string;
  readonly publicKeys?: readonly string[];
}

/** Request body for `operations.cancel`. */
export type CancelOperationRequest = Record<string, never>;

/** Standard Google API query parameters shared by every operation. */
export interface GoogleRequestParams {
  /** V1 error format (`$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Extra query parameters accepted by `environments.get`. */
export interface GetEnvironmentQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link CloudShellClient}. */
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

const DEFAULT_BASE_URL = "https://cloudshell.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafePath(path: string): void {
  if (/[\r\n]/.test(path)) {
    throw new Error("Invalid CRLF sequence in path");
  }
  for (const segment of path.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal blocked");
    }
  }
}

function encodePathValue(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${key}`);
  }
  // Resource names are multi-segment (`users/me/environments/default`), so the
  // separator is preserved while everything else is percent-encoded.
  return encodeURIComponent(value).replace(/%2F/gi, "/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(key, value);
  });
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

/** Map the semantic Google parameters onto their wire-level query names. */
export function toQueryParams(params: GoogleRequestParams): Record<string, QueryValue> {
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

interface RequestConfig {
  readonly method: HttpMethod;
  readonly path: string;
  readonly pathParams?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Google Cloud Shell API.
 *
 * @example
 * const client = new CloudShellClient();
 * const env = await client.getEnvironment("users/me/environments/default");
 */
export class CloudShellClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = fillPath(path, pathParams);
    assertSafePath(resolved);
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/{environment}:addPublicKey` — add a public SSH key to an environment. */
  async addPublicKey(
    environment: string,
    body: AddPublicKeyRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{environment}:addPublicKey",
      pathParams: { environment },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{environment}:removePublicKey` — remove a public SSH key from an environment. */
  async removePublicKey(
    environment: string,
    body: RemovePublicKeyRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{environment}:removePublicKey",
      pathParams: { environment },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.send<Empty>({
      method: "DELETE",
      path: "/v1/{name}",
      pathParams: { name },
      query: toQueryParams(params),
      signal: options.signal,
    });
  }

  /** `GET /v1/{name}` — get an environment, returning NOT_FOUND when it does not exist. */
  async getEnvironment(
    name: string,
    query: GetEnvironmentQuery = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Environment> {
    return this.send<Environment>({
      method: "GET",
      path: "/v1/{name}",
      pathParams: { name },
      query: {
        ...toQueryParams(params),
        filter: query.filter,
        pageSize: query.pageSize,
        pageToken: query.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:authorize` — forward OAuth credentials to a running environment. */
  async authorizeEnvironment(
    name: string,
    body: AuthorizeEnvironmentRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{name}:authorize",
      pathParams: { name },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.send<Empty>({
      method: "POST",
      path: "/v1/{name}:cancel",
      pathParams: { name },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1/{name}:start` — start an existing environment. */
  async startEnvironment(
    name: string,
    body: StartEnvironmentRequest = {},
    params: GoogleRequestParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>({
      method: "POST",
      path: "/v1/{name}:start",
      pathParams: { name },
      query: toQueryParams(params),
      body,
      signal: options.signal,
    });
  }

  private async send<T>(config: RequestConfig): Promise<T> {
    const url = this.buildUrl(config.path, config.pathParams, config.query);
    const payload = config.body === undefined ? undefined : JSON.stringify(config.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method: config.method,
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
        throw new ApiError(
          `HTTP ${response.status} for ${config.method} ${config.path}`,
          response.status,
          parsed
        );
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
        config.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${config.method} ${config.path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CloudShellClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudShellClient {
  return new CloudShellClient(options);
}
