/**
 * Zero-dependency TypeScript SDK for the Cloud Deploy API
 * (`apisguru-apis-googleapis.com-clouddeploy-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** Default API root taken from the OpenAPI document servers entry. */
export const DEFAULT_BASE_URL = "https://clouddeploy.googleapis.com";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Single source of truth for every operation: the SDK method name, the HTTP
 * method, the path template, the path parameter, the OpenAPI operation id and
 * whether the operation accepts a request body.
 */
type Route = readonly [
  name: string,
  method: string,
  path: string,
  param: string,
  operationId: string,
  hasBody: boolean,
];

const ROUTES: readonly Route[] = [
  ["deleteTarget", "DELETE", "/v1/{name}", "name", "clouddeploy.projects.locations.targets.delete", false],
  ["getTarget", "GET", "/v1/{name}", "name", "clouddeploy.projects.locations.targets.get", false],
  ["patchTarget", "PATCH", "/v1/{name}", "name", "clouddeploy.projects.locations.targets.patch", true],
  ["listLocations", "GET", "/v1/{name}/locations", "name", "clouddeploy.projects.locations.list", false],
  ["listOperations", "GET", "/v1/{name}/operations", "name", "clouddeploy.projects.locations.operations.list", false],
  [
    "abandonRelease",
    "POST",
    "/v1/{name}:abandon",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.abandon",
    true,
  ],
  [
    "advanceRollout",
    "POST",
    "/v1/{name}:advance",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.advance",
    true,
  ],
  [
    "approveRollout",
    "POST",
    "/v1/{name}:approve",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.approve",
    true,
  ],
  ["cancelOperation", "POST", "/v1/{name}:cancel", "name", "clouddeploy.projects.locations.operations.cancel", true],
  [
    "rollbackTarget",
    "POST",
    "/v1/{name}:rollbackTarget",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.rollbackTarget",
    true,
  ],
  [
    "terminateJobRun",
    "POST",
    "/v1/{name}:terminate",
    "name",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.terminate",
    true,
  ],
  [
    "listAutomationRuns",
    "GET",
    "/v1/{parent}/automationRuns",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.automationRuns.list",
    false,
  ],
  [
    "listAutomations",
    "GET",
    "/v1/{parent}/automations",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.automations.list",
    false,
  ],
  [
    "createAutomation",
    "POST",
    "/v1/{parent}/automations",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.automations.create",
    true,
  ],
  [
    "listCustomTargetTypes",
    "GET",
    "/v1/{parent}/customTargetTypes",
    "parent",
    "clouddeploy.projects.locations.customTargetTypes.list",
    false,
  ],
  [
    "createCustomTargetType",
    "POST",
    "/v1/{parent}/customTargetTypes",
    "parent",
    "clouddeploy.projects.locations.customTargetTypes.create",
    true,
  ],
  [
    "listDeliveryPipelines",
    "GET",
    "/v1/{parent}/deliveryPipelines",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.list",
    false,
  ],
  [
    "createDeliveryPipeline",
    "POST",
    "/v1/{parent}/deliveryPipelines",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.create",
    true,
  ],
  [
    "listJobRuns",
    "GET",
    "/v1/{parent}/jobRuns",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.list",
    false,
  ],
  [
    "listReleases",
    "GET",
    "/v1/{parent}/releases",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.releases.list",
    false,
  ],
  [
    "createRelease",
    "POST",
    "/v1/{parent}/releases",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.releases.create",
    true,
  ],
  [
    "listRollouts",
    "GET",
    "/v1/{parent}/rollouts",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.list",
    false,
  ],
  [
    "createRollout",
    "POST",
    "/v1/{parent}/rollouts",
    "parent",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.create",
    true,
  ],
  ["listTargets", "GET", "/v1/{parent}/targets", "parent", "clouddeploy.projects.locations.targets.list", false],
  ["createTarget", "POST", "/v1/{parent}/targets", "parent", "clouddeploy.projects.locations.targets.create", true],
  [
    "getIamPolicy",
    "GET",
    "/v1/{resource}:getIamPolicy",
    "resource",
    "clouddeploy.projects.locations.targets.getIamPolicy",
    false,
  ],
  [
    "setIamPolicy",
    "POST",
    "/v1/{resource}:setIamPolicy",
    "resource",
    "clouddeploy.projects.locations.targets.setIamPolicy",
    true,
  ],
  [
    "testIamPermissions",
    "POST",
    "/v1/{resource}:testIamPermissions",
    "resource",
    "clouddeploy.projects.locations.targets.testIamPermissions",
    true,
  ],
  [
    "ignoreJob",
    "POST",
    "/v1/{rollout}:ignoreJob",
    "rollout",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.ignoreJob",
    true,
  ],
  [
    "retryJob",
    "POST",
    "/v1/{rollout}:retryJob",
    "rollout",
    "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.retryJob",
    true,
  ],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([, method, path, , operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into the endpoint template. */
export type PathParams = Readonly<Record<string, string>>;

/** Query parameters of a request. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller abort signal forwarded to the in-flight request. */
  signal?: AbortSignal;
}

/** Fully generic request description accepted by {@link OrchidClient.request}. */
export interface OperationInput extends RequestOptions {
  readonly path?: PathParams;
  readonly query?: QueryParams;
  readonly body?: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

/** Common Google API query parameters present on every path. */
export interface GlobalQuery {
  [param: string]: QueryValue;
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}

/** Pagination parameters shared by collection endpoints. */
export interface PageQuery extends GlobalQuery {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Generic collection response envelope. */
export interface Page<T> {
  readonly nextPageToken?: string;
  readonly unreachable?: string[];
  readonly items?: T[];
}

/** A long-running operation returned by mutating endpoints. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: Record<string, unknown>;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** Logical error model used by `Operation.error`. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: Record<string, unknown>[];
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** A Cloud Deploy target resource. */
export interface Target {
  readonly name?: string;
  readonly targetId?: string;
  readonly uid?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly requireApproval?: boolean;
  readonly annotations?: Record<string, string>;
  readonly labels?: Record<string, string>;
  readonly deployParameters?: Record<string, string>;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy delivery pipeline resource. */
export interface DeliveryPipeline {
  readonly name?: string;
  readonly uid?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly suspended?: boolean;
  readonly annotations?: Record<string, string>;
  readonly labels?: Record<string, string>;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy release resource. */
export interface Release {
  readonly name?: string;
  readonly uid?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly abandoned?: boolean;
  readonly skaffoldVersion?: string;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy rollout resource. */
export interface Rollout {
  readonly name?: string;
  readonly uid?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly targetId?: string;
  readonly state?: string;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy job run resource. */
export interface JobRun {
  readonly name?: string;
  readonly uid?: string;
  readonly etag?: string;
  readonly jobId?: string;
  readonly phaseId?: string;
  readonly state?: string;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy automation resource. */
export interface Automation {
  readonly name?: string;
  readonly uid?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly suspended?: boolean;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy automation run resource. */
export interface AutomationRun {
  readonly name?: string;
  readonly etag?: string;
  readonly automationId?: string;
  readonly targetId?: string;
  readonly state?: string;
  readonly [key: string]: unknown;
}

/** A Cloud Deploy custom target type resource. */
export interface CustomTargetType {
  readonly name?: string;
  readonly uid?: string;
  readonly customTargetTypeId?: string;
  readonly description?: string;
  readonly etag?: string;
  readonly [key: string]: unknown;
}

/** An IAM policy document. */
export interface Policy {
  readonly version?: number;
  readonly etag?: string;
  readonly bindings?: { role?: string; members?: string[]; condition?: Record<string, unknown> }[];
  readonly auditConfigs?: Record<string, unknown>[];
}

/** Response of `GET /v1/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: Location[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{name}/operations`. */
export interface ListOperationsResponse {
  readonly operations?: Operation[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v1/{parent}/targets`. */
export type ListTargetsResponse = Page<Target> & { targets?: Target[] };

/** Response of `GET /v1/{parent}/deliveryPipelines`. */
export type ListDeliveryPipelinesResponse = Page<DeliveryPipeline> & { deliveryPipelines?: DeliveryPipeline[] };

/** Response of `GET /v1/{parent}/releases`. */
export type ListReleasesResponse = Page<Release> & { releases?: Release[] };

/** Response of `GET /v1/{parent}/rollouts`. */
export type ListRolloutsResponse = Page<Rollout> & { rollouts?: Rollout[] };

/** Response of `GET /v1/{parent}/jobRuns`. */
export type ListJobRunsResponse = Page<JobRun> & { jobRuns?: JobRun[] };

/** Response of `GET /v1/{parent}/automations`. */
export type ListAutomationsResponse = Page<Automation> & { automations?: Automation[] };

/** Response of `GET /v1/{parent}/automationRuns`. */
export type ListAutomationRunsResponse = Page<AutomationRun> & { automationRuns?: AutomationRun[] };

/** Response of `GET /v1/{parent}/customTargetTypes`. */
export type ListCustomTargetTypesResponse = Page<CustomTargetType> & { customTargetTypes?: CustomTargetType[] };

/** Request body of `POST /v1/{resource}:setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request body of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: string[];
}

/** Response of `POST /v1/{resource}:testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: string[];
}

/** Request body of `POST /v1/{name}:abandon`. */
export interface AbandonReleaseRequest {
  readonly [key: string]: unknown;
}

/** Response of `POST /v1/{name}:abandon`. */
export interface AbandonReleaseResponse {
  readonly [key: string]: unknown;
}

/** Request body of `POST /v1/{name}:advance`. */
export interface AdvanceRolloutRequest {
  readonly phaseId?: string;
}

/** Response of `POST /v1/{name}:advance`. */
export interface AdvanceRolloutResponse {
  readonly [key: string]: unknown;
}

/** Request body of `POST /v1/{name}:approve`. */
export interface ApproveRolloutRequest {
  readonly approved?: boolean;
}

/** Response of `POST /v1/{name}:approve`. */
export interface ApproveRolloutResponse {
  readonly [key: string]: unknown;
}

/** Request body of `POST /v1/{name}:cancel`. */
export interface CancelOperationRequest {
  readonly [key: string]: unknown;
}

/** Request body of `POST /v1/{name}:rollbackTarget`. */
export interface RollbackTargetRequest {
  readonly releaseId?: string;
  readonly rolloutId?: string;
  readonly rolloutToRollBack?: string;
  readonly targetId?: string;
  readonly validateOnly?: boolean;
  readonly rollbackConfig?: Record<string, unknown>;
}

/** Response of `POST /v1/{name}:rollbackTarget`. */
export interface RollbackTargetResponse {
  readonly rollbackConfig?: Record<string, unknown>;
}

/** Request body of `POST /v1/{name}:terminate`. */
export interface TerminateJobRunRequest {
  readonly [key: string]: unknown;
}

/** Response of `POST /v1/{name}:terminate`. */
export interface TerminateJobRunResponse {
  readonly [key: string]: unknown;
}

/** Request body of `POST /v1/{rollout}:ignoreJob`. */
export interface IgnoreJobRequest {
  readonly jobId?: string;
  readonly phaseId?: string;
}

/** Response of `POST /v1/{rollout}:ignoreJob`. */
export interface IgnoreJobResponse {
  readonly [key: string]: unknown;
}

/** Request body of `POST /v1/{rollout}:retryJob`. */
export interface RetryJobRequest {
  readonly jobId?: string;
  readonly phaseId?: string;
}

/** Response of `POST /v1/{rollout}:retryJob`. */
export interface RetryJobResponse {
  readonly [key: string]: unknown;
}

/** Query parameters of `DELETE /v1/{name}`. */
export interface DeleteTargetQuery extends GlobalQuery {
  allowMissing?: boolean;
  etag?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `PATCH /v1/{name}`. */
export interface PatchTargetQuery extends GlobalQuery {
  allowMissing?: boolean;
  requestId?: string;
  updateMask?: string;
  validateOnly?: boolean;
}

/** Query parameters of `POST /v1/{parent}/automations`. */
export interface CreateAutomationQuery extends GlobalQuery {
  automationId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `POST /v1/{parent}/customTargetTypes`. */
export interface CreateCustomTargetTypeQuery extends GlobalQuery {
  customTargetTypeId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `POST /v1/{parent}/deliveryPipelines`. */
export interface CreateDeliveryPipelineQuery extends GlobalQuery {
  deliveryPipelineId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `POST /v1/{parent}/releases`. */
export interface CreateReleaseQuery extends GlobalQuery {
  releaseId?: string;
  requestId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `POST /v1/{parent}/rollouts`. */
export interface CreateRolloutQuery extends GlobalQuery {
  requestId?: string;
  rolloutId?: string;
  startingPhaseId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `POST /v1/{parent}/targets`. */
export interface CreateTargetQuery extends GlobalQuery {
  requestId?: string;
  targetId?: string;
  validateOnly?: boolean;
}

/** Query parameters of `GET /v1/{resource}:getIamPolicy`. */
export interface GetIamPolicyQuery extends GlobalQuery {
  "options.requestedPolicyVersion"?: number;
}

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted depth of a JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum accepted serialized size (in characters) of a JSON request body. */
export const MAX_BODY_CHARS = 1_000_000;

/** Keys that would mutate an object prototype when merged. */
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Hostnames that a caller-supplied base URL may never point at. */
const BLOCKED_HOSTNAMES = new Set<string>(["", "localhost", "0.0.0.0", "[::1]", "::1", "169.254.169.254"]);

const PRIVATE_HOST = /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|\[::1\]|::1$|\[fd|\[fe80)/i;
const PRIVATE_172 = /^172\.(1[6-9]|2\d|3[01])\./;
const BAD_HOST_CHARS = /[\s/@\\#?%<>"'`;|]/;

/** Validate a base URL: absolute http(s), no credentials, no private host. */
function assertSafeBaseUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  checkHost(parsed.hostname);
  return parsed.origin;
}

/** Reject loopback, link-local, private-network and malformed hosts (SSRF). */
function checkHost(hostname: string): void {
  const host = hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(host) || PRIVATE_HOST.test(host) || PRIVATE_172.test(host)) {
    throw new Error("Blocked host: only public origins are allowed");
  }
  if (BAD_HOST_CHARS.test(host) || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error("Blocked host: invalid hostname");
  }
}

/** Reject CR/LF and other control characters before a value reaches a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Reject a header name that is not a plain HTTP token. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/^(?:host|content-length|transfer-encoding)$/i.test(name)) {
    throw new Error(`Forbidden header name: ${name}`);
  }
  return name;
}

/**
 * Encode one path parameter value: slashes stay structural (Google resource
 * names are hierarchical) while every other character is percent-encoded.
 * Dot segments and their encoded forms are rejected so a value can never
 * escape its template prefix.
 */
export function encodePathValue(value: string): string {
  if (/[\0\r\n]/.test(value)) {
    throw new Error("Control character in path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      const decoded = (() => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      })();
      if (segment === "." || segment === ".." || decoded === "." || decoded === "..") {
        throw new Error("Path traversal segment rejected");
      }
      if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..")) {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Reject prototype-polluting keys and over-deep bodies before serialization.
 * Returns the same value when it is safe.
 */
export function assertSafeBody(value: unknown, depth = 0): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeBody(item, depth + 1);
    }
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key rejected: ${key}`);
    }
    assertSafeBody(nested, depth + 1);
  }
}

/** Serialize a request body after validating its keys, depth and size. */
export function serializeBody(value: unknown): string {
  assertSafeBody(value);
  const text = JSON.stringify(value) ?? "";
  if (text.length > MAX_BODY_CHARS) {
    throw new Error("Request body too large");
  }
  return text;
}

/** Remove secrets from a message before it is surfaced or logged. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message.replace(/(Bearer\s+)[^\s,;]+/gi, "$1[redacted]");
  out = out.replace(/(access_token=)[^&\s]+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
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

/** Maximum number of retries honoured regardless of caller input. */
const MAX_RETRIES_CAP = 10;

/** Maximum accepted request URL length in characters. */
const MAX_URL_CHARS = 8192;

/**
 * Typed client for the Cloud Deploy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const targets = await client.listTargets("projects/p/locations/l");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = Math.min(Math.max(options.timeoutMs ?? 30_000, 1), 600_000);
    this.maxRetries = Math.min(Math.max(options.maxRetries ?? 2, 0), MAX_RETRIES_CAP);
    this.baseDelayMs = Math.max(options.baseDelayMs ?? 50, 0);
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const origin = assertSafeBaseUrl(this.baseUrl);
    if (!pathTemplate.startsWith("/")) {
      throw new Error("Endpoint path must be absolute");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    let relative = pathTemplate;
    for (const [key, value] of Object.entries(pathParams)) {
      relative = relative.split(`{${key}}`).join(encodePathValue(value));
    }
    if (relative.includes("{")) {
      throw new Error(`Unresolved path parameter in ${pathTemplate}`);
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch");
    }
    for (const [key, value] of Object.entries(query)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    if (url.toString().length > MAX_URL_CHARS) {
      throw new Error("Request URL too long");
    }
    return url;
  }

  /** Resolve the bearer token once, sharing a single in-flight refresh. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    if (this.tokenProvider === undefined) {
      return undefined;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = this.tokenProvider().then(
        (token) => {
          this.cachedToken = token;
          this.tokenPromise = null;
          return token;
        },
        (error: unknown) => {
          this.tokenPromise = null;
          throw error;
        }
      );
    }
    return this.tokenPromise;
  }

  /** Execute any operation described by a method, a path template and inputs. */
  async request<T>(method: string, pathTemplate: string, input: OperationInput = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, input.path, input.query);
    const bodyText = input.body === undefined ? undefined : serializeBody(input.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401) {
          this.cachedToken = undefined;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
        input.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Typed surface of every route-backed SDK method. The declarations are erased
 * at build time; the implementations are installed on the prototype from
 * {@link ROUTES} above so each operation is described exactly once.
 */
export interface OrchidClient {
  deleteTarget(name: string, query?: DeleteTargetQuery, options?: RequestOptions): Promise<Operation>;
  getTarget(name: string, options?: RequestOptions): Promise<Target>;
  patchTarget(name: string, body: Target, query?: PatchTargetQuery, options?: RequestOptions): Promise<Operation>;
  listLocations(name: string, query?: PageQuery, options?: RequestOptions): Promise<ListLocationsResponse>;
  listOperations(name: string, query?: PageQuery, options?: RequestOptions): Promise<ListOperationsResponse>;
  abandonRelease(
    name: string,
    body: AbandonReleaseRequest,
    options?: RequestOptions
  ): Promise<AbandonReleaseResponse>;
  advanceRollout(
    name: string,
    body: AdvanceRolloutRequest,
    options?: RequestOptions
  ): Promise<AdvanceRolloutResponse>;
  approveRollout(
    name: string,
    body: ApproveRolloutRequest,
    options?: RequestOptions
  ): Promise<ApproveRolloutResponse>;
  cancelOperation(name: string, body: CancelOperationRequest, options?: RequestOptions): Promise<Empty>;
  rollbackTarget(
    name: string,
    body: RollbackTargetRequest,
    options?: RequestOptions
  ): Promise<RollbackTargetResponse>;
  terminateJobRun(
    name: string,
    body: TerminateJobRunRequest,
    options?: RequestOptions
  ): Promise<TerminateJobRunResponse>;
  listAutomationRuns(
    parent: string,
    query?: PageQuery,
    options?: RequestOptions
  ): Promise<ListAutomationRunsResponse>;
  listAutomations(parent: string, query?: PageQuery, options?: RequestOptions): Promise<ListAutomationsResponse>;
  createAutomation(
    parent: string,
    body: Automation,
    query?: CreateAutomationQuery,
    options?: RequestOptions
  ): Promise<Operation>;
  listCustomTargetTypes(
    parent: string,
    query?: PageQuery,
    options?: RequestOptions
  ): Promise<ListCustomTargetTypesResponse>;
  createCustomTargetType(
    parent: string,
    body: CustomTargetType,
    query?: CreateCustomTargetTypeQuery,
    options?: RequestOptions
  ): Promise<Operation>;
  listDeliveryPipelines(
    parent: string,
    query?: PageQuery,
    options?: RequestOptions
  ): Promise<ListDeliveryPipelinesResponse>;
  createDeliveryPipeline(
    parent: string,
    body: DeliveryPipeline,
    query?: CreateDeliveryPipelineQuery,
    options?: RequestOptions
  ): Promise<Operation>;
  listJobRuns(parent: string, query?: PageQuery, options?: RequestOptions): Promise<ListJobRunsResponse>;
  listReleases(parent: string, query?: PageQuery, options?: RequestOptions): Promise<ListReleasesResponse>;
  createRelease(
    parent: string,
    body: Release,
    query?: CreateReleaseQuery,
    options?: RequestOptions
  ): Promise<Operation>;
  listRollouts(parent: string, query?: PageQuery, options?: RequestOptions): Promise<ListRolloutsResponse>;
  createRollout(
    parent: string,
    body: Rollout,
    query?: CreateRolloutQuery,
    options?: RequestOptions
  ): Promise<Operation>;
  listTargets(parent: string, query?: PageQuery, options?: RequestOptions): Promise<ListTargetsResponse>;
  createTarget(
    parent: string,
    body: Target,
    query?: CreateTargetQuery,
    options?: RequestOptions
  ): Promise<Operation>;
  getIamPolicy(resource: string, query?: GetIamPolicyQuery, options?: RequestOptions): Promise<Policy>;
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options?: RequestOptions): Promise<Policy>;
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse>;
  ignoreJob(rollout: string, body: IgnoreJobRequest, options?: RequestOptions): Promise<IgnoreJobResponse>;
  retryJob(rollout: string, body: RetryJobRequest, options?: RequestOptions): Promise<RetryJobResponse>;
}

type RouteMethod = (id: string, ...rest: unknown[]) => Promise<unknown>;

const prototype = OrchidClient.prototype as unknown as Record<string, RouteMethod>;

for (const [name, method, path, param, , hasBody] of ROUTES) {
  prototype[name] = function routeMethod(this: OrchidClient, id: string, ...rest: unknown[]): Promise<unknown> {
    const input: { path: PathParams; query?: QueryParams; body?: unknown; signal?: AbortSignal } = {
      path: { [param]: id },
    };
    const offset = hasBody ? 1 : 0;
    if (hasBody) {
      input.body = rest[0];
    }
    const query = rest[offset];
    if (query !== undefined) {
      input.query = query as QueryParams;
    }
    const options = rest[offset + 1];
    if (options !== undefined) {
      Object.assign(input, options);
    }
    return this.request(method, path, input);
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/**
 * OAuth refresh options merged into {@link ClientOptions}: a caller-supplied
 * async token source whose concurrent callers share a single in-flight
 * refresh, so a burst of requests can never race the token endpoint.
 */
export interface ClientOptions {
  /** Async bearer-token source; concurrent calls share one refresh. */
  readonly tokenProvider?: () => Promise<string>;
}
