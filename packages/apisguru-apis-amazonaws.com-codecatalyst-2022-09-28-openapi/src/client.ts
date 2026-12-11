/**
 * Zero-dependency TypeScript SDK for the Amazon CodeCatalyst API (2022-09-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors one (method, path) pair of the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi.json`.
 *
 * The transport is hardened against hostile input: origin overrides, path
 * traversal, prototype pollution, header injection, unbounded payloads and
 * access-token leakage.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Values accepted as a query string parameter. */
export type QueryValue = string | number | boolean | undefined;

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Extra options accepted by the generated endpoint methods. */
export interface CallOptions extends RequestOptions {
  query?: Record<string, QueryValue>;
}

/** Supplies a bearer token, possibly by performing an OAuth refresh. */
export type AccessTokenProvider = () => string | Promise<string>;

/** Configuration for {@link CodeCatalystClient}. */
export interface CodeCatalystClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenProvider?: AccessTokenProvider;
}

/** Error thrown for every non-2xx response. */
export class CodeCatalystApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeCatalystApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://codecatalyst.global.api.aws";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Object keys that may never reach a payload, query string or parsed result. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** C0 controls and DEL, the characters that enable header/CRLF injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header field name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** A single path segment made only of dots, optionally percent-encoded. */
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/** Percent-encoded dot or slash sequences used to smuggle traversal. */
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;

/** Keys whose values are masked before an error is surfaced. */
const SENSITIVE_KEY =
  /(?:secret|token|password|credential|authorization|cookie|api[-_]?key|private[-_]?key)/i;

/** Maximum object nesting accepted in a payload or query string. */
const MAX_PAYLOAD_DEPTH = 32;

/** Placeholder written in place of a sensitive value. */
export const REDACTED = "[REDACTED]";

/** Rejects header names or values that could split the HTTP message. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeaderName(name);
    assertSafeHeaderValue(name, value);
  }
}

/** Rejects header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing invalid header name");
  }
}

/** Rejects CR/LF and other control characters in a header value. */
export function assertSafeHeaderValue(name: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing control characters in header "${name}"`);
  }
}

/** Rejects path separators, dot segments and control characters in a path parameter. */
export function assertSafePathParam(key: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing control characters in path parameter "${key}"`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Refusing path separators in path parameter "${key}"`);
  }
  if (DOT_SEGMENT.test(value) || ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Refusing relative path segments in path parameter "${key}"`);
  }
}

/** Rejects prototype-polluting keys and non-plain objects at any depth. */
export function assertSafePayload(value: unknown, label = "payload", depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error(`Refusing ${label}: nesting exceeds ${MAX_PAYLOAD_DEPTH} levels`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, label, depth + 1);
    }
    return;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error(`Refusing ${label}: only plain objects and arrays are accepted`);
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Refusing ${label}: unsafe key "${key}"`);
    }
    assertSafePayload(record[key], label, depth + 1);
  }
}

/** Masks credential-looking fields so errors never echo a token. */
export function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactSensitive(record[key]);
  }
  return out;
}

/** True when a signal exists and has already fired. */
function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Space, project and repository name. */
export type NameString = string;
/** System-generated unique identifier. */
export type Uuid = string;
/** Opaque pagination token. */
export type NextToken = string;
/** RFC 3339 timestamp. */
export type Timestamp = string;
/** Status of a Dev Environment. */
export type DevEnvironmentStatus =
  | "PENDING"
  | "RUNNING"
  | "STARTING"
  | "STOPPING"
  | "STOPPED"
  | "FAILED"
  | "DELETING"
  | "DELETED";
/** EC2 instance type backing a Dev Environment. */
export type InstanceType =
  | "dev.standard1.small"
  | "dev.standard1.medium"
  | "dev.standard1.large"
  | "dev.standard1.xlarge";

/** Information about an IDE configured for a Dev Environment. */
export interface IdeConfiguration {
  runtime?: string;
  name?: string;
}

/** Information about a repository cloned into a Dev Environment. */
export interface RepositoryInput {
  repositoryName: string;
  branchName?: string;
}

/** Information about persistent storage for a Dev Environment. */
export interface PersistentStorageConfiguration {
  sizeInGiB?: number;
}

/** Information about a filter used to narrow list results. */
export interface Filter {
  key: string;
  values: string[];
  comparisonOperator?: string;
}

/** Information about a project filter. */
export interface ProjectListFilter {
  key: "hasAccessTo";
  values: string[];
  comparisonOperator?: "EQ" | "GT" | "GE" | "LT" | "LE";
}

/** Configuration of a Dev Environment session. */
export interface DevEnvironmentSessionConfiguration {
  sessionType: "SSM" | "SSH";
  executeCommandSessionConfiguration?: {
    command: string;
    arguments?: string[];
  };
}

/** Command executed when an SSH session begins. */
export interface ExecuteCommandSessionConfiguration {
  command: string;
  arguments?: string[];
}

/** Personal access token summary. */
export interface AccessTokenSummary {
  id: string;
  name: string;
  expiresTime?: Timestamp;
}

/** Project summary. */
export interface ProjectSummary {
  name: string;
  displayName?: string;
  description?: string;
}

/** Space summary. */
export interface SpaceSummary {
  name: NameString;
  regionName: string;
  displayName?: string;
  description?: string;
}

/** Dev Environment summary returned by list operations. */
export interface DevEnvironmentSummary {
  spaceName?: NameString;
  projectName?: NameString;
  id: Uuid;
  lastUpdatedTime: Timestamp;
  creatorId: string;
  status: DevEnvironmentStatus;
  statusReason?: string;
  repositories: Array<{ repositoryName: string; branchName?: string }>;
  alias?: string;
  ides?: Array<{ runtime?: string; name?: string }>;
  instanceType: InstanceType;
  inactivityTimeoutMinutes: number;
  persistentStorage: { sizeInGiB: number };
}

/** Active session summary for a Dev Environment. */
export interface DevEnvironmentSessionSummary {
  spaceName: NameString;
  projectName: NameString;
  devEnvironmentId: Uuid;
  startedTime: Timestamp;
  id: string;
}

/** Access details for connecting to a Dev Environment session. */
export interface DevEnvironmentAccessDetails {
  streamUrl: string;
  tokenValue: string;
}

/** Information about an event log entry. */
export interface EventLogEntry {
  id: string;
  eventName: string;
  eventType: string;
  eventCategory: string;
  eventSource: string;
  eventTime: Timestamp;
  operationType: "READONLY" | "MUTATION";
  userIdentity: {
    userType: "USER" | "AWS_ACCOUNT" | "UNKNOWN";
    principalId: string;
    userName?: string;
    awsAccountId?: string;
  };
  projectInformation?: { name?: string; projectId?: string };
  requestId?: string;
  requestPayload?: { contentType?: string; data?: string };
  responsePayload?: { contentType?: string; data?: string };
  errorCode?: string;
  sourceIpAddress?: string;
  userAgent?: string;
}

/** Source repository summary. */
export interface ListSourceRepositoriesItem {
  id: Uuid;
  name: string;
  description?: string;
  lastUpdatedTime: Timestamp;
  createdTime: Timestamp;
}

/** Branch summary. */
export interface ListSourceRepositoryBranchesItem {
  ref?: string;
  name?: string;
  lastUpdatedTime?: Timestamp;
  headCommitId?: string;
}

export interface CreateAccessTokenRequest extends JsonObject {
  name: string;
  expiresTime?: Timestamp;
}

export interface CreateAccessTokenResponse extends JsonObject {
  secret?: string;
  name?: string;
  expiresTime?: Timestamp;
  accessTokenId?: string;
}

export interface ListAccessTokensRequest extends JsonObject {
  maxResults?: number;
  nextToken?: NextToken;
}

export interface ListAccessTokensResponse extends JsonObject {
  items?: AccessTokenSummary[];
  nextToken?: NextToken;
}

export interface CreateProjectRequest extends JsonObject {
  displayName: string;
  description?: string;
}

export interface CreateProjectResponse extends JsonObject {
  spaceName?: NameString;
  name?: NameString;
  displayName?: string;
  description?: string;
}

export interface GetProjectResponse extends JsonObject {
  spaceName?: NameString;
  name?: string;
  displayName?: string;
  description?: string;
}

export interface DeleteProjectResponse extends JsonObject {
  spaceName?: NameString;
  name?: NameString;
  displayName?: string;
}

export interface UpdateProjectRequest extends JsonObject {
  description?: string;
}

export type UpdateProjectResponse = JsonObject;

export interface GetSpaceResponse extends JsonObject {
  name?: NameString;
  regionName?: string;
  displayName?: string;
  description?: string;
}

export interface DeleteSpaceResponse extends JsonObject {
  name?: NameString;
  displayName?: string;
}

export interface UpdateSpaceRequest extends JsonObject {
  description?: string;
}

export type UpdateSpaceResponse = JsonObject;

export interface ListSpacesRequest extends JsonObject {
  nextToken?: NextToken;
}

export interface ListSpacesResponse extends JsonObject {
  nextToken?: NextToken;
  items?: SpaceSummary[];
}

export interface ListProjectsRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
  filters?: ProjectListFilter[];
}

export interface ListProjectsResponse extends JsonObject {
  nextToken?: NextToken;
  items?: ProjectSummary[];
}

export interface GetSubscriptionResponse extends JsonObject {
  subscriptionType?: string;
  awsAccountName?: NameString;
}

export interface GetUserDetailsResponse extends JsonObject {
  userId?: string;
  userName?: string;
  displayName?: string;
  primaryEmail?: { email?: string; verified?: boolean };
  version?: string;
}

export interface VerifySessionResponse extends JsonObject {
  identity?: string;
}

export interface CreateDevEnvironmentRequest extends JsonObject {
  repositories?: RepositoryInput[];
  clientToken?: string;
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType: InstanceType;
  inactivityTimeoutMinutes?: number;
  persistentStorage: PersistentStorageConfiguration;
}

export interface CreateDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
}

export interface GetDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  lastUpdatedTime?: Timestamp;
  creatorId?: string;
  status?: DevEnvironmentStatus;
  statusReason?: string;
  repositories?: Array<{ repositoryName: string; branchName?: string }>;
  alias?: string;
  ides?: Array<{ runtime?: string; name?: string }>;
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
  persistentStorage?: { sizeInGiB: number };
}

export interface DeleteDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
}

export interface UpdateDevEnvironmentRequest extends JsonObject {
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
  clientToken?: string;
}

export interface UpdateDevEnvironmentResponse extends JsonObject {
  id?: Uuid;
  spaceName?: NameString;
  projectName?: NameString;
  alias?: string;
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
  clientToken?: string;
}

export interface ListDevEnvironmentsRequest extends JsonObject {
  filters?: Filter[];
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListDevEnvironmentsResponse extends JsonObject {
  items?: DevEnvironmentSummary[];
  nextToken?: NextToken;
}

export interface ListDevEnvironmentSessionsRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListDevEnvironmentSessionsResponse extends JsonObject {
  items?: DevEnvironmentSessionSummary[];
  nextToken?: NextToken;
}

export interface StartDevEnvironmentRequest extends JsonObject {
  ides?: IdeConfiguration[];
  instanceType?: InstanceType;
  inactivityTimeoutMinutes?: number;
}

export interface StartDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  status?: DevEnvironmentStatus;
}

export interface StartDevEnvironmentSessionRequest extends JsonObject {
  sessionConfiguration: DevEnvironmentSessionConfiguration;
}

export interface StartDevEnvironmentSessionResponse extends JsonObject {
  accessDetails?: DevEnvironmentAccessDetails;
  sessionId?: string;
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
}

export interface StopDevEnvironmentResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  status?: DevEnvironmentStatus;
}

export interface StopDevEnvironmentSessionResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  id?: Uuid;
  sessionId?: string;
}

export interface CreateSourceRepositoryRequest extends JsonObject {
  description?: string;
}

export interface CreateSourceRepositoryResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  name?: string;
  description?: string;
}

export interface DeleteSourceRepositoryResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  name?: string;
}

export interface GetSourceRepositoryResponse extends JsonObject {
  spaceName?: NameString;
  projectName?: NameString;
  name?: string;
  description?: string;
  lastUpdatedTime?: Timestamp;
  createdTime?: Timestamp;
}

export interface GetSourceRepositoryCloneUrlsResponse extends JsonObject {
  https?: string;
}

export interface CreateSourceRepositoryBranchRequest extends JsonObject {
  headCommitId?: string;
}

export interface CreateSourceRepositoryBranchResponse extends JsonObject {
  ref?: string;
  name?: string;
  lastUpdatedTime?: Timestamp;
  headCommitId?: string;
}

export interface ListSourceRepositoriesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListSourceRepositoriesResponse extends JsonObject {
  items?: ListSourceRepositoriesItem[];
  nextToken?: NextToken;
}

export interface ListSourceRepositoryBranchesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListSourceRepositoryBranchesResponse extends JsonObject {
  items?: ListSourceRepositoryBranchesItem[];
  nextToken?: NextToken;
}

export interface ListEventLogsRequest extends JsonObject {
  startTime: Timestamp;
  endTime: Timestamp;
  eventName?: string;
  nextToken?: NextToken;
  maxResults?: number;
}

export interface ListEventLogsResponse extends JsonObject {
  nextToken?: NextToken;
  items?: EventLogEntry[];
}

export type DeleteAccessTokenResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "PUT", path: "/v1/accessTokens", operationId: "CreateAccessToken" },
  { method: "POST", path: "/v1/accessTokens", operationId: "ListAccessTokens" },
  {
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments",
    operationId: "CreateDevEnvironment",
  },
  {
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments",
    operationId: "ListDevEnvironments",
  },
  { method: "PUT", path: "/v1/spaces/{spaceName}/projects", operationId: "CreateProject" },
  { method: "POST", path: "/v1/spaces/{spaceName}/projects", operationId: "ListProjects" },
  {
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
    operationId: "CreateSourceRepository",
  },
  {
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
    operationId: "DeleteSourceRepository",
  },
  {
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
    operationId: "GetSourceRepository",
  },
  {
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches/{name}",
    operationId: "CreateSourceRepositoryBranch",
  },
  { method: "DELETE", path: "/v1/accessTokens/{id}", operationId: "DeleteAccessToken" },
  {
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
    operationId: "DeleteDevEnvironment",
  },
  {
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
    operationId: "GetDevEnvironment",
  },
  {
    method: "PATCH",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
    operationId: "UpdateDevEnvironment",
  },
  { method: "DELETE", path: "/v1/spaces/{spaceName}/projects/{name}", operationId: "DeleteProject" },
  { method: "GET", path: "/v1/spaces/{spaceName}/projects/{name}", operationId: "GetProject" },
  { method: "PATCH", path: "/v1/spaces/{spaceName}/projects/{name}", operationId: "UpdateProject" },
  { method: "DELETE", path: "/v1/spaces/{name}", operationId: "DeleteSpace" },
  { method: "GET", path: "/v1/spaces/{name}", operationId: "GetSpace" },
  { method: "PATCH", path: "/v1/spaces/{name}", operationId: "UpdateSpace" },
  {
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/cloneUrls",
    operationId: "GetSourceRepositoryCloneUrls",
  },
  {
    method: "GET",
    path: "/v1/spaces/{spaceName}/subscription",
    operationId: "GetSubscription",
  },
  { method: "GET", path: "/userDetails", operationId: "GetUserDetails" },
  {
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{devEnvironmentId}/sessions",
    operationId: "ListDevEnvironmentSessions",
  },
  { method: "POST", path: "/v1/spaces/{spaceName}/eventLogs", operationId: "ListEventLogs" },
  {
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories",
    operationId: "ListSourceRepositories",
  },
  {
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches",
    operationId: "ListSourceRepositoryBranches",
  },
  { method: "POST", path: "/v1/spaces", operationId: "ListSpaces" },
  {
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/start",
    operationId: "StartDevEnvironment",
  },
  {
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session",
    operationId: "StartDevEnvironmentSession",
  },
  {
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/stop",
    operationId: "StopDevEnvironment",
  },
  {
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session/{sessionId}",
    operationId: "StopDevEnvironmentSession",
  },
  { method: "GET", path: "/session", operationId: "VerifySession" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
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
  const segments = url.pathname.split("/");
  for (const segment of segments) {
    if (DOT_SEGMENT.test(segment)) {
      throw new Error("Refusing to send a request with a relative path segment");
    }
  }
  return url.toString();
}

/** Serialises query parameters, dropping undefined/empty values and unsafe keys. */
export function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Refusing unsafe query key "${key}"`);
    }
    if (value === undefined || value === "") {
      continue;
    }
    if (typeof value === "string" && CONTROL_CHARS.test(value)) {
      throw new Error(`Refusing control characters in query parameter "${key}"`);
    }
    search.append(key, String(value));
  }
  return search.toString();
}

/**
 * Client for the Amazon CodeCatalyst API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, token
 * refresh serialisation) live in one place so each endpoint method stays a
 * thin, typed wrapper.
 */
export class CodeCatalystClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: AccessTokenProvider | undefined;
  private refreshInFlight: Promise<string> | null = null;

  constructor(config: CodeCatalystClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    assertSafeHeaders(this.defaultHeaders);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Obtains an access token, coalescing concurrent callers onto one refresh so
   * a burst of requests can never trigger parallel token exchanges.
   */
  async getAccessToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.refreshInFlight === null) {
      this.refreshInFlight = Promise.resolve()
        .then(() => this.tokenProvider?.() ?? "")
        .finally(() => {
          this.refreshInFlight = null;
        });
    }
    return this.refreshInFlight;
  }

  /** Fills `{param}` placeholders in a path template, validating each value. */
  private expand(template: string, params: Record<string, string | number>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      const text = String(value);
      assertSafePathParam(key, text);
      return encodeURIComponent(text);
    });
  }

  /** Builds the final header set, rejecting any injected header. */
  private buildHeaders(extra: Record<string, string>, token: string | undefined): Headers {
    const merged: Record<string, string> = { ...this.defaultHeaders, ...extra };
    if (token !== undefined) {
      assertSafeHeaderValue("Authorization", token);
      merged.Authorization = `Bearer ${token}`;
    }
    assertSafeHeaders(merged);
    return new Headers(merged);
  }

  /**
   * Sends one request, retrying transient failures with backoff.
   *
   * A caller-initiated abort is never retried: once the external signal fires
   * the request is finished, while a client-side timeout or a transport error
   * still consumes the retry budget.
   */
  private async request<T>(
    httpMethod: string,
    template: string,
    pathParams: Record<string, string | number>,
    body: JsonObject | undefined,
    options: CallOptions
  ): Promise<T> {
    assertSafeHeaders(options.headers ?? {});
    if (body !== undefined) {
      assertSafePayload(body, "request body");
    }
    const queryString = toQueryString(options.query ?? {});
    const path = this.expand(template, pathParams);
    const url = this.buildUrl(queryString.length > 0 ? `${path}?${queryString}` : path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options.signal ?? this.signal;
    if (isAborted(external)) {
      throw new Error(`Request aborted before it was sent: ${httpMethod} ${path}`);
    }
    const token = await this.getAccessToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      let cancelledExternally = false;
      const onAbort = (): void => {
        cancelledExternally = true;
        controller.abort();
      };
      external?.addEventListener("abort", onAbort);
      try {
        const headers = this.buildHeaders(options.headers ?? {}, token);
        const response = await this.fetchImpl(url, {
          method: httpMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeCatalystApiError(
          `HTTP ${response.status} for ${httpMethod} ${path}`,
          response.status,
          redactSensitive(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeCatalystApiError || cancelledExternally) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Creates a personal access token (PAT) for the current user. */
  createAccessToken(
    body: CreateAccessTokenRequest,
    options: CallOptions = {}
  ): Promise<CreateAccessTokenResponse> {
    return this.request("PUT", "/v1/accessTokens", {}, body, options);
  }

  /** Lists all personal access tokens associated with the calling user. */
  listAccessTokens(
    body: ListAccessTokensRequest = {},
    options: CallOptions = {}
  ): Promise<ListAccessTokensResponse> {
    return this.request("POST", "/v1/accessTokens", {}, body, options);
  }

  /** Deletes a specified personal access token. */
  deleteAccessToken(id: string, options: CallOptions = {}): Promise<DeleteAccessTokenResponse> {
    return this.request("DELETE", "/v1/accessTokens/{id}", { id }, undefined, options);
  }

  /** Creates a project in the specified space. */
  createProject(
    spaceName: string,
    body: CreateProjectRequest,
    options: CallOptions = {}
  ): Promise<CreateProjectResponse> {
    return this.request("PUT", "/v1/spaces/{spaceName}/projects", { spaceName }, body, options);
  }

  /** Retrieves a list of projects in a space. */
  listProjects(
    spaceName: string,
    body: ListProjectsRequest = {},
    options: CallOptions = {}
  ): Promise<ListProjectsResponse> {
    return this.request("POST", "/v1/spaces/{spaceName}/projects", { spaceName }, body, options);
  }

  /** Deletes a project in a space. */
  deleteProject(
    spaceName: string,
    name: string,
    options: CallOptions = {}
  ): Promise<DeleteProjectResponse> {
    return this.request(
      "DELETE",
      "/v1/spaces/{spaceName}/projects/{name}",
      { spaceName, name },
      undefined,
      options
    );
  }

  /** Returns information about a project. */
  getProject(
    spaceName: string,
    name: string,
    options: CallOptions = {}
  ): Promise<GetProjectResponse> {
    return this.request(
      "GET",
      "/v1/spaces/{spaceName}/projects/{name}",
      { spaceName, name },
      undefined,
      options
    );
  }

  /** Changes one or more values for a project. */
  updateProject(
    spaceName: string,
    name: string,
    body: UpdateProjectRequest = {},
    options: CallOptions = {}
  ): Promise<UpdateProjectResponse> {
    return this.request(
      "PATCH",
      "/v1/spaces/{spaceName}/projects/{name}",
      { spaceName, name },
      body,
      options
    );
  }

  /** Deletes a space. */
  deleteSpace(name: string, options: CallOptions = {}): Promise<DeleteSpaceResponse> {
    return this.request("DELETE", "/v1/spaces/{name}", { name }, undefined, options);
  }

  /** Returns information about a space. */
  getSpace(name: string, options: CallOptions = {}): Promise<GetSpaceResponse> {
    return this.request("GET", "/v1/spaces/{name}", { name }, undefined, options);
  }

  /** Changes one or more values for a space. */
  updateSpace(
    name: string,
    body: UpdateSpaceRequest = {},
    options: CallOptions = {}
  ): Promise<UpdateSpaceResponse> {
    return this.request("PATCH", "/v1/spaces/{name}", { name }, body, options);
  }

  /** Retrieves a list of spaces. */
  listSpaces(
    body: ListSpacesRequest = {},
    options: CallOptions = {}
  ): Promise<ListSpacesResponse> {
    return this.request("POST", "/v1/spaces", {}, body, options);
  }

  /** Returns the Amazon Web Services billing account and plan for a space. */
  getSubscription(spaceName: string, options: CallOptions = {}): Promise<GetSubscriptionResponse> {
    return this.request(
      "GET",
      "/v1/spaces/{spaceName}/subscription",
      { spaceName },
      undefined,
      options
    );
  }

  /** Returns information about a user. */
  getUserDetails(
    query: { id?: string; userName?: string } = {},
    options: CallOptions = {}
  ): Promise<GetUserDetailsResponse> {
    return this.request("GET", "/userDetails", {}, undefined, { ...options, query });
  }

  /** Verifies whether the calling user has a valid login and session. */
  verifySession(options: CallOptions = {}): Promise<VerifySessionResponse> {
    return this.request("GET", "/session", {}, undefined, options);
  }

  /** Creates a Dev Environment in a project. */
  createDevEnvironment(
    spaceName: string,
    projectName: string,
    body: CreateDevEnvironmentRequest,
    options: CallOptions = {}
  ): Promise<CreateDevEnvironmentResponse> {
    return this.request(
      "PUT",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments",
      { spaceName, projectName },
      body,
      options
    );
  }

  /** Retrieves a list of Dev Environments in a project. */
  listDevEnvironments(
    spaceName: string,
    projectName: string,
    body: ListDevEnvironmentsRequest = {},
    options: CallOptions = {}
  ): Promise<ListDevEnvironmentsResponse> {
    return this.request(
      "POST",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments",
      { spaceName, projectName },
      body,
      options
    );
  }

  /** Deletes a Dev Environment. */
  deleteDevEnvironment(
    spaceName: string,
    projectName: string,
    id: string,
    options: CallOptions = {}
  ): Promise<DeleteDevEnvironmentResponse> {
    return this.request(
      "DELETE",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
      { spaceName, projectName, id },
      undefined,
      options
    );
  }

  /** Returns information about a Dev Environment. */
  getDevEnvironment(
    spaceName: string,
    projectName: string,
    id: string,
    options: CallOptions = {}
  ): Promise<GetDevEnvironmentResponse> {
    return this.request(
      "GET",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
      { spaceName, projectName, id },
      undefined,
      options
    );
  }

  /** Changes one or more values for a Dev Environment. */
  updateDevEnvironment(
    spaceName: string,
    projectName: string,
    id: string,
    body: UpdateDevEnvironmentRequest = {},
    options: CallOptions = {}
  ): Promise<UpdateDevEnvironmentResponse> {
    return this.request(
      "PATCH",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
      { spaceName, projectName, id },
      body,
      options
    );
  }

  /** Lists active sessions for a Dev Environment. */
  listDevEnvironmentSessions(
    spaceName: string,
    projectName: string,
    devEnvironmentId: string,
    body: ListDevEnvironmentSessionsRequest = {},
    options: CallOptions = {}
  ): Promise<ListDevEnvironmentSessionsResponse> {
    return this.request(
      "POST",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{devEnvironmentId}/sessions",
      { spaceName, projectName, devEnvironmentId },
      body,
      options
    );
  }

  /** Starts a Dev Environment and puts it into an active state. */
  startDevEnvironment(
    spaceName: string,
    projectName: string,
    id: string,
    body: StartDevEnvironmentRequest = {},
    options: CallOptions = {}
  ): Promise<StartDevEnvironmentResponse> {
    return this.request(
      "PUT",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/start",
      { spaceName, projectName, id },
      body,
      options
    );
  }

  /** Starts a session for a Dev Environment. */
  startDevEnvironmentSession(
    spaceName: string,
    projectName: string,
    id: string,
    body: StartDevEnvironmentSessionRequest,
    options: CallOptions = {}
  ): Promise<StartDevEnvironmentSessionResponse> {
    return this.request(
      "PUT",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session",
      { spaceName, projectName, id },
      body,
      options
    );
  }

  /** Stops a Dev Environment. */
  stopDevEnvironment(
    spaceName: string,
    projectName: string,
    id: string,
    options: CallOptions = {}
  ): Promise<StopDevEnvironmentResponse> {
    return this.request(
      "PUT",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/stop",
      { spaceName, projectName, id },
      undefined,
      options
    );
  }

  /** Stops a session for a Dev Environment. */
  stopDevEnvironmentSession(
    spaceName: string,
    projectName: string,
    id: string,
    sessionId: string,
    options: CallOptions = {}
  ): Promise<StopDevEnvironmentSessionResponse> {
    return this.request(
      "DELETE",
      "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session/{sessionId}",
      { spaceName, projectName, id, sessionId },
      undefined,
      options
    );
  }

  /** Creates an empty Git-based source repository in a project. */
  createSourceRepository(
    spaceName: string,
    projectName: string,
    name: string,
    body: CreateSourceRepositoryRequest = {},
    options: CallOptions = {}
  ): Promise<CreateSourceRepositoryResponse> {
    return this.request(
      "PUT",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
      { spaceName, projectName, name },
      body,
      options
    );
  }

  /** Deletes a source repository. */
  deleteSourceRepository(
    spaceName: string,
    projectName: string,
    name: string,
    options: CallOptions = {}
  ): Promise<DeleteSourceRepositoryResponse> {
    return this.request(
      "DELETE",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
      { spaceName, projectName, name },
      undefined,
      options
    );
  }

  /** Returns information about a source repository. */
  getSourceRepository(
    spaceName: string,
    projectName: string,
    name: string,
    options: CallOptions = {}
  ): Promise<GetSourceRepositoryResponse> {
    return this.request(
      "GET",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
      { spaceName, projectName, name },
      undefined,
      options
    );
  }

  /** Returns the clone URLs of a source repository. */
  getSourceRepositoryCloneUrls(
    spaceName: string,
    projectName: string,
    sourceRepositoryName: string,
    options: CallOptions = {}
  ): Promise<GetSourceRepositoryCloneUrlsResponse> {
    return this.request(
      "GET",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/cloneUrls",
      { spaceName, projectName, sourceRepositoryName },
      undefined,
      options
    );
  }

  /** Creates a branch in a source repository. */
  createSourceRepositoryBranch(
    spaceName: string,
    projectName: string,
    sourceRepositoryName: string,
    name: string,
    body: CreateSourceRepositoryBranchRequest = {},
    options: CallOptions = {}
  ): Promise<CreateSourceRepositoryBranchResponse> {
    return this.request(
      "PUT",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches/{name}",
      { spaceName, projectName, sourceRepositoryName, name },
      body,
      options
    );
  }

  /** Retrieves a list of source repositories in a project. */
  listSourceRepositories(
    spaceName: string,
    projectName: string,
    body: ListSourceRepositoriesRequest = {},
    options: CallOptions = {}
  ): Promise<ListSourceRepositoriesResponse> {
    return this.request(
      "POST",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories",
      { spaceName, projectName },
      body,
      options
    );
  }

  /** Retrieves a list of branches in a source repository. */
  listSourceRepositoryBranches(
    spaceName: string,
    projectName: string,
    sourceRepositoryName: string,
    body: ListSourceRepositoryBranchesRequest = {},
    options: CallOptions = {}
  ): Promise<ListSourceRepositoryBranchesResponse> {
    return this.request(
      "POST",
      "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches",
      { spaceName, projectName, sourceRepositoryName },
      body,
      options
    );
  }

  /** Retrieves a list of events that occurred in a space. */
  listEventLogs(
    spaceName: string,
    body: ListEventLogsRequest,
    options: CallOptions = {}
  ): Promise<ListEventLogsResponse> {
    return this.request(
      "POST",
      "/v1/spaces/{spaceName}/eventLogs",
      { spaceName },
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeCatalystClientConfig = {}): CodeCatalystClient {
  return new CodeCatalystClient(config);
}
