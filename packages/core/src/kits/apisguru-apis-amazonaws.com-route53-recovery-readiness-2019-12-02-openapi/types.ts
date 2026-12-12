/**
 * Request and response types of the AWS Route 53 Recovery Readiness SDK.
 */
import type {
  Cell,
  FetchLike,
  ListRulesOutput,
  Message,
  Readiness,
  ReadinessCheck,
  ReadinessCheckSummary,
  Recommendation,
  RecoveryGroup,
  Resource,
  ResourceResult,
  ResourceSet,
  RuleResult,
  Tags,
} from "./client-core";

export type { FetchLike, PathParam, QueryValue, ReadinessCheckSummary, Tags } from "./client-core";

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

/** Constructor options for the client. */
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
  /**
   * Extra hostnames trusted in addition to the AWS Recovery Readiness
   * endpoints, for private gateways or test doubles.
   */
  readonly allowedHosts?: readonly string[];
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
