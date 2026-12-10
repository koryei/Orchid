/**
 * Zero-dependency TypeScript SDK for the Amazon CodeGuru Reviewer API
 * (2019-09-19).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-codeguru-reviewer-2019-09-19-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";

export type { QueryParams, QueryValue } from "./url";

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

/** Per-call overrides. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CodeGuruReviewerClient}. */
export interface CodeGuruReviewerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  getAuthHeader?: () => string | undefined | Promise<string | undefined>;
}

/** Error thrown for every non-2xx response. */
export class CodeGuruReviewerApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeGuruReviewerApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codeguru-reviewer.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/* ------------------------------------------------------------------ */
/* Scalar and enum types                                               */
/* ------------------------------------------------------------------ */

/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Repository name. */
export type Name = string;
/** Repository owner, a user name or an account ID. */
export type Owner = string;
/** Branch name. */
export type BranchName = string;
/** Identifier of a recommendation. */
export type RecommendationId = string;
/** IAM principal identifier, an account ID or an ARN. */
export type UserId = string;
/** Tag key. */
export type TagKey = string;
/** Tag value. */
export type TagValue = string;
/** Source provider of a repository. */
export type ProviderType =
  | "CodeCommit"
  | "GitHub"
  | "Bitbucket"
  | "GitHubEnterpriseServer"
  | "S3Bucket";
/** State of a code review job. */
export type JobState = "Completed" | "Pending" | "Failed" | "Deleting";
/** State of a repository association. */
export type RepositoryAssociationState =
  | "Associated"
  | "Associating"
  | "Failed"
  | "Disassociating"
  | "Disassociated";
/** Feedback reaction. */
export type Reaction = "ThumbsUp" | "ThumbsDown";
/** Analysis performed during a review. */
export type AnalysisType = "Security" | "CodeQuality";
/** Key encryption ownership. */
export type EncryptionOption = "AWS_OWNED_CMK" | "CUSTOMER_MANAGED_CMK";
/** State of the `aws-codeguru-reviewer.yml` configuration file. */
export type ConfigFileState = "Present" | "Absent" | "PresentWithErrors";
/** Category of a recommendation. */
export type RecommendationCategory =
  | "AWSBestPractices"
  | "AWSCloudFormationIssues"
  | "DuplicateCode"
  | "CodeMaintenanceIssues"
  | "ConcurrencyIssues"
  | "InputValidations"
  | "PythonBestPractices"
  | "JavaBestPractices"
  | "ResourceLeaks"
  | "SecurityIssues"
  | "CodeInconsistencies";
/** Severity of a finding. */
export type Severity = "Info" | "Low" | "Medium" | "High" | "Critical";
/** Vendor that uploaded code to S3 for a CI/CD review. */
export type VendorName = "GitHub" | "GitLab" | "NativeS3";
/** Code review type discriminator. */
export type CodeReviewTypeName = "PullRequest" | "RepositoryAnalysis";

/* ------------------------------------------------------------------ */
/* Structured types                                                    */
/* ------------------------------------------------------------------ */

/** Key-value tags attached to a repository association. */
export interface TagMap {
  [key: string]: TagValue;
}

/** Encryption details of a repository association. */
export interface KMSKeyDetails {
  KMSKeyId?: string;
  EncryptionOption?: EncryptionOption;
}

/** Information about an Amazon Web Services CodeCommit repository. */
export interface CodeCommitRepository {
  Name: Name;
}

/** Information about a third-party source repository. */
export interface ThirdPartySourceRepository {
  Name: Name;
  ConnectionArn: string;
  Owner: Owner;
}

/** Information about a repository in an S3 bucket. */
export interface S3Repository {
  Name: Name;
  BucketName: string;
}

/** Repository to associate with CodeGuru Reviewer. */
export interface Repository {
  CodeCommit?: CodeCommitRepository;
  Bitbucket?: ThirdPartySourceRepository;
  GitHubEnterpriseServer?: ThirdPartySourceRepository;
  S3Bucket?: S3Repository;
}

/** A repository association as returned by the API. */
export interface RepositoryAssociation {
  AssociationId?: string;
  AssociationArn?: Arn;
  ConnectionArn?: string;
  Name?: Name;
  Owner?: Owner;
  ProviderType?: ProviderType;
  State?: RepositoryAssociationState;
  StateReason?: string;
  LastUpdatedTimeStamp?: string;
  CreatedTimeStamp?: string;
  KMSKeyDetails?: KMSKeyDetails;
  S3RepositoryDetails?: S3RepositoryDetails;
}

/** Summary information about a repository association. */
export interface RepositoryAssociationSummary {
  AssociationArn?: Arn;
  ConnectionArn?: string;
  LastUpdatedTimeStamp?: string;
  AssociationId?: string;
  Name?: Name;
  Owner?: Owner;
  ProviderType?: ProviderType;
  State?: RepositoryAssociationState;
}

/** S3 bucket name plus the artifacts stored for a review. */
export interface S3RepositoryDetails {
  BucketName?: string;
  CodeArtifacts?: CodeArtifacts;
}

/** Source code and build artifact object keys. */
export interface CodeArtifacts {
  SourceCodeArtifactsObjectKey: string;
  BuildArtifactsObjectKey?: string;
}

/** Information about an associated S3 repository. */
export interface S3BucketRepository {
  Name: Name;
  Details?: S3RepositoryDetails;
}

/** Metadata associated with a code review request. */
export interface RequestMetadata {
  RequestId?: string;
  Requester?: string;
  EventInfo?: EventInfo;
  VendorName?: VendorName;
}

/** Information about the event that triggered a review. */
export interface EventInfo {
  Name?: string;
  State?: string;
}

/** Source code type analysed in a review. */
export interface SourceCodeType {
  CommitDiff?: CommitDiffSourceCodeType;
  RepositoryHead?: RepositoryHeadSourceCodeType;
  BranchDiff?: BranchDiffSourceCodeType;
  S3BucketRepository?: S3BucketRepository;
  RequestMetadata?: RequestMetadata;
}

/** Tip of a branch in an associated repository. */
export interface RepositoryHeadSourceCodeType {
  BranchName: BranchName;
}

/** Diff between two commits of a pull request. */
export interface CommitDiffSourceCodeType {
  SourceCommit?: string;
  DestinationCommit?: string;
  MergeBaseCommit?: string;
}

/** Diff between a source and a destination branch. */
export interface BranchDiffSourceCodeType {
  SourceBranchName: BranchName;
  DestinationBranchName: BranchName;
}

/** A repository analysis review type. */
export interface RepositoryAnalysis {
  RepositoryHead?: RepositoryHeadSourceCodeType;
  SourceCodeType?: SourceCodeType;
}

/** The type of a code review being created. */
export interface CodeReviewType {
  RepositoryAnalysis: RepositoryAnalysis;
  AnalysisTypes?: AnalysisType[];
}

/** A code review resource. */
export interface CodeReview {
  Name?: Name;
  CodeReviewArn?: Arn;
  RepositoryName?: Name;
  Owner?: Owner;
  ProviderType?: ProviderType;
  State?: JobState;
  StateReason?: string;
  CreatedTimeStamp?: string;
  LastUpdatedTimeStamp?: string;
  Type?: CodeReviewTypeName;
  PullRequestId?: string;
  SourceCodeType?: SourceCodeType;
  AssociationArn?: Arn;
  Metrics?: Metrics;
  AnalysisTypes?: AnalysisType[];
  ConfigFileState?: ConfigFileState;
}

/** Summary of a code review. */
export interface CodeReviewSummary {
  Name?: Name;
  CodeReviewArn?: Arn;
  RepositoryName?: Name;
  Owner?: Owner;
  ProviderType?: ProviderType;
  State?: JobState;
  CreatedTimeStamp?: string;
  LastUpdatedTimeStamp?: string;
  Type?: CodeReviewTypeName;
  PullRequestId?: string;
  MetricsSummary?: MetricsSummary;
  SourceCodeType?: SourceCodeType;
}

/** Statistics gathered from a review. */
export interface Metrics {
  MeteredLinesOfCodeCount?: number;
  SuppressedLinesOfCodeCount?: number;
  FindingsCount?: number;
}

/** Summary statistics gathered from a review. */
export interface MetricsSummary {
  MeteredLinesOfCodeCount?: number;
  SuppressedLinesOfCodeCount?: number;
  FindingsCount?: number;
}

/** Feedback recorded for a recommendation. */
export interface RecommendationFeedback {
  CodeReviewArn?: Arn;
  RecommendationId?: RecommendationId;
  Reactions?: Reaction[];
  UserId?: UserId;
  CreatedTimeStamp?: string;
  LastUpdatedTimeStamp?: string;
}

/** Summary of feedback recorded for a recommendation. */
export interface RecommendationFeedbackSummary {
  RecommendationId?: RecommendationId;
  Reactions?: Reaction[];
  UserId?: UserId;
}

/** Metadata about a rule used by CodeGuru Reviewer. */
export interface RuleMetadata {
  RuleId?: string;
  RuleName?: string;
  ShortDescription?: string;
  LongDescription?: string;
  RuleTags?: string[];
}

/** Summary of a single recommendation. */
export interface RecommendationSummary {
  FilePath?: string;
  RecommendationId?: RecommendationId;
  StartLine?: number;
  EndLine?: number;
  Description?: string;
  RecommendationCategory?: RecommendationCategory;
  RuleMetadata?: RuleMetadata;
  Severity?: Severity;
}

/* ------------------------------------------------------------------ */
/* Request and response payloads                                       */
/* ------------------------------------------------------------------ */

export interface AssociateRepositoryRequest extends JsonObject {
  Repository: Repository;
  ClientRequestToken?: string;
  Tags?: TagMap;
  KMSKeyDetails?: KMSKeyDetails;
}

export interface AssociateRepositoryResponse extends JsonObject {
  RepositoryAssociation?: RepositoryAssociation;
  Tags?: TagMap;
}

export interface ListRepositoryAssociationsRequest {
  ProviderType?: ProviderType[];
  State?: RepositoryAssociationState[];
  Name?: Name[];
  Owner?: Owner[];
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListRepositoryAssociationsResponse extends JsonObject {
  RepositoryAssociationSummaries?: RepositoryAssociationSummary[];
  NextToken?: NextToken;
}

export interface CreateCodeReviewRequest extends JsonObject {
  Name: string;
  RepositoryAssociationArn: Arn;
  Type: CodeReviewType;
  ClientRequestToken?: string;
}

export interface CreateCodeReviewResponse extends JsonObject {
  CodeReview?: CodeReview;
}

export interface DescribeCodeReviewResponse extends JsonObject {
  CodeReview?: CodeReview;
}

export interface DescribeRecommendationFeedbackRequest {
  RecommendationId: RecommendationId;
  UserId?: UserId;
}

export interface DescribeRecommendationFeedbackResponse extends JsonObject {
  RecommendationFeedback?: RecommendationFeedback;
}

export interface DescribeRepositoryAssociationResponse extends JsonObject {
  RepositoryAssociation?: RepositoryAssociation;
  Tags?: TagMap;
}

export interface DisassociateRepositoryResponse extends JsonObject {
  RepositoryAssociation?: RepositoryAssociation;
  Tags?: TagMap;
}

export interface ListCodeReviewsRequest {
  ProviderTypes?: ProviderType[];
  States?: JobState[];
  RepositoryNames?: Name[];
  Type: CodeReviewTypeName;
  MaxResults?: number;
  NextToken?: NextToken;
}

export interface ListCodeReviewsResponse extends JsonObject {
  CodeReviewSummaries?: CodeReviewSummary[];
  NextToken?: NextToken;
}

export interface ListRecommendationFeedbackRequest {
  NextToken?: NextToken;
  MaxResults?: number;
  UserIds?: UserId[];
  RecommendationIds?: RecommendationId[];
}

export interface ListRecommendationFeedbackResponse extends JsonObject {
  RecommendationFeedbackSummaries?: RecommendationFeedbackSummary[];
  NextToken?: NextToken;
}

export interface ListRecommendationsRequest {
  NextToken?: NextToken;
  MaxResults?: number;
}

export interface ListRecommendationsResponse extends JsonObject {
  RecommendationSummaries?: RecommendationSummary[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceResponse extends JsonObject {
  Tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  Tags: TagMap;
}

export interface TagResourceResponse extends JsonObject {
  Tags?: TagMap;
}

export interface UntagResourceResponse extends JsonObject {
  Tags?: TagMap;
}

export interface PutRecommendationFeedbackRequest extends JsonObject {
  CodeReviewArn: Arn;
  RecommendationId: RecommendationId;
  Reactions: Reaction[];
}

export interface PutRecommendationFeedbackResponse extends JsonObject {
  Tags?: TagMap;
}

/* ------------------------------------------------------------------ */
/* Endpoint manifest                                                   */
/* ------------------------------------------------------------------ */

/** Every (method, path) pair exposed by this SDK, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/associations", operationId: "AssociateRepository" },
  { method: "GET", path: "/associations", operationId: "ListRepositoryAssociations" },
  { method: "POST", path: "/codereviews", operationId: "CreateCodeReview" },
  { method: "GET", path: "/codereviews/{CodeReviewArn}", operationId: "DescribeCodeReview" },
  {
    method: "GET",
    path: "/feedback/{CodeReviewArn}#RecommendationId",
    operationId: "DescribeRecommendationFeedback",
  },
  {
    method: "GET",
    path: "/associations/{AssociationArn}",
    operationId: "DescribeRepositoryAssociation",
  },
  {
    method: "DELETE",
    path: "/associations/{AssociationArn}",
    operationId: "DisassociateRepository",
  },
  { method: "GET", path: "/codereviews#Type", operationId: "ListCodeReviews" },
  {
    method: "GET",
    path: "/feedback/{CodeReviewArn}/RecommendationFeedback",
    operationId: "ListRecommendationFeedback",
  },
  {
    method: "GET",
    path: "/codereviews/{CodeReviewArn}/Recommendations",
    operationId: "ListRecommendations",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "PUT", path: "/feedback", operationId: "PutRecommendationFeedback" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

interface RequestInit2 {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  options?: RequestOptions;
}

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
 * Client for Amazon CodeGuru Reviewer.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential backoff)
 * live in {@link CodeGuruReviewerClient.request} so each endpoint method stays a
 * thin typed wrapper.
 */
export class CodeGuruReviewerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;
  private readonly getAuthHeader: (() => string | undefined | Promise<string | undefined>) | undefined;

  constructor(config: CodeGuruReviewerClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://codeguru-reviewer.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
    this.getAuthHeader = config.getAuthHeader;
  }

  /**
   * Builds the absolute request URL for an endpoint path.
   *
   * Path placeholders are filled from `pathParams`, query values are appended,
   * and a spec path fragment (for example `#Type`) is dropped because it is
   * never sent on the wire.
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string | number | boolean> = {},
    query: QueryParams = {}
  ): string {
    const filled = fillPath(path, pathParams);
    const withQuery = appendQuery(filled, query);
    const hashAt = withQuery.indexOf("#");
    const withoutFragment = hashAt < 0 ? withQuery : withQuery.slice(0, hashAt);
    return resolveSameOrigin(this.baseUrl, withoutFragment);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    init: RequestInit2 = {}
  ): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(init.options?.headers ?? {})) {
          headers.set(key, value);
        }
        const auth = await this.getAuthHeader?.();
        if (auth !== undefined && auth.length > 0) {
          headers.set("Authorization", auth);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeGuruReviewerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeGuruReviewerApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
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

  /* ---------------------------- endpoints ---------------------------- */

  /** Associates an AWS CodeCommit, CodeStar Connections or S3 repository. */
  associateRepository(
    body: AssociateRepositoryRequest,
    options?: RequestOptions
  ): Promise<AssociateRepositoryResponse> {
    return this.request<AssociateRepositoryResponse>("AssociateRepository", "POST", "/associations", {
      body,
      options,
    });
  }

  /** Lists repository associations, optionally filtered by provider or state. */
  listRepositoryAssociations(
    request: ListRepositoryAssociationsRequest = {},
    options?: RequestOptions
  ): Promise<ListRepositoryAssociationsResponse> {
    return this.request<ListRepositoryAssociationsResponse>(
      "ListRepositoryAssociations",
      "GET",
      "/associations",
      {
        query: {
          ProviderType: request.ProviderType,
          State: request.State,
          Name: request.Name,
          Owner: request.Owner,
          MaxResults: request.MaxResults,
          NextToken: request.NextToken,
        },
        options,
      }
    );
  }

  /** Creates a repository analysis code review. */
  createCodeReview(
    body: CreateCodeReviewRequest,
    options?: RequestOptions
  ): Promise<CreateCodeReviewResponse> {
    return this.request<CreateCodeReviewResponse>("CreateCodeReview", "POST", "/codereviews", {
      body,
      options,
    });
  }

  /** Returns the metadata and status of one code review. */
  describeCodeReview(
    codeReviewArn: Arn,
    options?: RequestOptions
  ): Promise<DescribeCodeReviewResponse> {
    return this.request<DescribeCodeReviewResponse>(
      "DescribeCodeReview",
      "GET",
      "/codereviews/{CodeReviewArn}",
      { pathParams: { CodeReviewArn: codeReviewArn }, options }
    );
  }

  /** Describes the feedback given for one recommendation. */
  describeRecommendationFeedback(
    codeReviewArn: Arn,
    request: DescribeRecommendationFeedbackRequest,
    options?: RequestOptions
  ): Promise<DescribeRecommendationFeedbackResponse> {
    return this.request<DescribeRecommendationFeedbackResponse>(
      "DescribeRecommendationFeedback",
      "GET",
      "/feedback/{CodeReviewArn}#RecommendationId",
      {
        pathParams: { CodeReviewArn: codeReviewArn },
        query: { RecommendationId: request.RecommendationId, UserId: request.UserId },
        options,
      }
    );
  }

  /** Returns one repository association. */
  describeRepositoryAssociation(
    associationArn: Arn,
    options?: RequestOptions
  ): Promise<DescribeRepositoryAssociationResponse> {
    return this.request<DescribeRepositoryAssociationResponse>(
      "DescribeRepositoryAssociation",
      "GET",
      "/associations/{AssociationArn}",
      { pathParams: { AssociationArn: associationArn }, options }
    );
  }

  /** Removes the association between CodeGuru Reviewer and a repository. */
  disassociateRepository(
    associationArn: Arn,
    options?: RequestOptions
  ): Promise<DisassociateRepositoryResponse> {
    return this.request<DisassociateRepositoryResponse>(
      "DisassociateRepository",
      "DELETE",
      "/associations/{AssociationArn}",
      { pathParams: { AssociationArn: associationArn }, options }
    );
  }

  /** Lists code reviews created in the past 90 days. */
  listCodeReviews(
    request: ListCodeReviewsRequest,
    options?: RequestOptions
  ): Promise<ListCodeReviewsResponse> {
    return this.request<ListCodeReviewsResponse>("ListCodeReviews", "GET", "/codereviews#Type", {
      query: {
        ProviderTypes: request.ProviderTypes,
        States: request.States,
        RepositoryNames: request.RepositoryNames,
        Type: request.Type,
        MaxResults: request.MaxResults,
        NextToken: request.NextToken,
      },
      options,
    });
  }

  /** Lists recommendation feedback for a code review. */
  listRecommendationFeedback(
    codeReviewArn: Arn,
    request: ListRecommendationFeedbackRequest = {},
    options?: RequestOptions
  ): Promise<ListRecommendationFeedbackResponse> {
    return this.request<ListRecommendationFeedbackResponse>(
      "ListRecommendationFeedback",
      "GET",
      "/feedback/{CodeReviewArn}/RecommendationFeedback",
      {
        pathParams: { CodeReviewArn: codeReviewArn },
        query: {
          NextToken: request.NextToken,
          MaxResults: request.MaxResults,
          UserIds: request.UserIds,
          RecommendationIds: request.RecommendationIds,
        },
        options,
      }
    );
  }

  /** Lists all recommendations for a completed code review. */
  listRecommendations(
    codeReviewArn: Arn,
    request: ListRecommendationsRequest = {},
    options?: RequestOptions
  ): Promise<ListRecommendationsResponse> {
    return this.request<ListRecommendationsResponse>(
      "ListRecommendations",
      "GET",
      "/codereviews/{CodeReviewArn}/Recommendations",
      {
        pathParams: { CodeReviewArn: codeReviewArn },
        query: { NextToken: request.NextToken, MaxResults: request.MaxResults },
        options,
      }
    );
  }

  /** Lists the tags of a repository association. */
  listTagsForResource(
    resourceArn: Arn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      "/tags/{resourceArn}",
      { pathParams: { resourceArn }, options }
    );
  }

  /** Adds tags to a repository association. */
  tagResource(
    resourceArn: Arn,
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("TagResource", "POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      options,
    });
  }

  /** Stores feedback for a recommendation, overwriting previous feedback. */
  putRecommendationFeedback(
    body: PutRecommendationFeedbackRequest,
    options?: RequestOptions
  ): Promise<PutRecommendationFeedbackResponse> {
    return this.request<PutRecommendationFeedbackResponse>(
      "PutRecommendationFeedback",
      "PUT",
      "/feedback",
      { body, options }
    );
  }

  /** Removes tags from a repository association. */
  untagResource(
    resourceArn: Arn,
    tagKeys: TagKey[],
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "DELETE",
      "/tags/{resourceArn}#tagKeys",
      { pathParams: { resourceArn }, query: { tagKeys }, options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: CodeGuruReviewerClientConfig = {}
): CodeGuruReviewerClient {
  return new CodeGuruReviewerClient(config);
}
