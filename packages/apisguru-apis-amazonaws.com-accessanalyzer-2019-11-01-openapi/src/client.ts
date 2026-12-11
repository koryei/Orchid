/**
 * Zero-dependency TypeScript SDK for the AWS IAM Access Analyzer API
 * (2019-11-01).
 *
 * The whole surface is described by one compact route table: each row is
 * `METHOD /path operationId`, optionally with a `#query&query` suffix for
 * parameters the OpenAPI document documents as a fragment. Method names,
 * SDK_ENDPOINTS and request paths are all derived from those rows, so one
 * operation costs one short string instead of a method body. Interfaces are
 * type-only and vanish from the emitted bundle.
 *
 * Transport uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. URL hardening lives in ./url, input hardening in ./guard and
 * single-flight token refresh in ./auth.
 */
import { TokenProvider } from "./auth";
import { assertBodySize, assertPlainJson, assertSafeHeader, dropPollutionKeys } from "./guard";
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link AccessAnalyzerClient}. */
export interface AccessAnalyzerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /** Bearer token source; concurrent requests share one single-flight refresh. */
  authorization?: TokenProvider;
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://access-analyzer.${DEFAULT_REGION}.amazonaws.com`;

/** Service endpoint for `region`. */
function endpoint(region: string): string {
  return `https://access-analyzer.${region}.amazonaws.com`;
}

/** Amazon resource name of an analyzer. */
export type AnalyzerArn = string;
/** Amazon resource name of an arbitrary resource. */
export type ResourceArn = string;
/** Analyzer or archive rule name, matching `[A-Za-z][A-Za-z0-9_.-]*`. */
export type Name = string;
/** Opaque pagination token. */
export type Token = string;
/** Identifier of an access preview. */
export type AccessPreviewId = string;
/** Identifier of a finding. */
export type FindingId = string;
/** Identifier of a policy generation job. */
export type JobId = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;

/** Zone of trust of an analyzer. */
export type AnalyzerType = "ACCOUNT" | "ORGANIZATION";
/** Lifecycle status of an analyzer. */
export type AnalyzerStatus = "ACTIVE" | "CREATING" | "DISABLED" | "FAILED";
/** Status of a finding. */
export type FindingStatus = "ACTIVE" | "ARCHIVED" | "RESOLVED";
/** Status update applied to findings. */
export type FindingStatusUpdate = "ACTIVE" | "ARCHIVED";
/** Sort direction. */
export type OrderBy = "ASC" | "DESC";
/** Status of a policy generation job. */
export type JobStatus = "IN_PROGRESS" | "SUCCEEDED" | "FAILED" | "CANCELED";
/** Status of an access preview. */
export type AccessPreviewStatus = "COMPLETED" | "CREATING" | "FAILED";
/** Kind of resource IAM Access Analyzer analyzes. */
export type ResourceType =
  | "AWS::S3::Bucket"
  | "AWS::IAM::Role"
  | "AWS::SQS::Queue"
  | "AWS::Lambda::Function"
  | "AWS::Lambda::LayerVersion"
  | "AWS::KMS::Key"
  | "AWS::SecretsManager::Secret"
  | "AWS::EFS::FileSystem"
  | "AWS::EC2::Snapshot"
  | "AWS::ECR::Repository"
  | "AWS::RDS::DBSnapshot"
  | "AWS::RDS::DBClusterSnapshot"
  | "AWS::SNS::Topic";
/** Type of policy submitted for validation. */
export type PolicyType = "IDENTITY_POLICY" | "RESOURCE_POLICY" | "SERVICE_CONTROL_POLICY";
/** Locale used to localize validation findings. */
export type Locale = "DE" | "EN" | "ES" | "FR" | "IT" | "JA" | "KO" | "PT_BR" | "ZH_CN" | "ZH_TW";
/** Severity of a policy validation finding. */
export type ValidatePolicyFindingType = "ERROR" | "SECURITY_WARNING" | "SUGGESTION" | "WARNING";

/** Map of tag key to tag value. */
export type TagsMap = Record<string, string>;

/** Comparison operators for one filter key. */
export interface Criterion {
  eq?: string[];
  neq?: string[];
  contains?: string[];
  exists?: boolean;
}

/** Map of filter key to comparison operators. */
export type FilterCriteriaMap = Record<string, Criterion>;

/** Criteria used to sort findings. */
export interface SortCriteria {
  attributeName?: string;
  orderBy?: OrderBy;
}

/** Reason an analyzer or access preview is in its current status. */
export interface StatusReason {
  code: string;
}

/** Summary of one analyzer. */
export interface AnalyzerSummary {
  arn: AnalyzerArn;
  name: Name;
  type: AnalyzerType;
  createdAt: Timestamp;
  lastResourceAnalyzed?: string;
  lastResourceAnalyzedAt?: Timestamp;
  tags?: TagsMap;
  status: AnalyzerStatus;
  statusReason?: StatusReason;
}

/** Summary of one archive rule. */
export interface ArchiveRuleSummary {
  ruleName: Name;
  filter: FilterCriteriaMap;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/** Source of a finding. */
export interface FindingSource {
  type: "POLICY" | "BUCKET_ACL" | "S3_ACCESS_POINT" | "S3_ACCESS_POINT_ACCOUNT";
  detail?: { accessPointArn?: string; accessPointAccount?: string };
}

/** Summary of one finding. */
export interface FindingSummary {
  id: FindingId;
  principal?: Record<string, string>;
  action?: string[];
  resource?: string;
  isPublic?: boolean;
  resourceType: ResourceType;
  condition: Record<string, string>;
  createdAt: Timestamp;
  analyzedAt: Timestamp;
  updatedAt: Timestamp;
  status: FindingStatus;
  resourceOwnerAccount: string;
  error?: string;
  sources?: FindingSource[];
}

/** Full finding record. */
export type Finding = FindingSummary;

/** Summary of one access preview. */
export interface AccessPreviewSummary {
  id: AccessPreviewId;
  analyzerArn: AnalyzerArn;
  createdAt: Timestamp;
  status: AccessPreviewStatus;
  statusReason?: StatusReason;
}

/** Access preview finding. */
export interface AccessPreviewFinding {
  id: string;
  existingFindingId?: FindingId;
  existingFindingStatus?: FindingStatus;
  principal?: Record<string, string>;
  action?: string[];
  condition?: Record<string, string>;
  resource?: string;
  isPublic?: boolean;
  resourceType: ResourceType;
  createdAt: Timestamp;
  changeType: "CHANGED" | "NEW" | "UNCHANGED";
  status: FindingStatus;
  resourceOwnerAccount: string;
  error?: string;
  sources?: FindingSource[];
}

/** Summary of one analyzed resource. */
export interface AnalyzedResourceSummary {
  resourceArn: ResourceArn;
  resourceOwnerAccount: string;
  resourceType: ResourceType;
}

/** Full analyzed resource record. */
export interface AnalyzedResource extends AnalyzedResourceSummary {
  createdAt: Timestamp;
  analyzedAt: Timestamp;
  updatedAt: Timestamp;
  isPublic: boolean;
  actions?: string[];
  sharedVia?: string[];
  status?: FindingStatus;
  error?: string;
}

/** One policy generation job summary. */
export interface PolicyGeneration {
  jobId: JobId;
  principalArn: string;
  status: JobStatus;
  startedOn: Timestamp;
  completedOn?: Timestamp;
}

/** Details of a policy generation job. */
export interface JobDetails {
  jobId: JobId;
  status: JobStatus;
  startedOn: Timestamp;
  completedOn?: Timestamp;
  jobError?: { code: string; message: string };
}

/** Generated policy text. */
export interface GeneratedPolicy {
  policy: string;
}

/** Result of a policy generation job. */
export interface GeneratedPolicyResult {
  properties: JsonObject;
  generatedPolicies?: GeneratedPolicy[];
}

/** One position in a policy document. */
export interface Position {
  line: number;
  column: number;
  offset: number;
}

/** Span of a policy document. */
export interface Span {
  start: Position;
  end: Position;
}

/** Path element inside a JSON policy document. */
export interface PathElement {
  index?: number;
  key?: string;
  substring?: { start: number; length: number };
  value?: string;
}

/** Location of a validation finding inside a policy document. */
export interface Location {
  path: PathElement[];
  span: Span;
}

/** One policy validation finding. */
export interface ValidatePolicyFinding {
  findingDetails: string;
  findingType: ValidatePolicyFindingType;
  issueCode: string;
  learnMoreLink: string;
  locations: Location[];
}

/** Access control configuration for a resource under preview. */
export interface Configuration {
  ebsSnapshot?: { userIds?: string[]; groups?: string[]; kmsKeyId?: string };
  ecrRepository?: { repositoryPolicy?: string };
  iamRole?: { trustPolicy?: string };
  efsFileSystem?: { fileSystemPolicy?: string };
  kmsKey?: { keyPolicies?: Record<string, string>; grants?: JsonObject[] };
  rdsDbClusterSnapshot?: { attributes?: JsonObject; kmsKeyId?: string };
  rdsDbSnapshot?: { attributes?: JsonObject; kmsKeyId?: string };
  secretsManagerSecret?: { kmsKeyId?: string; secretPolicy?: string };
  s3Bucket?: JsonObject;
  snsTopic?: { topicPolicy?: string };
  sqsQueue?: { queuePolicy?: string };
}

/** Access preview resource record. */
export interface AccessPreview {
  id: AccessPreviewId;
  analyzerArn: AnalyzerArn;
  configurations: Record<string, Configuration>;
  createdAt: Timestamp;
  status: AccessPreviewStatus;
  statusReason?: StatusReason;
}

/** Archive rule embedded in an analyzer creation request. */
export interface InlineArchiveRule {
  ruleName: Name;
  filter: FilterCriteriaMap;
}

/** One resolved row of the route table. */
interface Route {
  readonly m: string;
  readonly p: string;
  readonly id: string;
  readonly f: readonly string[];
}

/**
 * The route table: `METHOD /path operationId`.
 *
 * Parameter classification: a key named by the path template is a path
 * parameter, a fragment key or a documented query key travels in the query
 * string, everything else is a JSON body field.
 */
const ROUTE_ROWS: readonly string[] = [
  "PUT /archive-rule ApplyArchiveRule",
  "PUT /policy/generation/{jobId} CancelPolicyGeneration",
  "GET /policy/generation/{jobId} GetGeneratedPolicy",
  "PUT /access-preview CreateAccessPreview",
  "PUT /analyzer CreateAnalyzer",
  "GET /analyzer ListAnalyzers",
  "PUT /analyzer/{analyzerName}/archive-rule CreateArchiveRule",
  "GET /analyzer/{analyzerName}/archive-rule ListArchiveRules",
  "DELETE /analyzer/{analyzerName} DeleteAnalyzer",
  "GET /analyzer/{analyzerName} GetAnalyzer",
  "DELETE /analyzer/{analyzerName}/archive-rule/{ruleName} DeleteArchiveRule",
  "GET /analyzer/{analyzerName}/archive-rule/{ruleName} GetArchiveRule",
  "PUT /analyzer/{analyzerName}/archive-rule/{ruleName} UpdateArchiveRule",
  "GET /access-preview/{accessPreviewId}#analyzerArn GetAccessPreview",
  "GET /analyzed-resource#analyzerArn&resourceArn GetAnalyzedResource",
  "GET /finding/{id}#analyzerArn GetFinding",
  "POST /access-preview/{accessPreviewId} ListAccessPreviewFindings",
  "GET /access-preview#analyzerArn ListAccessPreviews",
  "POST /analyzed-resource ListAnalyzedResources",
  "POST /finding ListFindings",
  "PUT /finding UpdateFindings",
  "GET /policy/generation ListPolicyGenerations",
  "PUT /policy/generation StartPolicyGeneration",
  "GET /tags/{resourceArn} ListTagsForResource",
  "POST /tags/{resourceArn} TagResource",
  "POST /resource/scan StartResourceScan",
  "DELETE /tags/{resourceArn}#tagKeys UntagResource",
  "POST /policy/validation ValidatePolicy",
];

const ROUTE_LIST: readonly Route[] = ROUTE_ROWS.map((row) => {
  const first = row.indexOf(" ");
  const last = row.lastIndexOf(" ");
  const raw = row.slice(first + 1, last);
  return {
    m: row.slice(0, first),
    p: raw,
    id: row.slice(last + 1),
    f: splitTemplate(raw).fragmentKeys,
  };
});

const BY_ID = new Map<string, Route>(ROUTE_LIST.map((route) => [route.id, route]));

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_LIST.map((route) => ({
  method: route.m,
  path: route.p,
  operationId: route.id,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** One call described by an operation id plus its parameters. */
export interface Call {
  readonly op: string;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

export interface ApplyArchiveRuleInput {
  analyzerArn: AnalyzerArn;
  ruleName: Name;
  clientToken?: string;
}
export interface CancelPolicyGenerationInput {
  jobId: JobId;
}
export interface GetGeneratedPolicyInput {
  jobId: JobId;
  includeResourcePlaceholders?: boolean;
  includeServiceLevelTemplate?: boolean;
}
export interface CreateAccessPreviewInput {
  analyzerArn: AnalyzerArn;
  configurations: Record<string, Configuration>;
  clientToken?: string;
}
export interface CreateAnalyzerInput {
  analyzerName: Name;
  type: AnalyzerType;
  archiveRules?: InlineArchiveRule[];
  tags?: TagsMap;
  clientToken?: string;
}
export interface ListAnalyzersInput {
  nextToken?: Token;
  maxResults?: number;
  type?: AnalyzerType;
}
export interface CreateArchiveRuleInput {
  analyzerName: Name;
  ruleName: Name;
  filter: FilterCriteriaMap;
  clientToken?: string;
}
export interface ListArchiveRulesInput {
  analyzerName: Name;
  nextToken?: Token;
  maxResults?: number;
}
export interface DeleteAnalyzerInput {
  analyzerName: Name;
  clientToken?: string;
}
export interface GetAnalyzerInput {
  analyzerName: Name;
}
export interface DeleteArchiveRuleInput {
  analyzerName: Name;
  ruleName: Name;
  clientToken?: string;
}
export interface GetArchiveRuleInput {
  analyzerName: Name;
  ruleName: Name;
}
export interface UpdateArchiveRuleInput {
  analyzerName: Name;
  ruleName: Name;
  filter: FilterCriteriaMap;
  clientToken?: string;
}
export interface GetAccessPreviewInput {
  accessPreviewId: AccessPreviewId;
  analyzerArn: AnalyzerArn;
}
export interface GetAnalyzedResourceInput {
  analyzerArn: AnalyzerArn;
  resourceArn: ResourceArn;
}
export interface GetFindingInput {
  id: FindingId;
  analyzerArn: AnalyzerArn;
}
export interface ListAccessPreviewFindingsInput {
  accessPreviewId: AccessPreviewId;
  analyzerArn: AnalyzerArn;
  filter?: FilterCriteriaMap;
  nextToken?: Token;
  maxResults?: number;
}
export interface ListAccessPreviewsInput {
  analyzerArn: AnalyzerArn;
  nextToken?: Token;
  maxResults?: number;
}
export interface ListAnalyzedResourcesInput {
  analyzerArn: AnalyzerArn;
  resourceType?: ResourceType;
  nextToken?: Token;
  maxResults?: number;
}
export interface ListFindingsInput {
  analyzerArn: AnalyzerArn;
  filter?: FilterCriteriaMap;
  sort?: SortCriteria;
  nextToken?: Token;
  maxResults?: number;
}
export interface UpdateFindingsInput {
  analyzerArn: AnalyzerArn;
  status: FindingStatusUpdate;
  ids?: FindingId[];
  resourceArn?: ResourceArn;
  clientToken?: string;
}
export interface ListPolicyGenerationsInput {
  principalArn?: string;
  maxResults?: number;
  nextToken?: Token;
}
export interface StartPolicyGenerationInput {
  policyGenerationDetails: { principalArn: string };
  cloudTrailDetails?: JsonObject;
  clientToken?: string;
}
export interface ListTagsForResourceInput {
  resourceArn: ResourceArn;
}
export interface TagResourceInput {
  resourceArn: ResourceArn;
  tags: TagsMap;
}
export interface StartResourceScanInput {
  analyzerArn: AnalyzerArn;
  resourceArn: ResourceArn;
  resourceOwnerAccount?: string;
}
export interface UntagResourceInput {
  resourceArn: ResourceArn;
  tagKeys: string[];
}
export interface ValidatePolicyInput {
  policyDocument: string;
  policyType: PolicyType;
  locale?: Locale;
  validatePolicyResourceType?: string;
  maxResults?: number;
  nextToken?: Token;
}

/** Result types of the operations that return a document. */
export interface GetGeneratedPolicyOutput {
  jobDetails: JobDetails;
  generatedPolicyResult: GeneratedPolicyResult;
}
export interface EntityArnOutput {
  arn?: AnalyzerArn;
}
export interface IdOutput {
  id: AccessPreviewId;
}
export interface AnalyzersOutput {
  analyzers: AnalyzerSummary[];
  nextToken?: Token;
  [key: string]: unknown;
}
export interface ArchiveRulesOutput {
  archiveRules: ArchiveRuleSummary[];
  nextToken?: Token;
}
export interface AnalyzerOutput {
  analyzer: AnalyzerSummary;
}
export interface ArchiveRuleOutput {
  archiveRule: ArchiveRuleSummary;
}
export interface AccessPreviewOutput {
  accessPreview: AccessPreview;
}
export interface AnalyzedResourceOutput {
  resource?: AnalyzedResource;
}
export interface FindingOutput {
  finding?: Finding;
}
export interface AccessPreviewFindingsOutput {
  findings: AccessPreviewFinding[];
  nextToken?: Token;
}
export interface AccessPreviewsOutput {
  accessPreviews: AccessPreviewSummary[];
  nextToken?: Token;
}
export interface AnalyzedResourcesOutput {
  analyzedResources: AnalyzedResourceSummary[];
  nextToken?: Token;
}
export interface FindingsOutput {
  findings: FindingSummary[];
  nextToken?: Token;
}
export interface PolicyGenerationsOutput {
  policyGenerations: PolicyGeneration[];
  nextToken?: Token;
}
export interface JobIdOutput {
  jobId: JobId;
}
export interface TagsOutput {
  tags?: TagsMap;
}
export interface ValidatePolicyOutput {
  findings: ValidatePolicyFinding[];
  nextToken?: Token;
}

/** Typed method surface of {@link AccessAnalyzerClient}. */
export interface AccessAnalyzerSdk {
  applyArchiveRule(i: ApplyArchiveRuleInput, o?: RequestOptions): Promise<void>;
  cancelPolicyGeneration(i: CancelPolicyGenerationInput, o?: RequestOptions): Promise<JsonObject>;
  getGeneratedPolicy(
    i: GetGeneratedPolicyInput,
    o?: RequestOptions
  ): Promise<GetGeneratedPolicyOutput>;
  createAccessPreview(i: CreateAccessPreviewInput, o?: RequestOptions): Promise<IdOutput>;
  createAnalyzer(i: CreateAnalyzerInput, o?: RequestOptions): Promise<EntityArnOutput>;
  listAnalyzers(i?: ListAnalyzersInput, o?: RequestOptions): Promise<AnalyzersOutput>;
  createArchiveRule(i: CreateArchiveRuleInput, o?: RequestOptions): Promise<void>;
  listArchiveRules(i: ListArchiveRulesInput, o?: RequestOptions): Promise<ArchiveRulesOutput>;
  deleteAnalyzer(i: DeleteAnalyzerInput, o?: RequestOptions): Promise<void>;
  getAnalyzer(i: GetAnalyzerInput, o?: RequestOptions): Promise<AnalyzerOutput>;
  deleteArchiveRule(i: DeleteArchiveRuleInput, o?: RequestOptions): Promise<void>;
  getArchiveRule(i: GetArchiveRuleInput, o?: RequestOptions): Promise<ArchiveRuleOutput>;
  updateArchiveRule(i: UpdateArchiveRuleInput, o?: RequestOptions): Promise<void>;
  getAccessPreview(i: GetAccessPreviewInput, o?: RequestOptions): Promise<AccessPreviewOutput>;
  getAnalyzedResource(
    i: GetAnalyzedResourceInput,
    o?: RequestOptions
  ): Promise<AnalyzedResourceOutput>;
  getFinding(i: GetFindingInput, o?: RequestOptions): Promise<FindingOutput>;
  listAccessPreviewFindings(
    i: ListAccessPreviewFindingsInput,
    o?: RequestOptions
  ): Promise<AccessPreviewFindingsOutput>;
  listAccessPreviews(i: ListAccessPreviewsInput, o?: RequestOptions): Promise<AccessPreviewsOutput>;
  listAnalyzedResources(
    i: ListAnalyzedResourcesInput,
    o?: RequestOptions
  ): Promise<AnalyzedResourcesOutput>;
  listFindings(i: ListFindingsInput, o?: RequestOptions): Promise<FindingsOutput>;
  updateFindings(i: UpdateFindingsInput, o?: RequestOptions): Promise<void>;
  listPolicyGenerations(
    i?: ListPolicyGenerationsInput,
    o?: RequestOptions
  ): Promise<PolicyGenerationsOutput>;
  startPolicyGeneration(i: StartPolicyGenerationInput, o?: RequestOptions): Promise<JobIdOutput>;
  listTagsForResource(i: ListTagsForResourceInput, o?: RequestOptions): Promise<TagsOutput>;
  tagResource(i: TagResourceInput, o?: RequestOptions): Promise<JsonObject>;
  startResourceScan(i: StartResourceScanInput, o?: RequestOptions): Promise<void>;
  untagResource(i: UntagResourceInput, o?: RequestOptions): Promise<JsonObject>;
  validatePolicy(i: ValidatePolicyInput, o?: RequestOptions): Promise<ValidatePolicyOutput>;
}

/** Query parameters that travel in the query string rather than the body. */
const QUERY_KEYS = "maxResults nextToken tagKeys clientToken includeResourcePlaceholders includeServiceLevelTemplate";

/** Statuses worth retrying: rate limits and transient upstream failures. */
const RETRYABLE = [429, 500, 502, 503, 504];

/** Upper bound on a Retry-After driven backoff, in milliseconds. */
const MAX_BACKOFF_MS = 2000;

/** Error thrown for every non-2xx response. */
export class AccessAnalyzerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AccessAnalyzerApiError";
    this.status = status;
    this.body = body;
  }
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(text);
    dropPollutionKeys(parsed);
    return parsed;
  } catch {
    return text;
  }
}

/**
 * Waits `ms` milliseconds, waking immediately (and rejecting) when `signal`
 * aborts, so an aborted call never sits out a Retry-After backoff.
 */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted === true) {
      reject(new Error("Request aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Request aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Backoff for one retry: honours a numeric or HTTP-date `Retry-After` header
 * (capped at {@link MAX_BACKOFF_MS}) and falls back to linear backoff.
 */
function backoffMs(attempt: number, retryAfter: string | null): number {
  if (retryAfter !== null) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(seconds * 1000, MAX_BACKOFF_MS);
    }
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) {
      const wait = date - Date.now();
      if (wait > 0) {
        return Math.min(wait, MAX_BACKOFF_MS);
      }
      if (wait <= 0) {
        return 0;
      }
    }
  }
  return 50 * (attempt + 1);
}

interface SplitCall {
  readonly route: Route;
  readonly pathParams: Record<string, string | number | boolean>;
  readonly query: QueryParams;
  readonly body: JsonObject | undefined;
}

/** Splits the flat parameters of `call` into path, query and body values. */
function splitCall(call: Call): SplitCall {
  const route = BY_ID.get(call.op);
  if (route === undefined) {
    throw new Error(`Unknown operation: ${call.op}`);
  }
  const pathNames = new Set([...route.p.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? ""));
  const pathParams: Record<string, string | number | boolean> = {};
  const query: QueryParams = {};
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(call as unknown as Record<string, unknown>)) {
    if (key === "op" || key === "headers" || key === "signal") {
      continue;
    }
    if (pathNames.has(key)) {
      pathParams[key] = value as string | number | boolean;
    } else if (route.f.includes(key) || QUERY_KEYS.includes(key)) {
      query[key] = value as QueryParams[string];
    } else {
      body[key] = value;
    }
  }
  return { route, pathParams, query, body: Object.keys(body).length === 0 ? undefined : body };
}

/**
 * Client for the AWS IAM Access Analyzer API.
 *
 * Every operation goes through {@link call}, which resolves the route table
 * row, splits path/query/body parameters and applies the shared transport
 * (origin locking, header and body sanitising, timeouts, abort signals, retry
 * with backoff, single-flight token refresh). The typed methods are installed
 * from the route table in the constructor.
 */
export interface AccessAnalyzerClient extends AccessAnalyzerSdk {}

export class AccessAnalyzerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly authorization: TokenProvider | undefined;

  constructor(config: AccessAnalyzerClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? endpoint(config.region ?? DEFAULT_REGION)).replace(
      /\/+$/,
      ""
    );
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.authorization = config.authorization;
    const self = this;
    const methods: Record<string, (input?: unknown, options?: RequestOptions) => Promise<unknown>> =
      {};
    for (const route of ROUTE_LIST) {
      const name = route.id.charAt(0).toLowerCase() + route.id.slice(1);
      methods[name] = (input, options) =>
        self.call({
          op: route.id,
          ...(input as Record<string, unknown> | undefined),
          ...options,
        });
    }
    Object.assign(self, methods);
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Executes one operation described by `call`. */
  async call<T = unknown>(call: Call): Promise<T> {
    const { route, pathParams, query, body } = splitCall(call);
    const parts = splitTemplate(route.p);
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, pathParams), query);
    if (body !== undefined) {
      assertPlainJson(body);
    }
    const payload = body === undefined ? undefined : JSON.stringify(body);
    if (payload !== undefined) {
      assertBodySize(payload);
    }
    const external = call.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (this.authorization !== undefined) {
          const token = await this.authorization.getToken();
          assertSafeHeader("Authorization", token);
          headers.set("Authorization", `Bearer ${token}`);
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(call.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: route.m,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new AccessAnalyzerApiError(
          `HTTP ${response.status} for ${route.id}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AccessAnalyzerApiError) {
          throw error;
        }
        if (external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null), external);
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
}

/** Creates a client with the given configuration. */
export function createClient(config: AccessAnalyzerClientConfig = {}): AccessAnalyzerClient {
  return new AccessAnalyzerClient(config);
}
