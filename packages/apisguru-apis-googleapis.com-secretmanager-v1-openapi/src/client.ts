/**
 * Zero-dependency TypeScript SDK for the Secret Manager API
 * (`apisguru-apis-googleapis.com-secretmanager-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "secretmanager.projects.secrets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "secretmanager.projects.secrets.versions.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "secretmanager.projects.secrets.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "secretmanager.projects.locations.list" },
  { method: "GET", path: "/v1/{name}:access", operationId: "secretmanager.projects.secrets.versions.access" },
  { method: "POST", path: "/v1/{name}:destroy", operationId: "secretmanager.projects.secrets.versions.destroy" },
  { method: "POST", path: "/v1/{name}:disable", operationId: "secretmanager.projects.secrets.versions.disable" },
  { method: "POST", path: "/v1/{name}:enable", operationId: "secretmanager.projects.secrets.versions.enable" },
  { method: "GET", path: "/v1/{parent}/secrets", operationId: "secretmanager.projects.secrets.list" },
  { method: "POST", path: "/v1/{parent}/secrets", operationId: "secretmanager.projects.secrets.create" },
  { method: "GET", path: "/v1/{parent}/versions", operationId: "secretmanager.projects.secrets.versions.list" },
  { method: "POST", path: "/v1/{parent}:addVersion", operationId: "secretmanager.projects.secrets.addVersion" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "secretmanager.projects.secrets.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "secretmanager.projects.secrets.setIamPolicy" },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "secretmanager.projects.secrets.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every Secret Manager operation. */
export interface CommonParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** A Pub/Sub topic notified on control-plane events. */
export interface Topic {
  name?: string;
}

/** Customer-managed encryption configuration (CMEK). */
export interface CustomerManagedEncryption {
  kmsKeyName?: string;
}

/** Status of customer-managed encryption. */
export interface CustomerManagedEncryptionStatus {
  kmsKeyVersionName?: string;
}

/** Automatic replication policy. */
export interface Automatic {
  customerManagedEncryption?: CustomerManagedEncryption;
}

/** Automatic replication status. */
export interface AutomaticStatus {
  customerManagedEncryption?: CustomerManagedEncryptionStatus;
}

/** One user-managed replica location. */
export interface Replica {
  customerManagedEncryption?: CustomerManagedEncryption;
  location?: string;
}

/** Status of one user-managed replica. */
export interface ReplicaStatus {
  customerManagedEncryption?: CustomerManagedEncryptionStatus;
  location?: string;
}

/** User-managed replication policy. */
export interface UserManaged {
  replicas?: Replica[];
}

/** User-managed replication status. */
export interface UserManagedStatus {
  replicas?: ReplicaStatus[];
}

/** Replication policy of a Secret. */
export interface Replication {
  automatic?: Automatic;
  userManaged?: UserManaged;
}

/** Replication status of a SecretVersion. */
export interface ReplicationStatus {
  automatic?: AutomaticStatus;
  userManaged?: UserManagedStatus;
}

/** Rotation policy of a Secret. */
export interface Rotation {
  nextRotationTime?: string;
  rotationPeriod?: string;
}

/** A logical secret whose value and versions can be accessed. */
export interface Secret {
  annotations?: Record<string, string>;
  createTime?: string;
  etag?: string;
  expireTime?: string;
  labels?: Record<string, string>;
  name?: string;
  replication?: Replication;
  rotation?: Rotation;
  topics?: Topic[];
  ttl?: string;
  versionAliases?: Record<string, string>;
}

/** The sensitive payload attached to a SecretVersion. */
export interface SecretPayload {
  data?: string;
  dataCrc32c?: string;
}

/** A version of a Secret. */
export interface SecretVersion {
  clientSpecifiedPayloadChecksum?: boolean;
  createTime?: string;
  destroyTime?: string;
  etag?: string;
  name?: string;
  replicationStatus?: ReplicationStatus;
  state?: "STATE_UNSPECIFIED" | "ENABLED" | "DISABLED" | "DESTROYED";
}

/** Response of `versions.access`. */
export interface AccessSecretVersionResponse {
  name?: string;
  payload?: SecretPayload;
}

/** Request body of `secrets.addVersion`. */
export interface AddSecretVersionRequest {
  payload?: SecretPayload;
}

/** Request body of `versions.destroy`. */
export interface DestroySecretVersionRequest {
  etag?: string;
}

/** Request body of `versions.disable`. */
export interface DisableSecretVersionRequest {
  etag?: string;
}

/** Request body of `versions.enable`. */
export interface EnableSecretVersionRequest {
  etag?: string;
}

/** An empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** A Google Cloud location. */
export interface Location {
  displayName?: string;
  labels?: Record<string, string>;
  locationId?: string;
  metadata?: Record<string, unknown>;
  name?: string;
}

/** Response of `locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `secrets.list`. */
export interface ListSecretsResponse {
  nextPageToken?: string;
  secrets?: Secret[];
  totalSize?: number;
}

/** Response of `versions.list`. */
export interface ListSecretVersionsResponse {
  nextPageToken?: string;
  totalSize?: number;
  versions?: SecretVersion[];
}

/** A Common Expression Language expression. */
export interface Expr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Associates members with a role. */
export interface Binding {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** Audit log configuration for a service. */
export interface AuditConfig {
  auditLogConfigs?: AuditLogConfig[];
  service?: string;
}

/** Audit log configuration for one permission type. */
export interface AuditLogConfig {
  exemptedMembers?: string[];
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** An IAM policy. */
export interface Policy {
  auditConfigs?: AuditConfig[];
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request body of `secrets.setIamPolicy`. */
export interface SetIamPolicyRequest {
  policy?: Policy;
  updateMask?: string;
}

/** Request body of `secrets.testIamPermissions`. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response of `secrets.testIamPermissions`. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}

/** Parameters accepted by `secrets.delete`. */
export interface DeleteSecretParams extends CommonParams {
  etag?: string;
}

/** Parameters accepted by `secrets.patch`. */
export interface PatchSecretParams extends CommonParams {
  updateMask?: string;
}

/** Parameters accepted by `locations.list`. */
export interface ListLocationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `secrets.list`. */
export interface ListSecretsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `secrets.create`. */
export interface CreateSecretParams extends CommonParams {
  secretId?: string;
}

/** Parameters accepted by `versions.list`. */
export interface ListSecretVersionsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `secrets.getIamPolicy`. */
export interface GetIamPolicyParams extends CommonParams {
  "options.requestedPolicyVersion"?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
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

const DEFAULT_BASE_URL = "https://secretmanager.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{(\w+)\}/g;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function toQuery(params: object): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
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
 * Typed client for the Secret Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const secrets = await client.listSecrets("projects/my-project");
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

  /** `DELETE /v1/{name}` — deletes a Secret. */
  deleteSecret(name: string, params: DeleteSecretParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty, DeleteSecretParams>("DELETE", this.path("/v1/{name}", { name }), params, undefined, options);
  }

  /** `GET /v1/{name}` — gets metadata for a SecretVersion. */
  getSecretVersion(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<SecretVersion> {
    return this.request<SecretVersion, CommonParams>("GET", this.path("/v1/{name}", { name }), params, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates metadata of an existing Secret. */
  patchSecret(
    name: string,
    body: Secret,
    params: PatchSecretParams = {},
    options: RequestOptions = {}
  ): Promise<Secret> {
    return this.request<Secret, PatchSecretParams>("PATCH", this.path("/v1/{name}", { name }), params, body, options);
  }

  /** `GET /v1/{name}/locations` — lists supported locations. */
  listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse, ListLocationsParams>(
      "GET",
      this.path("/v1/{name}/locations", { name }),
      params,
      undefined,
      options
    );
  }

  /** `GET /v1/{name}:access` — accesses a SecretVersion and returns its payload. */
  accessSecretVersion(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<AccessSecretVersionResponse> {
    return this.request<AccessSecretVersionResponse, CommonParams>(
      "GET",
      this.path("/v1/{name}:access", { name }),
      params,
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:destroy` — irrevocably destroys a SecretVersion. */
  destroySecretVersion(
    name: string,
    body: DestroySecretVersionRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion, CommonParams>(
      "POST",
      this.path("/v1/{name}:destroy", { name }),
      params,
      body,
      options
    );
  }

  /** `POST /v1/{name}:disable` — disables a SecretVersion. */
  disableSecretVersion(
    name: string,
    body: DisableSecretVersionRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion, CommonParams>(
      "POST",
      this.path("/v1/{name}:disable", { name }),
      params,
      body,
      options
    );
  }

  /** `POST /v1/{name}:enable` — enables a SecretVersion. */
  enableSecretVersion(
    name: string,
    body: EnableSecretVersionRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion, CommonParams>(
      "POST",
      this.path("/v1/{name}:enable", { name }),
      params,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/secrets` — lists Secrets. */
  listSecrets(
    parent: string,
    params: ListSecretsParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecretsResponse> {
    return this.request<ListSecretsResponse, ListSecretsParams>(
      "GET",
      this.path("/v1/{parent}/secrets", { parent }),
      params,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/secrets` — creates a Secret containing no versions. */
  createSecret(
    parent: string,
    body: Secret,
    params: CreateSecretParams = {},
    options: RequestOptions = {}
  ): Promise<Secret> {
    return this.request<Secret, CreateSecretParams>(
      "POST",
      this.path("/v1/{parent}/secrets", { parent }),
      params,
      body,
      options
    );
  }

  /** `GET /v1/{parent}/versions` — lists SecretVersions without secret data. */
  listSecretVersions(
    parent: string,
    params: ListSecretVersionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecretVersionsResponse> {
    return this.request<ListSecretVersionsResponse, ListSecretVersionsParams>(
      "GET",
      this.path("/v1/{parent}/versions", { parent }),
      params,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}:addVersion` — attaches a new SecretVersion to a Secret. */
  addSecretVersion(
    parent: string,
    body: AddSecretVersionRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion, CommonParams>(
      "POST",
      this.path("/v1/{parent}:addVersion", { parent }),
      params,
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — reads the IAM policy of a secret. */
  getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy, GetIamPolicyParams>(
      "GET",
      this.path("/v1/{resource}:getIamPolicy", { resource }),
      params,
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — replaces the IAM policy of a secret. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy, CommonParams>(
      "POST",
      this.path("/v1/{resource}:setIamPolicy", { resource }),
      params,
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns caller permissions on a secret. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse, CommonParams>(
      "POST",
      this.path("/v1/{resource}:testIamPermissions", { resource }),
      params,
      body,
      options
    );
  }

  private path(template: string, values: Record<string, string>): string {
    return template.replace(PATH_PARAM, (_match, key: string) => {
      const value = values[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
  }

  private async request<T, P extends CommonParams>(
    method: string,
    path: string,
    params: P,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const query = toQuery(params);
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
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
        const parsed = parseBody(await response.text(), response.ok);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
