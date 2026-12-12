/**
 * Typed method surface of the Cloud Deploy client.
 *
 * The transport lives in `@factory/core`; this file only declares the call
 * shape of every operation and installs the implementations on the client
 * prototype from the endpoint table, so each operation is described once.
 */
import {
  CloudDeployClient,
  installRouteMethods,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/transport";
import { toEndpointSpecs } from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/routes";
import type {
  ClientOptions,
  Empty,
  Operation,
  PageQuery,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/types";
import type {
  Automation,
  CustomTargetType,
  DeliveryPipeline,
  ListAutomationRunsResponse,
  ListAutomationsResponse,
  ListCustomTargetTypesResponse,
  ListDeliveryPipelinesResponse,
  ListJobRunsResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListReleasesResponse,
  ListRolloutsResponse,
  ListTargetsResponse,
  Policy,
  Release,
  Rollout,
  Target,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/models";
import type {
  AbandonReleaseRequest,
  AbandonReleaseResponse,
  AdvanceRolloutRequest,
  AdvanceRolloutResponse,
  ApproveRolloutRequest,
  ApproveRolloutResponse,
  CancelOperationRequest,
  CreateAutomationQuery,
  CreateCustomTargetTypeQuery,
  CreateDeliveryPipelineQuery,
  CreateReleaseQuery,
  CreateRolloutQuery,
  CreateTargetQuery,
  DeleteTargetQuery,
  GetIamPolicyQuery,
  IgnoreJobRequest,
  IgnoreJobResponse,
  PatchTargetQuery,
  RetryJobRequest,
  RetryJobResponse,
  RollbackTargetRequest,
  RollbackTargetResponse,
  SetIamPolicyRequest,
  TerminateJobRunRequest,
  TerminateJobRunResponse,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/models";
import { ENDPOINT_ROWS } from "./endpoints";

/** Call shape of an operation identified only by its path parameter. */
type IdCall<R> = (id: string, options?: RequestOptions) => Promise<R>;
/** Call shape of an operation with optional query parameters. */
type QueryCall<Q, R> = (id: string, query?: Q, options?: RequestOptions) => Promise<R>;
/** Call shape of an operation with a request body. */
type BodyCall<B, R> = (id: string, body: B, options?: RequestOptions) => Promise<R>;
/** Call shape of an operation with a request body and query parameters. */
type BodyQueryCall<B, Q, R> = (id: string, body: B, query?: Q, options?: RequestOptions) => Promise<R>;

/** Every operation of the Cloud Deploy API as a typed method. */
export interface OrchidClient extends CloudDeployClient {
  deleteTarget: QueryCall<DeleteTargetQuery, Operation>;
  getTarget: IdCall<Target>;
  patchTarget: BodyQueryCall<Target, PatchTargetQuery, Operation>;
  listLocations: QueryCall<PageQuery, ListLocationsResponse>;
  listOperations: QueryCall<PageQuery, ListOperationsResponse>;
  abandonRelease: BodyCall<AbandonReleaseRequest, AbandonReleaseResponse>;
  advanceRollout: BodyCall<AdvanceRolloutRequest, AdvanceRolloutResponse>;
  approveRollout: BodyCall<ApproveRolloutRequest, ApproveRolloutResponse>;
  cancelOperation: BodyCall<CancelOperationRequest, Empty>;
  rollbackTarget: BodyCall<RollbackTargetRequest, RollbackTargetResponse>;
  terminateJobRun: BodyCall<TerminateJobRunRequest, TerminateJobRunResponse>;
  listAutomationRuns: QueryCall<PageQuery, ListAutomationRunsResponse>;
  listAutomations: QueryCall<PageQuery, ListAutomationsResponse>;
  createAutomation: BodyQueryCall<Automation, CreateAutomationQuery, Operation>;
  listCustomTargetTypes: QueryCall<PageQuery, ListCustomTargetTypesResponse>;
  createCustomTargetType: BodyQueryCall<CustomTargetType, CreateCustomTargetTypeQuery, Operation>;
  listDeliveryPipelines: QueryCall<PageQuery, ListDeliveryPipelinesResponse>;
  createDeliveryPipeline: BodyQueryCall<DeliveryPipeline, CreateDeliveryPipelineQuery, Operation>;
  listJobRuns: QueryCall<PageQuery, ListJobRunsResponse>;
  listReleases: QueryCall<PageQuery, ListReleasesResponse>;
  createRelease: BodyQueryCall<Release, CreateReleaseQuery, Operation>;
  listRollouts: QueryCall<PageQuery, ListRolloutsResponse>;
  createRollout: BodyQueryCall<Rollout, CreateRolloutQuery, Operation>;
  listTargets: QueryCall<PageQuery, ListTargetsResponse>;
  createTarget: BodyQueryCall<Target, CreateTargetQuery, Operation>;
  getIamPolicy: QueryCall<GetIamPolicyQuery, Policy>;
  setIamPolicy: BodyCall<SetIamPolicyRequest, Policy>;
  testIamPermissions: BodyCall<TestIamPermissionsRequest, TestIamPermissionsResponse>;
  ignoreJob: BodyCall<IgnoreJobRequest, IgnoreJobResponse>;
  retryJob: BodyCall<RetryJobRequest, RetryJobResponse>;
}

installRouteMethods(
  CloudDeployClient.prototype as unknown as Record<string, (id: string, ...rest: unknown[]) => Promise<unknown>>,
  ENDPOINT_ROWS
);

/** Constructor of the Cloud Deploy client, typed with the full method surface. */
export const OrchidClient = CloudDeployClient as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = toEndpointSpecs(ENDPOINT_ROWS);
