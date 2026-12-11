/**
 * Zero-dependency TypeScript SDK for the AWS IAM Access Analyzer API
 * (2019-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-accessanalyzer-2019-11-01-openapi.json`.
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

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://access-analyzer.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
/** Map of filter key to comparison operators. */
export type FilterCriteriaMap = Record<string, Criterion>;

/** Comparison operators for one filter key. */
export interface Criterion {
  eq?: string[];
  neq?: string[];
  contains?: string[];
  exists?: boolean;
}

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

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}
/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PUT", path: "/archive-rule", operationId: "ApplyArchiveRule" },
  { method: "PUT", path: "/policy/generation/{jobId}", operationId: "CancelPolicyGeneration" },
  { method: "GET", path: "/policy/generation/{jobId}", operationId: "GetGeneratedPolicy" },
  { method: "PUT", path: "/access-preview", operationId: "CreateAccessPreview" },
  { method: "PUT", path: "/analyzer", operationId: "CreateAnalyzer" },
  { method: "GET", path: "/analyzer", operationId: "ListAnalyzers" },
  { method: "PUT", path: "/analyzer/{analyzerName}/archive-rule", operationId: "CreateArchiveRule" },
  { method: "GET", path: "/analyzer/{analyzerName}/archive-rule", operationId: "ListArchiveRules" },
  { method: "DELETE", path: "/analyzer/{analyzerName}", operationId: "DeleteAnalyzer" },
  { method: "GET", path: "/analyzer/{analyzerName}", operationId: "GetAnalyzer" },
  {
    method: "DELETE",
    path: "/analyzer/{analyzerName}/archive-rule/{ruleName}",
    operationId: "DeleteArchiveRule",
  },
  {
    method: "GET",
    path: "/analyzer/{analyzerName}/archive-rule/{ruleName}",
    operationId: "GetArchiveRule",
  },
  {
    method: "PUT",
    path: "/analyzer/{analyzerName}/archive-rule/{ruleName}",
    operationId: "UpdateArchiveRule",
  },
  {
    method: "GET",
    path: "/access-preview/{accessPreviewId}#analyzerArn",
    operationId: "GetAccessPreview",
  },
  {
    method: "GET",
    path: "/analyzed-resource#analyzerArn&resourceArn",
    operationId: "GetAnalyzedResource",
  },
  { method: "GET", path: "/finding/{id}#analyzerArn", operationId: "GetFinding" },
  {
    method: "POST",
    path: "/access-preview/{accessPreviewId}",
    operationId: "ListAccessPreviewFindings",
  },
  { method: "GET", path: "/access-preview#analyzerArn", operationId: "ListAccessPreviews" },
  { method: "POST", path: "/analyzed-resource", operationId: "ListAnalyzedResources" },
  { method: "POST", path: "/finding", operationId: "ListFindings" },
  { method: "PUT", path: "/finding", operationId: "UpdateFindings" },
  { method: "GET", path: "/policy/generation", operationId: "ListPolicyGenerations" },
  { method: "PUT", path: "/policy/generation", operationId: "StartPolicyGeneration" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/resource/scan", operationId: "StartResourceScan" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/policy/validation", operationId: "ValidatePolicy" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return text;
  }
  dropPollutionKeys(parsed);
  return parsed;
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
 * Client for the AWS IAM Access Analyzer API.
 *
 * Transport concerns (origin locking, header and body sanitising, timeouts,
 * abort signals, retry with backoff, single-flight token refresh) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AccessAnalyzerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly authorization: TokenProvider | undefined;

  constructor(config: AccessAnalyzerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://access-analyzer.${region}.amazonaws.com`).replace(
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
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    if (options.body !== undefined) {
      assertPlainJson(options.body);
    }
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (payload !== undefined) {
      assertBodySize(payload);
    }
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    const external = options.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AccessAnalyzerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AccessAnalyzerApiError) {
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

  /** Retroactively applies the archive rule to existing findings that meet its criteria. */
  applyArchiveRule(
    input: { analyzerArn: AnalyzerArn; ruleName: Name; clientToken?: string },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("PUT", "ApplyArchiveRule", "/archive-rule", {
      body: input,
      ...options,
    });
  }

  /** Cancels the requested policy generation. */
  cancelPolicyGeneration(input: { jobId: JobId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "CancelPolicyGeneration", "/policy/generation/{jobId}", {
      pathParams: input,
      ...options,
    });
  }

  /** Retrieves the policy that was generated using StartPolicyGeneration. */
  getGeneratedPolicy(
    input: {
      jobId: JobId;
      includeResourcePlaceholders?: boolean;
      includeServiceLevelTemplate?: boolean;
    },
    options?: RequestOptions
  ): Promise<{ jobDetails: JobDetails; generatedPolicyResult: GeneratedPolicyResult }> {
    const { jobId, ...query } = input;
    return this.request("GET", "GetGeneratedPolicy", "/policy/generation/{jobId}", {
      pathParams: { jobId },
      query,
      ...options,
    });
  }

  /** Creates an access preview that previews findings before deploying permissions. */
  createAccessPreview(
    input: {
      analyzerArn: AnalyzerArn;
      configurations: Record<string, Configuration>;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ id: AccessPreviewId }> {
    return this.request<{ id: AccessPreviewId }>("PUT", "CreateAccessPreview", "/access-preview", {
      body: input,
      ...options,
    });
  }

  /** Creates an analyzer for your account. */
  createAnalyzer(
    input: {
      analyzerName: Name;
      type: AnalyzerType;
      archiveRules?: InlineArchiveRule[];
      tags?: TagsMap;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ arn?: AnalyzerArn }> {
    return this.request<{ arn?: AnalyzerArn }>("PUT", "CreateAnalyzer", "/analyzer", {
      body: input,
      ...options,
    });
  }

  /** Retrieves a list of analyzers. */
  listAnalyzers(
    input: { nextToken?: Token; maxResults?: number; type?: AnalyzerType } = {},
    options?: RequestOptions
  ): Promise<{ analyzers: AnalyzerSummary[]; nextToken?: Token }> {
    return this.request("GET", "ListAnalyzers", "/analyzer", { query: input, ...options });
  }

  /** Creates an archive rule for the specified analyzer. */
  createArchiveRule(
    input: { analyzerName: Name; ruleName: Name; filter: FilterCriteriaMap; clientToken?: string },
    options?: RequestOptions
  ): Promise<void> {
    const { analyzerName, ...body } = input;
    return this.request<void>("PUT", "CreateArchiveRule", "/analyzer/{analyzerName}/archive-rule", {
      pathParams: { analyzerName },
      body,
      ...options,
    });
  }

  /** Retrieves a list of archive rules created for the specified analyzer. */
  listArchiveRules(
    input: { analyzerName: Name; nextToken?: Token; maxResults?: number },
    options?: RequestOptions
  ): Promise<{ archiveRules: ArchiveRuleSummary[]; nextToken?: Token }> {
    const { analyzerName, ...query } = input;
    return this.request("GET", "ListArchiveRules", "/analyzer/{analyzerName}/archive-rule", {
      pathParams: { analyzerName },
      query,
      ...options,
    });
  }

  /** Deletes the specified analyzer. */
  deleteAnalyzer(
    input: { analyzerName: Name; clientToken?: string },
    options?: RequestOptions
  ): Promise<void> {
    const { analyzerName, ...query } = input;
    return this.request<void>("DELETE", "DeleteAnalyzer", "/analyzer/{analyzerName}", {
      pathParams: { analyzerName },
      query,
      ...options,
    });
  }

  /** Retrieves information about the specified analyzer. */
  getAnalyzer(
    input: { analyzerName: Name },
    options?: RequestOptions
  ): Promise<{ analyzer: AnalyzerSummary }> {
    return this.request("GET", "GetAnalyzer", "/analyzer/{analyzerName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Deletes the specified archive rule. */
  deleteArchiveRule(
    input: { analyzerName: Name; ruleName: Name; clientToken?: string },
    options?: RequestOptions
  ): Promise<void> {
    const { analyzerName, ruleName, ...query } = input;
    return this.request<void>(
      "DELETE",
      "DeleteArchiveRule",
      "/analyzer/{analyzerName}/archive-rule/{ruleName}",
      { pathParams: { analyzerName, ruleName }, query, ...options }
    );
  }

  /** Retrieves information about an archive rule. */
  getArchiveRule(
    input: { analyzerName: Name; ruleName: Name },
    options?: RequestOptions
  ): Promise<{ archiveRule: ArchiveRuleSummary }> {
    return this.request("GET", "GetArchiveRule", "/analyzer/{analyzerName}/archive-rule/{ruleName}", {
      pathParams: input,
      ...options,
    });
  }

  /** Updates the criteria and values for the specified archive rule. */
  updateArchiveRule(
    input: { analyzerName: Name; ruleName: Name; filter: FilterCriteriaMap; clientToken?: string },
    options?: RequestOptions
  ): Promise<void> {
    const { analyzerName, ruleName, ...body } = input;
    return this.request<void>(
      "PUT",
      "UpdateArchiveRule",
      "/analyzer/{analyzerName}/archive-rule/{ruleName}",
      { pathParams: { analyzerName, ruleName }, body, ...options }
    );
  }

  /** Retrieves information about an access preview for the specified analyzer. */
  getAccessPreview(
    input: { accessPreviewId: AccessPreviewId; analyzerArn: AnalyzerArn },
    options?: RequestOptions
  ): Promise<{ accessPreview: AccessPreview }> {
    return this.request("GET", "GetAccessPreview", "/access-preview/{accessPreviewId}#analyzerArn", {
      pathParams: { accessPreviewId: input.accessPreviewId },
      query: { analyzerArn: input.analyzerArn },
      ...options,
    });
  }

  /** Retrieves information about a resource that was analyzed. */
  getAnalyzedResource(
    input: { analyzerArn: AnalyzerArn; resourceArn: ResourceArn },
    options?: RequestOptions
  ): Promise<{ resource?: AnalyzedResource }> {
    return this.request("GET", "GetAnalyzedResource", "/analyzed-resource#analyzerArn&resourceArn", {
      query: input,
      ...options,
    });
  }

  /** Retrieves information about the specified finding. */
  getFinding(
    input: { id: FindingId; analyzerArn: AnalyzerArn },
    options?: RequestOptions
  ): Promise<{ finding?: Finding }> {
    return this.request("GET", "GetFinding", "/finding/{id}#analyzerArn", {
      pathParams: { id: input.id },
      query: { analyzerArn: input.analyzerArn },
      ...options,
    });
  }

  /** Retrieves a list of access preview findings generated by the specified access preview. */
  listAccessPreviewFindings(
    input: {
      accessPreviewId: AccessPreviewId;
      analyzerArn: AnalyzerArn;
      filter?: FilterCriteriaMap;
      nextToken?: Token;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<{ findings: AccessPreviewFinding[]; nextToken?: Token }> {
    const { accessPreviewId, maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListAccessPreviewFindings", "/access-preview/{accessPreviewId}", {
      pathParams: { accessPreviewId },
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Retrieves a list of access previews for the specified analyzer. */
  listAccessPreviews(
    input: { analyzerArn: AnalyzerArn; nextToken?: Token; maxResults?: number },
    options?: RequestOptions
  ): Promise<{ accessPreviews: AccessPreviewSummary[]; nextToken?: Token }> {
    return this.request("GET", "ListAccessPreviews", "/access-preview#analyzerArn", {
      query: input,
      ...options,
    });
  }

  /** Retrieves a list of resources of the specified type that have been analyzed. */
  listAnalyzedResources(
    input: {
      analyzerArn: AnalyzerArn;
      resourceType?: ResourceType;
      nextToken?: Token;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<{ analyzedResources: AnalyzedResourceSummary[]; nextToken?: Token }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListAnalyzedResources", "/analyzed-resource", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Retrieves a list of findings generated by the specified analyzer. */
  listFindings(
    input: {
      analyzerArn: AnalyzerArn;
      filter?: FilterCriteriaMap;
      sort?: SortCriteria;
      nextToken?: Token;
      maxResults?: number;
    },
    options?: RequestOptions
  ): Promise<{ findings: FindingSummary[]; nextToken?: Token }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListFindings", "/finding", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }

  /** Updates the status for the specified findings. */
  updateFindings(
    input: {
      analyzerArn: AnalyzerArn;
      status: FindingStatusUpdate;
      ids?: FindingId[];
      resourceArn?: ResourceArn;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("PUT", "UpdateFindings", "/finding", { body: input, ...options });
  }

  /** Lists all of the policy generations requested in the last seven days. */
  listPolicyGenerations(
    input: { principalArn?: string; maxResults?: number; nextToken?: Token } = {},
    options?: RequestOptions
  ): Promise<{ policyGenerations: PolicyGeneration[]; nextToken?: Token }> {
    return this.request("GET", "ListPolicyGenerations", "/policy/generation", {
      query: input,
      ...options,
    });
  }

  /** Starts the policy generation request. */
  startPolicyGeneration(
    input: {
      policyGenerationDetails: { principalArn: string };
      cloudTrailDetails?: JsonObject;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<{ jobId: JobId }> {
    return this.request<{ jobId: JobId }>("PUT", "StartPolicyGeneration", "/policy/generation", {
      body: input,
      ...options,
    });
  }

  /** Retrieves a list of tags applied to the specified resource. */
  listTagsForResource(
    input: { resourceArn: ResourceArn },
    options?: RequestOptions
  ): Promise<{ tags?: TagsMap }> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Adds a tag to the specified resource. */
  tagResource(
    input: { resourceArn: ResourceArn; tags: TagsMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request<JsonObject>("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  /** Immediately starts a scan of the policies applied to the specified resource. */
  startResourceScan(
    input: { analyzerArn: AnalyzerArn; resourceArn: ResourceArn; resourceOwnerAccount?: string },
    options?: RequestOptions
  ): Promise<void> {
    return this.request<void>("POST", "StartResourceScan", "/resource/scan", {
      body: input,
      ...options,
    });
  }

  /** Removes a tag from the specified resource. */
  untagResource(
    input: { resourceArn: ResourceArn; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }

  /** Requests the validation of a policy and returns a list of findings. */
  validatePolicy(
    input: {
      policyDocument: string;
      policyType: PolicyType;
      locale?: Locale;
      validatePolicyResourceType?: string;
      maxResults?: number;
      nextToken?: Token;
    },
    options?: RequestOptions
  ): Promise<{ findings: ValidatePolicyFinding[]; nextToken?: Token }> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ValidatePolicy", "/policy/validation", {
      query: { maxResults, nextToken },
      body,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AccessAnalyzerClientConfig = {}): AccessAnalyzerClient {
  return new AccessAnalyzerClient(config);
}
