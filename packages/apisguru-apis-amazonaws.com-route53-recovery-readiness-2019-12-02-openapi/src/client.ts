/**
 * Zero-dependency TypeScript SDK for AWS Route 53 Recovery Readiness
 * (`apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/cells", operationId: "CreateCell" },
  { method: "GET", path: "/cells", operationId: "ListCells" },
  { method: "POST", path: "/crossaccountauthorizations", operationId: "CreateCrossAccountAuthorization" },
  { method: "GET", path: "/crossaccountauthorizations", operationId: "ListCrossAccountAuthorizations" },
  { method: "POST", path: "/readinesschecks", operationId: "CreateReadinessCheck" },
  { method: "GET", path: "/readinesschecks", operationId: "ListReadinessChecks" },
  { method: "POST", path: "/recoverygroups", operationId: "CreateRecoveryGroup" },
  { method: "GET", path: "/recoverygroups", operationId: "ListRecoveryGroups" },
  { method: "POST", path: "/resourcesets", operationId: "CreateResourceSet" },
  { method: "GET", path: "/resourcesets", operationId: "ListResourceSets" },
  { method: "DELETE", path: "/cells/{cellName}", operationId: "DeleteCell" },
  { method: "GET", path: "/cells/{cellName}", operationId: "GetCell" },
  { method: "PUT", path: "/cells/{cellName}", operationId: "UpdateCell" },
  {
    method: "DELETE",
    path: "/crossaccountauthorizations/{crossAccountAuthorization}",
    operationId: "DeleteCrossAccountAuthorization",
  },
  { method: "DELETE", path: "/readinesschecks/{readinessCheckName}", operationId: "DeleteReadinessCheck" },
  { method: "GET", path: "/readinesschecks/{readinessCheckName}", operationId: "GetReadinessCheck" },
  { method: "PUT", path: "/readinesschecks/{readinessCheckName}", operationId: "UpdateReadinessCheck" },
  { method: "DELETE", path: "/recoverygroups/{recoveryGroupName}", operationId: "DeleteRecoveryGroup" },
  { method: "GET", path: "/recoverygroups/{recoveryGroupName}", operationId: "GetRecoveryGroup" },
  { method: "PUT", path: "/recoverygroups/{recoveryGroupName}", operationId: "UpdateRecoveryGroup" },
  { method: "DELETE", path: "/resourcesets/{resourceSetName}", operationId: "DeleteResourceSet" },
  { method: "GET", path: "/resourcesets/{resourceSetName}", operationId: "GetResourceSet" },
  { method: "PUT", path: "/resourcesets/{resourceSetName}", operationId: "UpdateResourceSet" },
  {
    method: "GET",
    path: "/recoverygroups/{recoveryGroupName}/architectureRecommendations",
    operationId: "GetArchitectureRecommendations",
  },
  { method: "GET", path: "/cellreadiness/{cellName}", operationId: "GetCellReadinessSummary" },
  {
    method: "GET",
    path: "/readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status",
    operationId: "GetReadinessCheckResourceStatus",
  },
  {
    method: "GET",
    path: "/readinesschecks/{readinessCheckName}/status",
    operationId: "GetReadinessCheckStatus",
  },
  {
    method: "GET",
    path: "/recoverygroupreadiness/{recoveryGroupName}",
    operationId: "GetRecoveryGroupReadinessSummary",
  },
  { method: "GET", path: "/rules", operationId: "ListRules" },
  { method: "GET", path: "/tags/{resource-arn}", operationId: "ListTagsForResources" },
  { method: "POST", path: "/tags/{resource-arn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{resource-arn}#tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Collection of tags associated with a resource. */
export type Tags = Readonly<Record<string, string>>;

/** The readiness status of a resource, check, or rule. */
export type Readiness = "READY" | "NOT_READY" | "UNKNOWN" | "NOT_AUTHORIZED";

/** The Network Load Balancer resource that a DNS target resource points to. */
export interface NLBResource {
  readonly Arn?: string;
}

/** The Route 53 resource that a DNS target resource record points to. */
export interface R53ResourceRecord {
  readonly DomainName?: string;
  readonly RecordSetId?: string;
}

/** The target resource that the Route 53 record points to. */
export interface TargetResource {
  readonly NLBResource?: NLBResource;
  readonly R53Resource?: R53ResourceRecord;
}

/** A component for DNS/routing control readiness checks and architecture checks. */
export interface DNSTargetResource {
  readonly DomainName?: string;
  readonly HostedZoneArn?: string;
  readonly RecordSetId?: string;
  readonly RecordType?: string;
  readonly TargetResource?: TargetResource;
}

/** The resource element of a resource set. */
export interface Resource {
  readonly ComponentId?: string;
  readonly DnsTargetResource?: DNSTargetResource;
  readonly ReadinessScopes?: readonly string[];
  readonly ResourceArn?: string;
}

/** Information about a cell. */
export interface Cell {
  readonly CellArn?: string;
  readonly CellName?: string;
  readonly Cells?: readonly string[];
  readonly ParentReadinessScopes?: readonly string[];
  readonly Tags?: Tags;
}

/** A readiness check. */
export interface ReadinessCheck {
  readonly ReadinessCheckArn?: string;
  readonly ReadinessCheckName?: string;
  readonly ResourceSet?: string;
  readonly Tags?: Tags;
}

/** A representation of the application, typically containing multiple cells. */
export interface RecoveryGroup {
  readonly Cells?: readonly string[];
  readonly RecoveryGroupArn?: string;
  readonly RecoveryGroupName?: string;
  readonly Tags?: Tags;
}

/** A collection of resources of the same type. */
export interface ResourceSet {
  readonly ResourceSetArn?: string;
  readonly ResourceSetName?: string;
  readonly ResourceSetType?: string;
  readonly Resources?: readonly Resource[];
  readonly Tags?: Tags;
}

/** Information relating to readiness check status. */
export interface Message {
  readonly MessageText?: string;
}

/** Summary of a readiness check status inside a recovery group or cell. */
export interface ReadinessCheckSummary {
  readonly Readiness?: Readiness;
  readonly ReadinessCheckName?: string;
}

/** The result of a successful Resource request, with status for an individual resource. */
export interface ResourceResult {
  readonly ComponentId?: string;
  readonly LastCheckedTimestamp?: string;
  readonly Readiness?: Readiness;
  readonly ResourceArn?: string;
}

/** The result of a successful Rule request, with status for an individual rule. */
export interface RuleResult {
  readonly LastCheckedTimestamp?: string;
  readonly Messages?: readonly Message[];
  readonly Readiness?: Readiness;
  readonly RuleId?: string;
}

/** Readiness rule information, including the resource type, rule ID, and rule description. */
export interface ListRulesOutput {
  readonly ResourceType?: string;
  readonly RuleDescription?: string;
  readonly RuleId?: string;
}

/** Recommendations that are provided to make an application more recovery resilient. */
export interface Recommendation {
  readonly RecommendationText?: string;
}

/** Response of `ListCells`. */
export interface ListCellsResponse {
  readonly Cells?: readonly Cell[];
  readonly NextToken?: string;
}

/** Response of `ListCrossAccountAuthorizations`. */
export interface ListCrossAccountAuthorizationsResponse {
  readonly CrossAccountAuthorizations?: readonly string[];
  readonly NextToken?: string;
}

/** Response of `ListReadinessChecks`. */
export interface ListReadinessChecksResponse {
  readonly NextToken?: string;
  readonly ReadinessChecks?: readonly ReadinessCheck[];
}

/** Response of `ListRecoveryGroups`. */
export interface ListRecoveryGroupsResponse {
  readonly NextToken?: string;
  readonly RecoveryGroups?: readonly RecoveryGroup[];
}

/** Response of `ListResourceSets`. */
export interface ListResourceSetsResponse {
  readonly NextToken?: string;
  readonly ResourceSets?: readonly ResourceSet[];
}

/** Response of `ListRules`. */
export interface ListRulesResponse {
  readonly NextToken?: string;
  readonly Rules?: readonly ListRulesOutput[];
}

/** Response of `ListTagsForResources`. */
export interface ListTagsForResourcesResponse {
  readonly Tags?: Tags;
}

/** Response of `GetArchitectureRecommendations`. */
export interface GetArchitectureRecommendationsResponse {
  readonly LastAuditTimestamp?: string;
  readonly NextToken?: string;
  readonly Recommendations?: readonly Recommendation[];
}

/** Response of `GetCellReadinessSummary`. */
export interface GetCellReadinessSummaryResponse {
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly ReadinessChecks?: readonly ReadinessCheckSummary[];
}

/** Response of `GetRecoveryGroupReadinessSummary`. */
export interface GetRecoveryGroupReadinessSummaryResponse {
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly ReadinessChecks?: readonly ReadinessCheckSummary[];
}

/** Response of `GetReadinessCheckResourceStatus`. */
export interface GetReadinessCheckResourceStatusResponse {
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly Rules?: readonly RuleResult[];
}

/** Response of `GetReadinessCheckStatus`. */
export interface GetReadinessCheckStatusResponse {
  readonly Messages?: readonly Message[];
  readonly NextToken?: string;
  readonly Readiness?: Readiness;
  readonly Resources?: readonly ResourceResult[];
}

/** Response of `DeleteCrossAccountAuthorization`. */
export interface DeleteCrossAccountAuthorizationResponse {
  readonly [key: string]: unknown;
}

/** Constructor options for {@link RecoveryReadinessClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Recovery Readiness endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Shared per-call fields for every operation. */
export interface CallOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Pagination fields shared by the list and status operations. */
export interface PagedParams extends CallOptions {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly MaxResults?: string;
  readonly NextToken?: string;
}

/** Parameters of `CreateCell`. */
export interface CreateCellParams extends CallOptions {
  readonly cellName: string;
  readonly cells?: readonly string[];
  readonly tags?: Tags;
}

/** Parameters of `CreateCrossAccountAuthorization`. */
export interface CreateCrossAccountAuthorizationParams extends CallOptions {
  readonly crossAccountAuthorization: string;
}

/** Parameters of `CreateReadinessCheck`. */
export interface CreateReadinessCheckParams extends CallOptions {
  readonly readinessCheckName: string;
  readonly resourceSetName: string;
  readonly tags?: Tags;
}

/** Parameters of `CreateRecoveryGroup`. */
export interface CreateRecoveryGroupParams extends CallOptions {
  readonly recoveryGroupName: string;
  readonly cells?: readonly string[];
  readonly tags?: Tags;
}

/** Parameters of `CreateResourceSet`. */
export interface CreateResourceSetParams extends CallOptions {
  readonly resourceSetName: string;
  readonly resourceSetType: string;
  readonly resources: readonly Resource[];
  readonly tags?: Tags;
}

/** Parameters of `DeleteCell`, `GetCell` and `GetCellReadinessSummary`. */
export interface CellNameParams extends CallOptions {
  readonly cellName: string;
}

/** Parameters of `UpdateCell`. */
export interface UpdateCellParams extends CallOptions {
  readonly cellName: string;
  readonly cells: readonly string[];
}

/** Parameters of `DeleteCrossAccountAuthorization`. */
export interface DeleteCrossAccountAuthorizationParams extends CallOptions {
  readonly crossAccountAuthorization: string;
}

/** Parameters of `DeleteReadinessCheck`, `GetReadinessCheck` and `GetReadinessCheckStatus`. */
export interface ReadinessCheckNameParams extends PagedParams {
  readonly readinessCheckName: string;
}

/** Parameters of `UpdateReadinessCheck`. */
export interface UpdateReadinessCheckParams extends CallOptions {
  readonly readinessCheckName: string;
  readonly resourceSetName: string;
}

/** Parameters of `DeleteRecoveryGroup`, `GetRecoveryGroup` and `GetRecoveryGroupReadinessSummary`. */
export interface RecoveryGroupNameParams extends PagedParams {
  readonly recoveryGroupName: string;
}

/** Parameters of `UpdateRecoveryGroup`. */
export interface UpdateRecoveryGroupParams extends CallOptions {
  readonly recoveryGroupName: string;
  readonly cells: readonly string[];
}

/** Parameters of `DeleteResourceSet` and `GetResourceSet`. */
export interface ResourceSetNameParams extends CallOptions {
  readonly resourceSetName: string;
}

/** Parameters of `UpdateResourceSet`. */
export interface UpdateResourceSetParams extends CallOptions {
  readonly resourceSetName: string;
  readonly resourceSetType: string;
  readonly resources: readonly Resource[];
}

/** Parameters of `GetArchitectureRecommendations`. */
export interface GetArchitectureRecommendationsParams extends CallOptions {
  readonly recoveryGroupName: string;
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Parameters of `GetReadinessCheckResourceStatus`. */
export interface GetReadinessCheckResourceStatusParams extends PagedParams {
  readonly readinessCheckName: string;
  readonly resourceIdentifier: string;
}

/** Parameters of `ListRules`. */
export interface ListRulesParams extends PagedParams {
  readonly resourceType?: string;
}

/** Parameters of `ListTagsForResources`. */
export interface ListTagsForResourcesParams extends CallOptions {
  readonly resourceArn: string;
}

/** Parameters of `TagResource`. */
export interface TagResourceParams extends CallOptions {
  readonly resourceArn: string;
  readonly tags: Tags;
}

/** Parameters of `UntagResource`. */
export interface UntagResourceParams extends CallOptions {
  readonly resourceArn: string;
  readonly tagKeys: readonly string[];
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

interface RequestInitExtras {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_RESULTS_LIMIT = 1000;
const NAME_MAX_LENGTH = 64;
const RESOURCE_SET_TYPE_PATTERN = /^AWS::[A-Za-z0-9]+::[A-Za-z0-9]+$/;

function defaultBaseUrl(region: string): string {
  return `https://route53-recovery-readiness.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function assertName(label: string, value: string): void {
  if (value.length === 0) {
    throw new TypeError(`${label} is required`);
  }
  if (value.length > NAME_MAX_LENGTH) {
    throw new RangeError(`${label} must be at most ${NAME_MAX_LENGTH} characters`);
  }
}

function assertRequired(label: string, value: string): void {
  if (value.length === 0) {
    throw new TypeError(`${label} is required`);
  }
}

function assertMaxResults(maxResults: number | undefined): void {
  if (maxResults === undefined) {
    return;
  }
  if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > MAX_RESULTS_LIMIT) {
    throw new RangeError(`maxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

function assertResourceSetType(resourceSetType: string): void {
  if (!RESOURCE_SET_TYPE_PATTERN.test(resourceSetType)) {
    throw new TypeError("resourceSetType must match AWS::<service>::<type>");
  }
}

function tagQuery(tagKeys: readonly string[]): Record<string, QueryValue> {
  if (tagKeys.length === 0) {
    throw new TypeError("tagKeys is required");
  }
  return { tagKeys };
}

/**
 * Typed client for AWS Route 53 Recovery Readiness.
 *
 * @example
 * const client = new RecoveryReadinessClient({ region: "eu-west-1" });
 * const cells = await client.listCells();
 */
export class RecoveryReadinessClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const withoutFragment = pathTemplate.split("#")[0] ?? "";
    const resolved = withoutFragment.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /cells` - creates a cell in an account. */
  async createCell(params: CreateCellParams): Promise<Cell> {
    assertRequired("cellName", params.cellName);
    return this.request<Cell>("POST", "/cells", {
      body: { cellName: params.cellName, cells: params.cells, tags: params.tags },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /cells` - lists the cells for an account. */
  async listCells(params: PagedParams = {}): Promise<ListCellsResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListCellsResponse>("GET", "/cells", {
      query: pageQuery(params),
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /crossaccountauthorizations` - creates a cross-account readiness authorization. */
  async createCrossAccountAuthorization(
    params: CreateCrossAccountAuthorizationParams
  ): Promise<{ readonly CrossAccountAuthorization?: string }> {
    assertRequired("crossAccountAuthorization", params.crossAccountAuthorization);
    return this.request<{ readonly CrossAccountAuthorization?: string }>(
      "POST",
      "/crossaccountauthorizations",
      {
        body: { crossAccountAuthorization: params.crossAccountAuthorization },
        headers: params.headers,
        signal: params.signal,
      }
    );
  }

  /** `GET /crossaccountauthorizations` - lists the cross-account readiness authorizations. */
  async listCrossAccountAuthorizations(
    params: PagedParams = {}
  ): Promise<ListCrossAccountAuthorizationsResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListCrossAccountAuthorizationsResponse>("GET", "/crossaccountauthorizations", {
      query: pageQuery(params),
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /readinesschecks` - creates a readiness check in an account. */
  async createReadinessCheck(params: CreateReadinessCheckParams): Promise<ReadinessCheck> {
    assertRequired("readinessCheckName", params.readinessCheckName);
    assertRequired("resourceSetName", params.resourceSetName);
    return this.request<ReadinessCheck>("POST", "/readinesschecks", {
      body: {
        readinessCheckName: params.readinessCheckName,
        resourceSetName: params.resourceSetName,
        tags: params.tags,
      },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /readinesschecks` - lists the readiness checks for an account. */
  async listReadinessChecks(params: PagedParams = {}): Promise<ListReadinessChecksResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListReadinessChecksResponse>("GET", "/readinesschecks", {
      query: pageQuery(params),
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /recoverygroups` - creates a recovery group in an account. */
  async createRecoveryGroup(params: CreateRecoveryGroupParams): Promise<RecoveryGroup> {
    assertRequired("recoveryGroupName", params.recoveryGroupName);
    return this.request<RecoveryGroup>("POST", "/recoverygroups", {
      body: {
        recoveryGroupName: params.recoveryGroupName,
        cells: params.cells,
        tags: params.tags,
      },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /recoverygroups` - lists the recovery groups in an account. */
  async listRecoveryGroups(params: PagedParams = {}): Promise<ListRecoveryGroupsResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListRecoveryGroupsResponse>("GET", "/recoverygroups", {
      query: pageQuery(params),
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /resourcesets` - creates a resource set. */
  async createResourceSet(params: CreateResourceSetParams): Promise<ResourceSet> {
    assertRequired("resourceSetName", params.resourceSetName);
    assertResourceSetType(params.resourceSetType);
    return this.request<ResourceSet>("POST", "/resourcesets", {
      body: {
        resourceSetName: params.resourceSetName,
        resourceSetType: params.resourceSetType,
        resources: params.resources,
        tags: params.tags,
      },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /resourcesets` - lists the resource sets in an account. */
  async listResourceSets(params: PagedParams = {}): Promise<ListResourceSetsResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListResourceSetsResponse>("GET", "/resourcesets", {
      query: pageQuery(params),
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `DELETE /cells/{cellName}` - deletes a cell. */
  async deleteCell(params: CellNameParams): Promise<void> {
    assertName("cellName", params.cellName);
    await this.request<unknown>("DELETE", "/cells/{cellName}", {
      pathParams: { cellName: params.cellName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /cells/{cellName}` - gets information about a cell. */
  async getCell(params: CellNameParams): Promise<Cell> {
    assertName("cellName", params.cellName);
    return this.request<Cell>("GET", "/cells/{cellName}", {
      pathParams: { cellName: params.cellName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `PUT /cells/{cellName}` - replaces the nested cells of a cell. */
  async updateCell(params: UpdateCellParams): Promise<Cell> {
    assertName("cellName", params.cellName);
    return this.request<Cell>("PUT", "/cells/{cellName}", {
      pathParams: { cellName: params.cellName },
      body: { cells: params.cells },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `DELETE /crossaccountauthorizations/{crossAccountAuthorization}` - deletes an authorization. */
  async deleteCrossAccountAuthorization(
    params: DeleteCrossAccountAuthorizationParams
  ): Promise<DeleteCrossAccountAuthorizationResponse> {
    assertRequired("crossAccountAuthorization", params.crossAccountAuthorization);
    return this.request<DeleteCrossAccountAuthorizationResponse>(
      "DELETE",
      "/crossaccountauthorizations/{crossAccountAuthorization}",
      {
        pathParams: { crossAccountAuthorization: params.crossAccountAuthorization },
        headers: params.headers,
        signal: params.signal,
      }
    );
  }

  /** `DELETE /readinesschecks/{readinessCheckName}` - deletes a readiness check. */
  async deleteReadinessCheck(params: ReadinessCheckNameParams): Promise<void> {
    assertName("readinessCheckName", params.readinessCheckName);
    await this.request<unknown>("DELETE", "/readinesschecks/{readinessCheckName}", {
      pathParams: { readinessCheckName: params.readinessCheckName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /readinesschecks/{readinessCheckName}` - gets details about a readiness check. */
  async getReadinessCheck(params: ReadinessCheckNameParams): Promise<ReadinessCheck> {
    assertName("readinessCheckName", params.readinessCheckName);
    return this.request<ReadinessCheck>("GET", "/readinesschecks/{readinessCheckName}", {
      pathParams: { readinessCheckName: params.readinessCheckName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `PUT /readinesschecks/{readinessCheckName}` - updates a readiness check. */
  async updateReadinessCheck(params: UpdateReadinessCheckParams): Promise<ReadinessCheck> {
    assertName("readinessCheckName", params.readinessCheckName);
    assertRequired("resourceSetName", params.resourceSetName);
    return this.request<ReadinessCheck>("PUT", "/readinesschecks/{readinessCheckName}", {
      pathParams: { readinessCheckName: params.readinessCheckName },
      body: { resourceSetName: params.resourceSetName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `DELETE /recoverygroups/{recoveryGroupName}` - deletes a recovery group. */
  async deleteRecoveryGroup(params: RecoveryGroupNameParams): Promise<void> {
    assertName("recoveryGroupName", params.recoveryGroupName);
    await this.request<unknown>("DELETE", "/recoverygroups/{recoveryGroupName}", {
      pathParams: { recoveryGroupName: params.recoveryGroupName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /recoverygroups/{recoveryGroupName}` - gets details about a recovery group. */
  async getRecoveryGroup(params: RecoveryGroupNameParams): Promise<RecoveryGroup> {
    assertName("recoveryGroupName", params.recoveryGroupName);
    return this.request<RecoveryGroup>("GET", "/recoverygroups/{recoveryGroupName}", {
      pathParams: { recoveryGroupName: params.recoveryGroupName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `PUT /recoverygroups/{recoveryGroupName}` - updates a recovery group. */
  async updateRecoveryGroup(params: UpdateRecoveryGroupParams): Promise<RecoveryGroup> {
    assertName("recoveryGroupName", params.recoveryGroupName);
    return this.request<RecoveryGroup>("PUT", "/recoverygroups/{recoveryGroupName}", {
      pathParams: { recoveryGroupName: params.recoveryGroupName },
      body: { cells: params.cells },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `DELETE /resourcesets/{resourceSetName}` - deletes a resource set. */
  async deleteResourceSet(params: ResourceSetNameParams): Promise<void> {
    assertName("resourceSetName", params.resourceSetName);
    await this.request<unknown>("DELETE", "/resourcesets/{resourceSetName}", {
      pathParams: { resourceSetName: params.resourceSetName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /resourcesets/{resourceSetName}` - displays the details about a resource set. */
  async getResourceSet(params: ResourceSetNameParams): Promise<ResourceSet> {
    assertName("resourceSetName", params.resourceSetName);
    return this.request<ResourceSet>("GET", "/resourcesets/{resourceSetName}", {
      pathParams: { resourceSetName: params.resourceSetName },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `PUT /resourcesets/{resourceSetName}` - updates a resource set. */
  async updateResourceSet(params: UpdateResourceSetParams): Promise<ResourceSet> {
    assertName("resourceSetName", params.resourceSetName);
    assertResourceSetType(params.resourceSetType);
    return this.request<ResourceSet>("PUT", "/resourcesets/{resourceSetName}", {
      pathParams: { resourceSetName: params.resourceSetName },
      body: { resourceSetType: params.resourceSetType, resources: params.resources },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /recoverygroups/{recoveryGroupName}/architectureRecommendations`. */
  async getArchitectureRecommendations(
    params: GetArchitectureRecommendationsParams
  ): Promise<GetArchitectureRecommendationsResponse> {
    assertName("recoveryGroupName", params.recoveryGroupName);
    assertMaxResults(params.maxResults);
    return this.request<GetArchitectureRecommendationsResponse>(
      "GET",
      "/recoverygroups/{recoveryGroupName}/architectureRecommendations",
      {
        pathParams: { recoveryGroupName: params.recoveryGroupName },
        query: { maxResults: params.maxResults, nextToken: params.nextToken },
        headers: params.headers,
        signal: params.signal,
      }
    );
  }

  /** `GET /cellreadiness/{cellName}` - gets the aggregate readiness of a cell. */
  async getCellReadinessSummary(
    params: CellNameParams & PagedParams
  ): Promise<GetCellReadinessSummaryResponse> {
    assertName("cellName", params.cellName);
    assertMaxResults(params.maxResults);
    return this.request<GetCellReadinessSummaryResponse>("GET", "/cellreadiness/{cellName}", {
      pathParams: { cellName: params.cellName },
      query: pageQuery(params),
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status`. */
  async getReadinessCheckResourceStatus(
    params: GetReadinessCheckResourceStatusParams
  ): Promise<GetReadinessCheckResourceStatusResponse> {
    assertName("readinessCheckName", params.readinessCheckName);
    assertRequired("resourceIdentifier", params.resourceIdentifier);
    assertMaxResults(params.maxResults);
    return this.request<GetReadinessCheckResourceStatusResponse>(
      "GET",
      "/readinesschecks/{readinessCheckName}/resource/{resourceIdentifier}/status",
      {
        pathParams: {
          readinessCheckName: params.readinessCheckName,
          resourceIdentifier: params.resourceIdentifier,
        },
        query: pageQuery(params),
        headers: params.headers,
        signal: params.signal,
      }
    );
  }

  /** `GET /readinesschecks/{readinessCheckName}/status` - readiness status of a check. */
  async getReadinessCheckStatus(
    params: ReadinessCheckNameParams
  ): Promise<GetReadinessCheckStatusResponse> {
    assertName("readinessCheckName", params.readinessCheckName);
    assertMaxResults(params.maxResults);
    return this.request<GetReadinessCheckStatusResponse>(
      "GET",
      "/readinesschecks/{readinessCheckName}/status",
      {
        pathParams: { readinessCheckName: params.readinessCheckName },
        query: pageQuery(params),
        headers: params.headers,
        signal: params.signal,
      }
    );
  }

  /** `GET /recoverygroupreadiness/{recoveryGroupName}` - summary of a recovery group. */
  async getRecoveryGroupReadinessSummary(
    params: RecoveryGroupNameParams
  ): Promise<GetRecoveryGroupReadinessSummaryResponse> {
    assertName("recoveryGroupName", params.recoveryGroupName);
    assertMaxResults(params.maxResults);
    return this.request<GetRecoveryGroupReadinessSummaryResponse>(
      "GET",
      "/recoverygroupreadiness/{recoveryGroupName}",
      {
        pathParams: { recoveryGroupName: params.recoveryGroupName },
        query: pageQuery(params),
        headers: params.headers,
        signal: params.signal,
      }
    );
  }

  /** `GET /rules` - lists all readiness rules, or those for a resource type. */
  async listRules(params: ListRulesParams = {}): Promise<ListRulesResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListRulesResponse>("GET", "/rules", {
      query: { ...pageQuery(params), resourceType: params.resourceType },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `GET /tags/{resource-arn}` - lists the tags for a resource. */
  async listTagsForResources(params: ListTagsForResourcesParams): Promise<ListTagsForResourcesResponse> {
    assertRequired("resourceArn", params.resourceArn);
    return this.request<ListTagsForResourcesResponse>("GET", "/tags/{resource-arn}", {
      pathParams: { "resource-arn": params.resourceArn },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `POST /tags/{resource-arn}` - adds a tag to a resource. */
  async tagResource(params: TagResourceParams): Promise<{ readonly [key: string]: unknown }> {
    assertRequired("resourceArn", params.resourceArn);
    return this.request<{ readonly [key: string]: unknown }>("POST", "/tags/{resource-arn}", {
      pathParams: { "resource-arn": params.resourceArn },
      body: { tags: params.tags },
      headers: params.headers,
      signal: params.signal,
    });
  }

  /** `DELETE /tags/{resource-arn}#tagKeys` - removes tags from a resource. */
  async untagResource(params: UntagResourceParams): Promise<void> {
    assertRequired("resourceArn", params.resourceArn);
    await this.request<unknown>("DELETE", "/tags/{resource-arn}#tagKeys", {
      pathParams: { "resource-arn": params.resourceArn },
      query: tagQuery(params.tagKeys),
      headers: params.headers,
      signal: params.signal,
    });
  }

  private async request<T>(method: string, path: string, init: RequestInitExtras = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(init.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

function pageQuery(params: PagedParams): Record<string, QueryValue> {
  return {
    maxResults: params.maxResults,
    nextToken: params.nextToken,
    MaxResults: params.MaxResults,
    NextToken: params.NextToken,
  };
}

/** Convenience factory mirroring `new RecoveryReadinessClient(options)`. */
export function createClient(options: ClientOptions = {}): RecoveryReadinessClient {
  return new RecoveryReadinessClient(options);
}
