/**
 * Zero-dependency TypeScript SDK for AWS Systems Manager for SAP
 * (API version 2018-05-10).
 *
 * Every operation is a JSON request against the regional service endpoint
 * described by the OpenAPI document. Path templates such as
 * `/tags/{resourceArn}` are filled with encoded parameters, documented query
 * parameters are appended, and the request is issued with Web Standards only:
 * fetch, URL, URLSearchParams, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SsmSapClient}. */
export interface SsmSapClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SsmSapApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code: string) {
    super(message);
    this.name = "SsmSapApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const API_VERSION = "2018-05-10";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ssm-sap.${DEFAULT_REGION}.amazonaws.com`;

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: EndpointSpec[] = [
  { method: "POST", path: "/delete-resource-permission", operationId: "DeleteResourcePermission" },
  { method: "POST", path: "/deregister-application", operationId: "DeregisterApplication" },
  { method: "POST", path: "/get-application", operationId: "GetApplication" },
  { method: "POST", path: "/get-component", operationId: "GetComponent" },
  { method: "POST", path: "/get-database", operationId: "GetDatabase" },
  { method: "POST", path: "/get-operation", operationId: "GetOperation" },
  { method: "POST", path: "/get-resource-permission", operationId: "GetResourcePermission" },
  { method: "POST", path: "/list-applications", operationId: "ListApplications" },
  { method: "POST", path: "/list-components", operationId: "ListComponents" },
  { method: "POST", path: "/list-databases", operationId: "ListDatabases" },
  { method: "POST", path: "/list-operations", operationId: "ListOperations" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/put-resource-permission", operationId: "PutResourcePermission" },
  { method: "POST", path: "/register-application", operationId: "RegisterApplication" },
  { method: "POST", path: "/start-application-refresh", operationId: "StartApplicationRefresh" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/update-application-settings", operationId: "UpdateApplicationSettings" },
];

/** Permission action accepted by the resource-permission operations. */
export type PermissionActionType = "RESTORE";

/** Credentials of an SAP application stored in AWS Secrets Manager. */
export interface ApplicationCredential {
  DatabaseName: string;
  CredentialType: "ADMIN";
  SecretId: string;
}

/** AWS Backint Agent configuration for SAP HANA. */
export interface BackintConfig {
  BackintMode: "AWSBackup";
  EnsureNoBackupInProcess: boolean;
}

/** A filter applied to a list operation. */
export interface Filter {
  Name: string;
  Value: string;
  Operator: "Equals" | "GreaterThanOrEquals" | "LessThanOrEquals";
}

/** Tags attached to a resource. */
export type TagMap = Record<string, string>;

/** An SAP application registered with AWS Systems Manager for SAP. */
export interface Application {
  Id?: string;
  Type?: string;
  Arn?: string;
  AppRegistryArn?: string;
  Status?: string;
  DiscoveryStatus?: string;
  Components?: string[];
  LastUpdated?: string;
  StatusMessage?: string;
}

/** The SAP component of an application. */
export interface Component {
  ComponentId?: string;
  ParentComponent?: string;
  ChildComponents?: string[];
  ApplicationId?: string;
  ComponentType?: string;
  Status?: string;
  SapHostname?: string;
  SapKernelVersion?: string;
  HdbVersion?: string;
  AssociatedHost?: JsonObject;
  Databases?: string[];
  LastUpdated?: string;
  Arn?: string;
}

/** The SAP HANA database of an application. */
export interface Database {
  ApplicationId?: string;
  ComponentId?: string;
  Credentials?: ApplicationCredential[];
  DatabaseId?: string;
  DatabaseName?: string;
  DatabaseType?: string;
  Arn?: string;
  Status?: string;
  PrimaryHost?: string;
  SQLPort?: number;
  LastUpdated?: string;
}

/** An operation performed by AWS Systems Manager for SAP. */
export interface Operation {
  Id?: string;
  Type?: string;
  Status?: string;
  StatusMessage?: string;
  Properties?: Record<string, string>;
  ResourceType?: string;
  ResourceId?: string;
  ResourceArn?: string;
  StartTime?: string;
  EndTime?: string;
  LastUpdatedTime?: string;
}

/** Input for `DeleteResourcePermission`. */
export interface DeleteResourcePermissionInput {
  ActionType?: PermissionActionType;
  SourceResourceArn?: string;
  ResourceArn: string;
}

/** Input for `DeregisterApplication`. */
export interface DeregisterApplicationInput {
  ApplicationId: string;
}

/** Input for `GetApplication`. */
export interface GetApplicationInput {
  ApplicationId?: string;
  ApplicationArn?: string;
  AppRegistryArn?: string;
}

/** Input for `GetComponent`. */
export interface GetComponentInput {
  ApplicationId: string;
  ComponentId: string;
}

/** Input for `GetDatabase`. */
export interface GetDatabaseInput {
  ApplicationId?: string;
  ComponentId?: string;
  DatabaseId?: string;
  DatabaseArn?: string;
}

/** Input for `GetOperation`. */
export interface GetOperationInput {
  OperationId: string;
}

/** Input for `GetResourcePermission`. */
export interface GetResourcePermissionInput {
  ActionType?: PermissionActionType;
  ResourceArn: string;
}

/** Input for `ListApplications`. */
export interface ListApplicationsInput {
  NextToken?: string;
  MaxResults?: number;
}

/** Input for `ListComponents`. */
export interface ListComponentsInput {
  ApplicationId?: string;
  NextToken?: string;
  MaxResults?: number;
}

/** Input for `ListDatabases`. */
export interface ListDatabasesInput {
  ApplicationId?: string;
  ComponentId?: string;
  NextToken?: string;
  MaxResults?: number;
}

/** Input for `ListOperations`. */
export interface ListOperationsInput {
  ApplicationId: string;
  MaxResults?: number;
  NextToken?: string;
  Filters?: Filter[];
}

/** Input for `TagResource`. */
export interface TagResourceInput {
  tags: TagMap;
}

/** Input for `PutResourcePermission`. */
export interface PutResourcePermissionInput {
  ActionType: PermissionActionType;
  SourceResourceArn: string;
  ResourceArn: string;
}

/** Input for `RegisterApplication`. */
export interface RegisterApplicationInput {
  ApplicationId: string;
  ApplicationType: "HANA";
  Instances: string[];
  SapInstanceNumber?: string;
  Sid?: string;
  Tags?: TagMap;
  Credentials: ApplicationCredential[];
}

/** Input for `StartApplicationRefresh`. */
export interface StartApplicationRefreshInput {
  ApplicationId: string;
}

/** Input for `UpdateApplicationSettings`. */
export interface UpdateApplicationSettingsInput {
  ApplicationId: string;
  CredentialsToAddOrUpdate?: ApplicationCredential[];
  CredentialsToRemove?: ApplicationCredential[];
  Backint?: BackintConfig;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const RETRYABLE_CODES = new Set([
  "InternalServerException",
  "ThrottlingException",
  "ServiceUnavailable",
  "RequestLimitExceeded",
]);

/** Query parameters documented per operation, forwarded from the request body. */
const QUERY_PARAMS: Record<string, readonly string[]> = {
  ListApplications: ["MaxResults", "NextToken"],
  ListComponents: ["MaxResults", "NextToken"],
  ListDatabases: ["MaxResults", "NextToken"],
  ListOperations: ["MaxResults", "NextToken"],
};

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(parsed: unknown, status: number): string {
  if (parsed !== null && typeof parsed === "object") {
    const record = parsed as Record<string, unknown>;
    const raw = record["__type"] ?? record["code"] ?? record["Code"];
    if (typeof raw === "string" && raw.length > 0) {
      const parts = raw.split("#");
      return parts[parts.length - 1] ?? raw;
    }
  }
  return `HttpStatus${status}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(25 * 2 ** attempt, 1000);
}

/**
 * Resolves `path` against the origin of `baseUrl`, refusing protocol-relative,
 * absolute or backslash-smuggled paths that would escape it (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any fragment. `undefined`
 * and empty values are dropped, and array values are repeated.
 */
export function appendQuery(path: string, params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, String(item));
      }
      continue;
    }
    search.append(key, String(value));
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  const separator = head.includes("?") ? "&" : "?";
  return `${head}${separator}${qs}${tail}`;
}

/**
 * Fills `{name}` placeholders of a path template with encoded values.
 * Throws when a placeholder has no value, so a request can never silently
 * target the wrong resource.
 */
export function fillPath(template: string, params: Record<string, string | undefined>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function pickQuery(operationId: string, body: unknown): Record<string, unknown> {
  const names = QUERY_PARAMS[operationId];
  if (names === undefined) {
    return {};
  }
  const record =
    body !== null && typeof body === "object" ? (body as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};
  for (const name of names) {
    out[name] = record[name];
  }
  return out;
}

/**
 * Client for AWS Systems Manager for SAP (2018-05-10).
 *
 * URL origin locking, timeouts, abort signals and retry with exponential
 * backoff live in {@link SsmSapClient.request} so each operation method stays a
 * thin, typed wrapper.
 */
export class SsmSapClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsmSapClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ssm-sap.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin-locked base URL of this client. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a path against the configured base URL, locked to its origin. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Issues one API request with retries, timeout and abort propagation.
   * `body` is serialized as JSON when defined; `query` is appended to `path`.
   */
  async request<T = JsonObject>(
    method: string,
    pathTemplate: string,
    init: {
      pathParams?: Record<string, string | undefined>;
      query?: Record<string, unknown>;
      body?: unknown;
      options?: RequestOptions;
    } = {}
  ): Promise<T> {
    const filled = fillPath(pathTemplate, init.pathParams ?? {});
    const path = appendQuery(filled, init.query ?? {});
    const url = this.buildUrl(path);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    const external = init.options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const code = errorCode(parsed, response.status);
        const retryable = RETRYABLE_STATUS.has(response.status) || RETRYABLE_CODES.has(code);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsmSapApiError(
          `HTTP ${response.status} ${code} for ${method} ${pathTemplate}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SsmSapApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private post<T = JsonObject>(
    operationId: string,
    path: string,
    body: unknown,
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("POST", path, {
      body,
      query: pickQuery(operationId, body),
      options,
    });
  }

  /** Removes permissions associated with the target database. */
  deleteResourcePermission(
    body: DeleteResourcePermissionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("DeleteResourcePermission", "/delete-resource-permission", body, options);
  }

  /** Deregisters an SAP application with AWS Systems Manager for SAP. */
  deregisterApplication(
    body: DeregisterApplicationInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("DeregisterApplication", "/deregister-application", body, options);
  }

  /** Gets an application and the components of the application. */
  getApplication(body: GetApplicationInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.post("GetApplication", "/get-application", body, options);
  }

  /** Gets the component of an application. */
  getComponent(body: GetComponentInput, options?: RequestOptions): Promise<JsonObject> {
    return this.post("GetComponent", "/get-component", body, options);
  }

  /** Gets the SAP HANA database of an application. */
  getDatabase(body: GetDatabaseInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.post("GetDatabase", "/get-database", body, options);
  }

  /** Gets the details of an operation by operation ID. */
  getOperation(body: GetOperationInput, options?: RequestOptions): Promise<JsonObject> {
    return this.post("GetOperation", "/get-operation", body, options);
  }

  /** Gets permissions associated with the target database. */
  getResourcePermission(
    body: GetResourcePermissionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("GetResourcePermission", "/get-resource-permission", body, options);
  }

  /** Lists all the applications registered with AWS Systems Manager for SAP. */
  listApplications(
    body: ListApplicationsInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("ListApplications", "/list-applications", body, options);
  }

  /** Lists all the components registered with AWS Systems Manager for SAP. */
  listComponents(body: ListComponentsInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.post("ListComponents", "/list-components", body, options);
  }

  /** Lists the SAP HANA databases of an application. */
  listDatabases(body: ListDatabasesInput = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.post("ListDatabases", "/list-databases", body, options);
  }

  /** Lists the operations performed by AWS Systems Manager for SAP. */
  listOperations(body: ListOperationsInput, options?: RequestOptions): Promise<JsonObject> {
    return this.post("ListOperations", "/list-operations", body, options);
  }

  /** Lists all tags on an SAP HANA application and/or database. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      options,
    });
  }

  /** Creates a tag for a resource by specifying the ARN. */
  tagResource(
    resourceArn: string,
    body: TagResourceInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      options,
    });
  }

  /** Adds permissions to the target database. */
  putResourcePermission(
    body: PutResourcePermissionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("PutResourcePermission", "/put-resource-permission", body, options);
  }

  /** Registers an SAP application with AWS Systems Manager for SAP. */
  registerApplication(
    body: RegisterApplicationInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("RegisterApplication", "/register-application", body, options);
  }

  /** Refreshes a registered application. */
  startApplicationRefresh(
    body: StartApplicationRefreshInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("StartApplicationRefresh", "/start-application-refresh", body, options);
  }

  /** Deletes the tags for a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys },
      options,
    });
  }

  /** Updates the settings of a registered application. */
  updateApplicationSettings(
    body: UpdateApplicationSettingsInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post("UpdateApplicationSettings", "/update-application-settings", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsmSapClientConfig = {}): SsmSapClient {
  return new SsmSapClient(config);
}
