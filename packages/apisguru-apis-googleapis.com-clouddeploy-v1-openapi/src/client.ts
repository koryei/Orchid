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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "clouddeploy.projects.locations.targets.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "clouddeploy.projects.locations.targets.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "clouddeploy.projects.locations.targets.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "clouddeploy.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "clouddeploy.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:abandon", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.abandon" },
  { method: "POST", path: "/v1/{name}:advance", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.advance" },
  { method: "POST", path: "/v1/{name}:approve", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.approve" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "clouddeploy.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:rollbackTarget", operationId: "clouddeploy.projects.locations.deliveryPipelines.rollbackTarget" },
  { method: "POST", path: "/v1/{name}:terminate", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.terminate" },
  { method: "GET", path: "/v1/{parent}/automationRuns", operationId: "clouddeploy.projects.locations.deliveryPipelines.automationRuns.list" },
  { method: "GET", path: "/v1/{parent}/automations", operationId: "clouddeploy.projects.locations.deliveryPipelines.automations.list" },
  { method: "POST", path: "/v1/{parent}/automations", operationId: "clouddeploy.projects.locations.deliveryPipelines.automations.create" },
  { method: "GET", path: "/v1/{parent}/customTargetTypes", operationId: "clouddeploy.projects.locations.customTargetTypes.list" },
  { method: "POST", path: "/v1/{parent}/customTargetTypes", operationId: "clouddeploy.projects.locations.customTargetTypes.create" },
  { method: "GET", path: "/v1/{parent}/deliveryPipelines", operationId: "clouddeploy.projects.locations.deliveryPipelines.list" },
  { method: "POST", path: "/v1/{parent}/deliveryPipelines", operationId: "clouddeploy.projects.locations.deliveryPipelines.create" },
  { method: "GET", path: "/v1/{parent}/jobRuns", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.jobRuns.list" },
  { method: "GET", path: "/v1/{parent}/releases", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.list" },
  { method: "POST", path: "/v1/{parent}/releases", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.create" },
  { method: "GET", path: "/v1/{parent}/rollouts", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.list" },
  { method: "POST", path: "/v1/{parent}/rollouts", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.create" },
  { method: "GET", path: "/v1/{parent}/targets", operationId: "clouddeploy.projects.locations.targets.list" },
  { method: "POST", path: "/v1/{parent}/targets", operationId: "clouddeploy.projects.locations.targets.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "clouddeploy.projects.locations.targets.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "clouddeploy.projects.locations.targets.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "clouddeploy.projects.locations.targets.testIamPermissions" },
  { method: "POST", path: "/v1/{rollout}:ignoreJob", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.ignoreJob" },
  { method: "POST", path: "/v1/{rollout}:retryJob", operationId: "clouddeploy.projects.locations.deliveryPipelines.releases.rollouts.retryJob" },
];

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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode one path parameter value: slashes stay structural (Google resource
 * names are hierarchical) while every other character is percent-encoded.
 * Dot segments are rejected so a value can never escape its template prefix.
 */
function encodePathValue(value: string): string {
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
 * Typed client for the Cloud Deploy API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const targets = await client.listTargets("projects/p/locations/l");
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

  /** Build a same-origin URL for a known endpoint template. */
  buildUrl(pathTemplate: string, pathParams: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    let relative = pathTemplate;
    for (const [key, value] of Object.entries(pathParams)) {
      relative = relative.split(`{${key}}`).join(encodePathValue(value));
    }
    if (relative.includes("{")) {
      throw new Error(`Unresolved path parameter in ${pathTemplate}`);
    }
    if (!relative.startsWith("/")) {
      relative = `/${relative}`;
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url;
  }

  /** Execute any operation described by a method, a path template and inputs. */
  async request<T>(method: string, pathTemplate: string, input: OperationInput = {}): Promise<T> {
    const url = this.buildUrl(pathTemplate, input.path, input.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      input.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (input.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(input.body);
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

  /** `DELETE /v1/{name}` — deletes a single Target. */
  deleteTarget(name: string, query: DeleteTargetQuery = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { path: { name }, query, ...options });
  }

  /** `GET /v1/{name}` — gets details of a single Target. */
  getTarget(name: string, options: RequestOptions = {}): Promise<Target> {
    return this.request<Target>("GET", "/v1/{name}", { path: { name }, ...options });
  }

  /** `PATCH /v1/{name}` — updates the parameters of a single Target. */
  patchTarget(
    name: string,
    body: Target,
    query: PatchTargetQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { path: { name }, query, body, ...options });
  }

  /** `GET /v1/{name}/locations` — lists information about the supported locations. */
  listLocations(name: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", { path: { name }, query, ...options });
  }

  /** `GET /v1/{name}/operations` — lists operations matching a filter. */
  listOperations(name: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", { path: { name }, query, ...options });
  }

  /** `POST /v1/{name}:abandon` — abandons a Release in the Delivery Pipeline. */
  abandonRelease(
    name: string,
    body: AbandonReleaseRequest,
    options: RequestOptions = {}
  ): Promise<AbandonReleaseResponse> {
    return this.request<AbandonReleaseResponse>("POST", "/v1/{name}:abandon", { path: { name }, body, ...options });
  }

  /** `POST /v1/{name}:advance` — advances a Rollout in a given project and location. */
  advanceRollout(
    name: string,
    body: AdvanceRolloutRequest,
    options: RequestOptions = {}
  ): Promise<AdvanceRolloutResponse> {
    return this.request<AdvanceRolloutResponse>("POST", "/v1/{name}:advance", { path: { name }, body, ...options });
  }

  /** `POST /v1/{name}:approve` — approves a Rollout. */
  approveRollout(
    name: string,
    body: ApproveRolloutRequest,
    options: RequestOptions = {}
  ): Promise<ApproveRolloutResponse> {
    return this.request<ApproveRolloutResponse>("POST", "/v1/{name}:approve", { path: { name }, body, ...options });
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation on an operation. */
  cancelOperation(name: string, body: CancelOperationRequest, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { path: { name }, body, ...options });
  }

  /** `POST /v1/{name}:rollbackTarget` — creates a Rollout to roll back the specified target. */
  rollbackTarget(
    name: string,
    body: RollbackTargetRequest,
    options: RequestOptions = {}
  ): Promise<RollbackTargetResponse> {
    return this.request<RollbackTargetResponse>("POST", "/v1/{name}:rollbackTarget", {
      path: { name },
      body,
      ...options,
    });
  }

  /** `POST /v1/{name}:terminate` — terminates a Job Run. */
  terminateJobRun(
    name: string,
    body: TerminateJobRunRequest,
    options: RequestOptions = {}
  ): Promise<TerminateJobRunResponse> {
    return this.request<TerminateJobRunResponse>("POST", "/v1/{name}:terminate", { path: { name }, body, ...options });
  }

  /** `GET /v1/{parent}/automationRuns` — lists AutomationRuns. */
  listAutomationRuns(
    parent: string,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<ListAutomationRunsResponse> {
    return this.request<ListAutomationRunsResponse>("GET", "/v1/{parent}/automationRuns", {
      path: { parent },
      query,
      ...options,
    });
  }

  /** `GET /v1/{parent}/automations` — lists Automations. */
  listAutomations(
    parent: string,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<ListAutomationsResponse> {
    return this.request<ListAutomationsResponse>("GET", "/v1/{parent}/automations", {
      path: { parent },
      query,
      ...options,
    });
  }

  /** `POST /v1/{parent}/automations` — creates a new Automation. */
  createAutomation(
    parent: string,
    body: Automation,
    query: CreateAutomationQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/automations", { path: { parent }, query, body, ...options });
  }

  /** `GET /v1/{parent}/customTargetTypes` — lists CustomTargetTypes. */
  listCustomTargetTypes(
    parent: string,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<ListCustomTargetTypesResponse> {
    return this.request<ListCustomTargetTypesResponse>("GET", "/v1/{parent}/customTargetTypes", {
      path: { parent },
      query,
      ...options,
    });
  }

  /** `POST /v1/{parent}/customTargetTypes` — creates a new CustomTargetType. */
  createCustomTargetType(
    parent: string,
    body: CustomTargetType,
    query: CreateCustomTargetTypeQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/customTargetTypes", {
      path: { parent },
      query,
      body,
      ...options,
    });
  }

  /** `GET /v1/{parent}/deliveryPipelines` — lists DeliveryPipelines. */
  listDeliveryPipelines(
    parent: string,
    query: PageQuery = {},
    options: RequestOptions = {}
  ): Promise<ListDeliveryPipelinesResponse> {
    return this.request<ListDeliveryPipelinesResponse>("GET", "/v1/{parent}/deliveryPipelines", {
      path: { parent },
      query,
      ...options,
    });
  }

  /** `POST /v1/{parent}/deliveryPipelines` — creates a new DeliveryPipeline. */
  createDeliveryPipeline(
    parent: string,
    body: DeliveryPipeline,
    query: CreateDeliveryPipelineQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/deliveryPipelines", {
      path: { parent },
      query,
      body,
      ...options,
    });
  }

  /** `GET /v1/{parent}/jobRuns` — lists JobRuns. */
  listJobRuns(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListJobRunsResponse> {
    return this.request<ListJobRunsResponse>("GET", "/v1/{parent}/jobRuns", { path: { parent }, query, ...options });
  }

  /** `GET /v1/{parent}/releases` — lists Releases. */
  listReleases(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListReleasesResponse> {
    return this.request<ListReleasesResponse>("GET", "/v1/{parent}/releases", { path: { parent }, query, ...options });
  }

  /** `POST /v1/{parent}/releases` — creates a new Release. */
  createRelease(
    parent: string,
    body: Release,
    query: CreateReleaseQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/releases", { path: { parent }, query, body, ...options });
  }

  /** `GET /v1/{parent}/rollouts` — lists Rollouts. */
  listRollouts(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListRolloutsResponse> {
    return this.request<ListRolloutsResponse>("GET", "/v1/{parent}/rollouts", { path: { parent }, query, ...options });
  }

  /** `POST /v1/{parent}/rollouts` — creates a new Rollout. */
  createRollout(
    parent: string,
    body: Rollout,
    query: CreateRolloutQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/rollouts", { path: { parent }, query, body, ...options });
  }

  /** `GET /v1/{parent}/targets` — lists Targets. */
  listTargets(parent: string, query: PageQuery = {}, options: RequestOptions = {}): Promise<ListTargetsResponse> {
    return this.request<ListTargetsResponse>("GET", "/v1/{parent}/targets", { path: { parent }, query, ...options });
  }

  /** `POST /v1/{parent}/targets` — creates a new Target. */
  createTarget(
    parent: string,
    body: Target,
    query: CreateTargetQuery = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/targets", { path: { parent }, query, body, ...options });
  }

  /** `GET /v1/{resource}:getIamPolicy` — gets the access control policy for a resource. */
  getIamPolicy(resource: string, query: GetIamPolicyQuery = {}, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1/{resource}:getIamPolicy", { path: { resource }, query, ...options });
  }

  /** `POST /v1/{resource}:setIamPolicy` — sets the access control policy on a resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: RequestOptions = {}): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", { path: { resource }, body, ...options });
  }

  /** `POST /v1/{resource}:testIamPermissions` — returns permissions a caller has on a resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      path: { resource },
      body,
      ...options,
    });
  }

  /** `POST /v1/{rollout}:ignoreJob` — ignores the specified Job in a Rollout. */
  ignoreJob(rollout: string, body: IgnoreJobRequest, options: RequestOptions = {}): Promise<IgnoreJobResponse> {
    return this.request<IgnoreJobResponse>("POST", "/v1/{rollout}:ignoreJob", {
      path: { rollout },
      body,
      ...options,
    });
  }

  /** `POST /v1/{rollout}:retryJob` — retries the specified Job in a Rollout. */
  retryJob(rollout: string, body: RetryJobRequest, options: RequestOptions = {}): Promise<RetryJobResponse> {
    return this.request<RetryJobResponse>("POST", "/v1/{rollout}:retryJob", {
      path: { rollout },
      body,
      ...options,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
