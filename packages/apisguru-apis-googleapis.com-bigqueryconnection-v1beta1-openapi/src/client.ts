/**
 * Zero-dependency TypeScript SDK for the BigQuery Connection API (v1beta1).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`. Every operation of the OpenAPI document is exposed and
 * listed in {@link SDK_ENDPOINTS}.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the BigQuery Connection OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "bigqueryconnection.projects.locations.connections.delete",
  },
  {
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "bigqueryconnection.projects.locations.connections.get",
  },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "bigqueryconnection.projects.locations.connections.updateCredential",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/connections",
    operationId: "bigqueryconnection.projects.locations.connections.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/connections",
    operationId: "bigqueryconnection.projects.locations.connections.create",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "bigqueryconnection.projects.locations.connections.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "bigqueryconnection.projects.locations.connections.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "bigqueryconnection.projects.locations.connections.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message (Google `Empty`). */
export interface Empty {
  readonly [field: string]: unknown;
}

/** Credential info for Cloud SQL. */
export interface CloudSqlCredential {
  readonly username?: string;
  readonly password?: string;
}

/** Connection properties specific to Cloud SQL. */
export interface CloudSqlProperties {
  readonly credential?: CloudSqlCredential;
  readonly database?: string;
  readonly instanceId?: string;
  readonly serviceAccountId?: string;
  readonly type?: "DATABASE_TYPE_UNSPECIFIED" | "POSTGRES" | "MYSQL";
}

/** Configuration parameters establishing a connection with an external data source. */
export interface Connection {
  readonly cloudSql?: CloudSqlProperties;
  readonly creationTime?: string;
  readonly description?: string;
  readonly friendlyName?: string;
  readonly hasCredential?: boolean;
  readonly lastModifiedTime?: string;
  readonly name?: string;
}

/** Credential to use with a connection. */
export interface ConnectionCredential {
  readonly cloudSql?: CloudSqlCredential;
}

/** Response for `connections.list`. */
export interface ListConnectionsResponse {
  readonly connections?: readonly Connection[];
  readonly nextPageToken?: string;
}

/** Represents a textual expression in CEL syntax. */
export interface Expr {
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
  readonly title?: string;
}

/** Associates members (principals) with a role. */
export interface Binding {
  readonly condition?: Expr;
  readonly members?: readonly string[];
  readonly role?: string;
}

/** Provides the configuration for a type of permission logging. */
export interface AuditLogConfig {
  readonly exemptedMembers?: readonly string[];
  readonly logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  readonly auditLogConfigs?: readonly AuditLogConfig[];
  readonly service?: string;
}

/** Identity and Access Management policy. */
export interface Policy {
  readonly auditConfigs?: readonly AuditConfig[];
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
  readonly version?: number;
}

/** Encapsulates settings provided to `getIamPolicy`. */
export interface GetPolicyOptions {
  readonly requestedPolicyVersion?: number;
}

/** Request message for `getIamPolicy`. */
export interface GetIamPolicyRequest {
  readonly options?: GetPolicyOptions;
}

/** Request message for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request message for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response message for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Common Google API system query parameters. */
export interface GlobalParams {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Parameters for `connections.list`. */
export interface ListConnectionsParams extends GlobalParams {
  readonly maxResults?: number;
  readonly pageToken?: string;
}

/** Parameters for `connections.create`. */
export interface CreateConnectionParams extends GlobalParams {
  readonly connectionId?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link BigQueryConnectionClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  readonly accessToken?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://bigqueryconnection.googleapis.com";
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

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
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
 * Typed client for the BigQuery Connection API.
 *
 * @example
 * const client = new BigQueryConnectionClient({ accessToken: token });
 * const page = await client.listConnections("projects/p/locations/l");
 */
export class BigQueryConnectionClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` — deletes a connection and its credential. */
  async deleteConnection(
    name: string,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", fillPath("/v1beta1/{name}", { name }), globalQuery(params), undefined, options);
  }

  /** `GET /v1beta1/{name}` — returns the specified connection. */
  async getConnection(
    name: string,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Connection> {
    return this.request<Connection>("GET", fillPath("/v1beta1/{name}", { name }), globalQuery(params), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — sets the credential for the specified connection. */
  async updateCredential(
    name: string,
    body: ConnectionCredential,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "PATCH",
      fillPath("/v1beta1/{name}", { name }),
      globalQuery(params),
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/connections` — lists connections in a project. */
  async listConnections(
    parent: string,
    params: ListConnectionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListConnectionsResponse> {
    const query: Record<string, QueryValue> = {
      ...globalQuery(params),
      maxResults: params.maxResults,
      pageToken: params.pageToken,
    };
    return this.request<ListConnectionsResponse>(
      "GET",
      fillPath("/v1beta1/{parent}/connections", { parent }),
      query,
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/connections` — creates a new connection. */
  async createConnection(
    parent: string,
    body: Connection,
    params: CreateConnectionParams = {},
    options: RequestOptions = {}
  ): Promise<Connection> {
    const query: Record<string, QueryValue> = {
      ...globalQuery(params),
      connectionId: params.connectionId,
    };
    return this.request<Connection>(
      "POST",
      fillPath("/v1beta1/{parent}/connections", { parent }),
      query,
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  async getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      fillPath("/v1beta1/{resource}:getIamPolicy", { resource }),
      globalQuery(params),
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — sets the IAM policy on a resource. */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      fillPath("/v1beta1/{resource}:setIamPolicy", { resource }),
      globalQuery(params),
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — returns caller permissions. */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      fillPath("/v1beta1/{resource}:testIamPermissions", { resource }),
      globalQuery(params),
      body,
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken !== undefined && this.accessToken !== "") {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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

/** Convenience factory mirroring `new BigQueryConnectionClient(options)`. */
export function createClient(options: ClientOptions = {}): BigQueryConnectionClient {
  return new BigQueryConnectionClient(options);
}
