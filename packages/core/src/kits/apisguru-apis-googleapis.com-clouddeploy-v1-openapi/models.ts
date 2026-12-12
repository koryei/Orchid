/**
 * Google Cloud Deploy resource models, request bodies, response envelopes and
 * per-operation query parameter bags.
 */
import type { GlobalQuery, Page, Operation, Location } from "./types";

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
