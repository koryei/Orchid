/**
 * Zero-dependency TypeScript SDK for the BigQuery Connection API
 * (`apisguru-apis-googleapis.com-bigqueryconnection-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "bigqueryconnection.projects.locations.connections.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "bigqueryconnection.projects.locations.connections.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "bigqueryconnection.projects.locations.connections.patch" },
  { method: "GET", path: "/v1/{parent}/connections", operationId: "bigqueryconnection.projects.locations.connections.list" },
  { method: "POST", path: "/v1/{parent}/connections", operationId: "bigqueryconnection.projects.locations.connections.create" },
  { method: "POST", path: "/v1/{resource}:getIamPolicy", operationId: "bigqueryconnection.projects.locations.connections.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "bigqueryconnection.projects.locations.connections.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "bigqueryconnection.projects.locations.connections.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Generic JSON value used where the API returns free-form objects. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** JSON object with arbitrary keys. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** A generic empty message (`google.protobuf.Empty`). */
export type Empty = Record<string, never>;

/** Credential info for Cloud SQL. */
export interface CloudSqlCredential {
  readonly password?: string;
  readonly username?: string;
}

/** Connection properties specific to Cloud SQL. */
export interface CloudSqlProperties {
  readonly credential?: CloudSqlCredential;
  readonly database?: string;
  readonly instanceId?: string;
  readonly serviceAccountId?: string;
  readonly type?: "DATABASE_TYPE_UNSPECIFIED" | "POSTGRES" | "MYSQL";
}

/** Connection properties specific to Cloud Spanner. */
export interface CloudSpannerProperties {
  readonly database?: string;
  readonly databaseRole?: string;
  readonly maxParallelism?: number;
  readonly useDataBoost?: boolean;
  readonly useParallelism?: boolean;
  readonly useServerlessAnalytics?: boolean;
}

/** Google-owned identity used to assume a customer AWS IAM role. */
export interface AwsAccessRole {
  readonly iamRoleId?: string;
  readonly identity?: string;
}

/** Connection properties specific to AWS. */
export interface AwsProperties {
  readonly accessRole?: AwsAccessRole;
}

/** Connection properties specific to Azure. */
export interface AzureProperties {
  readonly application?: string;
  readonly clientId?: string;
  readonly customerTenantId?: string;
  readonly federatedApplicationClientId?: string;
  readonly identity?: string;
  readonly objectId?: string;
  readonly redirectUri?: string;
}

/** Connection properties for delegation of access to GCP resources. */
export interface CloudResourceProperties {
  readonly serviceAccountId?: string;
}

/** Configuration of a Dataproc Metastore service. */
export interface MetastoreServiceConfig {
  readonly metastoreService?: string;
}

/** Configuration of the Spark History Server. */
export interface SparkHistoryServerConfig {
  readonly dataprocCluster?: string;
}

/** Connection properties for Apache Spark stored procedures. */
export interface SparkProperties {
  readonly metastoreServiceConfig?: MetastoreServiceConfig;
  readonly serviceAccountId?: string;
  readonly sparkHistoryServerConfig?: SparkHistoryServerConfig;
}

/** Connection properties specific to Salesforce DataCloud. */
export interface SalesforceDataCloudProperties {
  readonly identity?: string;
  readonly instanceUri?: string;
  readonly tenantId?: string;
}

/** Secret value parameter for a connector configuration. */
export interface ConnectorConfigurationSecret {
  readonly plaintext?: string;
  readonly secretType?: "SECRET_TYPE_UNSPECIFIED" | "PLAINTEXT";
}

/** Username/password authentication for a connector configuration. */
export interface ConnectorConfigurationUsernamePassword {
  readonly password?: ConnectorConfigurationSecret;
  readonly username?: string;
}

/** Client authentication for a connector configuration. */
export interface ConnectorConfigurationAuthentication {
  readonly usernamePassword?: ConnectorConfigurationUsernamePassword;
}

/** Remote endpoint specification for a connector configuration. */
export interface ConnectorConfigurationEndpoint {
  readonly hostPort?: string;
}

/** Concrete parameter values for a Connector configuration. */
export interface ConnectorConfiguration {
  readonly authentication?: ConnectorConfigurationAuthentication;
  readonly connectorId?: string;
  readonly endpoint?: ConnectorConfigurationEndpoint;
}

/** Configuration parameters of an external data source connection. */
export interface Connection {
  readonly aws?: AwsProperties;
  readonly azure?: AzureProperties;
  readonly cloudResource?: CloudResourceProperties;
  readonly cloudSpanner?: CloudSpannerProperties;
  readonly cloudSql?: CloudSqlProperties;
  readonly configuration?: ConnectorConfiguration;
  readonly creationTime?: string;
  readonly description?: string;
  readonly friendlyName?: string;
  readonly hasCredential?: boolean;
  readonly kmsKeyName?: string;
  readonly lastModifiedTime?: string;
  readonly name?: string;
  readonly salesforceDataCloud?: SalesforceDataCloudProperties;
  readonly spark?: SparkProperties;
}

/** Response for `connections.list`. */
export interface ListConnectionsResponse {
  readonly connections?: readonly Connection[];
  readonly nextPageToken?: string;
}

/** Provides the configuration for logging a type of permissions. */
export interface AuditLogConfig {
  readonly exemptedMembers?: readonly string[];
  readonly logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Specifies the audit configuration for a service. */
export interface AuditConfig {
  readonly auditLogConfigs?: readonly AuditLogConfig[];
  readonly service?: string;
}

/** Textual expression in Common Expression Language syntax. */
export interface Expr {
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
  readonly title?: string;
}

/** Associates members, or principals, with a role. */
export interface Binding {
  readonly condition?: Expr;
  readonly members?: readonly string[];
  readonly role?: string;
}

/** Identity and Access Management policy for a Google Cloud resource. */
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

/** Query parameters shared by every operation of this API. */
export interface CommonParams {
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

/** Parameters for `connections.delete`. */
export type DeleteConnectionParams = CommonParams;

/** Parameters for `connections.get`. */
export type GetConnectionParams = CommonParams;

/** Parameters for `connections.patch`. */
export interface PatchConnectionParams extends CommonParams {
  readonly updateMask?: string;
  readonly body?: Connection;
}

/** Parameters for `connections.list`. */
export interface ListConnectionsParams extends CommonParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters for `connections.create`. */
export interface CreateConnectionParams extends CommonParams {
  readonly connectionId?: string;
  readonly body?: Connection;
}

/** Parameters for `connections.getIamPolicy`. */
export interface GetIamPolicyParams extends CommonParams {
  readonly body?: GetIamPolicyRequest;
}

/** Parameters for `connections.setIamPolicy`. */
export interface SetIamPolicyParams extends CommonParams {
  readonly body?: SetIamPolicyRequest;
}

/** Parameters for `connections.testIamPermissions`. */
export interface TestIamPermissionsParams extends CommonParams {
  readonly body?: TestIamPermissionsRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Extra query parameters merged into every request. */
  query?: Record<string, QueryValue>;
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

function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Invalid path segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (match: string, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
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
 * Typed client for the BigQuery Connection API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GOOGLE_ACCESS_TOKEN });
 * const connections = await client.listConnections("projects/p/locations/us");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly defaultQuery: Readonly<Record<string, QueryValue>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.defaultQuery = options.query ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** `DELETE /v1/{name}` - deletes a connection and its credential. */
  async deleteConnection(name: string, params: DeleteConnectionParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.send<Empty>("DELETE", "/v1/{name}", { name }, commonQuery(params), undefined, options);
  }

  /** `GET /v1/{name}` - returns the specified connection. */
  async getConnection(name: string, params: GetConnectionParams = {}, options: RequestOptions = {}): Promise<Connection> {
    return this.send<Connection>("GET", "/v1/{name}", { name }, commonQuery(params), undefined, options);
  }

  /** `PATCH /v1/{name}` - updates the specified connection. */
  async patchConnection(name: string, params: PatchConnectionParams = {}, options: RequestOptions = {}): Promise<Connection> {
    const query = { ...commonQuery(params), updateMask: params.updateMask };
    return this.send<Connection>("PATCH", "/v1/{name}", { name }, query, params.body, options);
  }

  /** `GET /v1/{parent}/connections` - lists connections in a project. */
  async listConnections(parent: string, params: ListConnectionsParams = {}, options: RequestOptions = {}): Promise<ListConnectionsResponse> {
    const query = { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken };
    return this.send<ListConnectionsResponse>("GET", "/v1/{parent}/connections", { parent }, query, undefined, options);
  }

  /** `POST /v1/{parent}/connections` - creates a new connection. */
  async createConnection(parent: string, params: CreateConnectionParams = {}, options: RequestOptions = {}): Promise<Connection> {
    const query = { ...commonQuery(params), connectionId: params.connectionId };
    return this.send<Connection>("POST", "/v1/{parent}/connections", { parent }, query, params.body, options);
  }

  /** `POST /v1/{resource}:getIamPolicy` - gets the IAM policy of a resource. */
  async getIamPolicy(resource: string, params: GetIamPolicyParams = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.send<Policy>("POST", "/v1/{resource}:getIamPolicy", { resource }, commonQuery(params), params.body, options);
  }

  /** `POST /v1/{resource}:setIamPolicy` - replaces the IAM policy of a resource. */
  async setIamPolicy(resource: string, params: SetIamPolicyParams = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.send<Policy>("POST", "/v1/{resource}:setIamPolicy", { resource }, commonQuery(params), params.body, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` - returns caller permissions on a resource. */
  async testIamPermissions(resource: string, params: TestIamPermissionsParams = {}, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.send<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      commonQuery(params),
      params.body,
      options
    );
  }

  /** Build an absolute URL for a concrete endpoint path plus query parameters. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: Record<string, QueryValue> = { ...this.defaultQuery, ...query };
    if (this.apiKey !== undefined && merged["key"] === undefined) {
      merged["key"] = this.apiKey;
    }
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async send<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(pathTemplate, pathParams);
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
