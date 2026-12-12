/**
 * Endpoint manifest of the Azure Data Factory management API
 * (`2017-09-01-preview`): one compact row per OpenAPI operation, expanded into
 * `SDK_ENDPOINTS` so the SDK and the MCP server cannot drift.
 */
import type { EndpointSpec } from "./types";

/* Resource paths, kept as constants so rows stay short and typo-free. */
const OPERATIONS = "/providers/Microsoft.DataFactory/operations";
const FACTORIES_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/factories";
const CONFIGURE_REPO =
  "/subscriptions/{subscriptionId}/providers/Microsoft.DataFactory/locations/{locationId}/configureFactoryRepo";
const FACTORIES_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataFactory/factories";
const FACTORY = `${FACTORIES_RG}/{factoryName}`;
const CANCEL_RUN = `${FACTORY}/cancelpipelinerun/{runId}`;
const DATASETS = `${FACTORY}/datasets`;
const DATASET = `${DATASETS}/{datasetName}`;
const INTEGRATION_RUNTIMES = `${FACTORY}/integrationRuntimes`;
const INTEGRATION_RUNTIME = `${INTEGRATION_RUNTIMES}/{integrationRuntimeName}`;
const IR_CONNECTION_INFO = `${INTEGRATION_RUNTIME}/getConnectionInfo`;
const IR_STATUS = `${INTEGRATION_RUNTIME}/getStatus`;
const IR_AUTH_KEYS = `${INTEGRATION_RUNTIME}/listAuthKeys`;
const IR_MONITORING = `${INTEGRATION_RUNTIME}/monitoringData`;
const IR_NODE = `${INTEGRATION_RUNTIME}/nodes/{nodeName}`;
const IR_NODE_IP = `${IR_NODE}/ipAddress`;
const IR_REGENERATE_KEY = `${INTEGRATION_RUNTIME}/regenerateAuthKey`;
const IR_REMOVE_NODE = `${INTEGRATION_RUNTIME}/removeNode`;
const IR_START = `${INTEGRATION_RUNTIME}/start`;
const IR_STOP = `${INTEGRATION_RUNTIME}/stop`;
const IR_SYNC = `${INTEGRATION_RUNTIME}/syncCredentials`;
const IR_UPGRADE = `${INTEGRATION_RUNTIME}/upgrade`;
const LINKED_SERVICES = `${FACTORY}/linkedservices`;
const LINKED_SERVICE = `${LINKED_SERVICES}/{linkedServiceName}`;
const PIPELINE_RUNS = `${FACTORY}/pipelineruns`;
const PIPELINE_RUN = `${PIPELINE_RUNS}/{runId}`;
const ACTIVITY_RUNS = `${PIPELINE_RUN}/activityruns`;
const PIPELINES = `${FACTORY}/pipelines`;
const PIPELINE = `${PIPELINES}/{pipelineName}`;
const PIPELINE_CREATE_RUN = `${PIPELINE}/createRun`;
const TRIGGERS = `${FACTORY}/triggers`;
const TRIGGER = `${TRIGGERS}/{triggerName}`;
const TRIGGER_START = `${TRIGGER}/start`;
const TRIGGER_STOP = `${TRIGGER}/stop`;
const TRIGGER_RUNS = `${TRIGGER}/triggerruns`;

/** One row of the manifest: `[method, path, operationId]`. */
type Row = readonly [method: string, path: string, operationId: string];

const ROWS: readonly Row[] = [
  ["GET", OPERATIONS, "Operations_List"],
  ["GET", FACTORIES_SUB, "Factories_List"],
  ["POST", CONFIGURE_REPO, "Factories_ConfigureFactoryRepo"],
  ["GET", FACTORIES_RG, "Factories_ListByResourceGroup"],
  ["DELETE", FACTORY, "Factories_Delete"],
  ["GET", FACTORY, "Factories_Get"],
  ["PATCH", FACTORY, "Factories_Update"],
  ["PUT", FACTORY, "Factories_CreateOrUpdate"],
  ["POST", CANCEL_RUN, "Factories_CancelPipelineRun"],
  ["GET", DATASETS, "Datasets_ListByFactory"],
  ["DELETE", DATASET, "Datasets_Delete"],
  ["GET", DATASET, "Datasets_Get"],
  ["PUT", DATASET, "Datasets_CreateOrUpdate"],
  ["GET", INTEGRATION_RUNTIMES, "IntegrationRuntimes_ListByFactory"],
  ["DELETE", INTEGRATION_RUNTIME, "IntegrationRuntimes_Delete"],
  ["GET", INTEGRATION_RUNTIME, "IntegrationRuntimes_Get"],
  ["PATCH", INTEGRATION_RUNTIME, "IntegrationRuntimes_Update"],
  ["PUT", INTEGRATION_RUNTIME, "IntegrationRuntimes_CreateOrUpdate"],
  ["POST", IR_CONNECTION_INFO, "IntegrationRuntimes_GetConnectionInfo"],
  ["POST", IR_STATUS, "IntegrationRuntimes_GetStatus"],
  ["POST", IR_AUTH_KEYS, "IntegrationRuntimes_ListAuthKeys"],
  ["POST", IR_MONITORING, "IntegrationRuntimes_GetMonitoringData"],
  ["DELETE", IR_NODE, "IntegrationRuntimeNodes_Delete"],
  ["PATCH", IR_NODE, "IntegrationRuntimeNodes_Update"],
  ["POST", IR_NODE_IP, "IntegrationRuntimeNodes_GetIpAddress"],
  ["POST", IR_REGENERATE_KEY, "IntegrationRuntimes_RegenerateAuthKey"],
  ["POST", IR_REMOVE_NODE, "IntegrationRuntimes_RemoveNode"],
  ["POST", IR_START, "IntegrationRuntimes_Start"],
  ["POST", IR_STOP, "IntegrationRuntimes_Stop"],
  ["POST", IR_SYNC, "IntegrationRuntimes_SyncCredentials"],
  ["POST", IR_UPGRADE, "IntegrationRuntimes_Upgrade"],
  ["GET", LINKED_SERVICES, "LinkedServices_ListByFactory"],
  ["DELETE", LINKED_SERVICE, "LinkedServices_Delete"],
  ["GET", LINKED_SERVICE, "LinkedServices_Get"],
  ["PUT", LINKED_SERVICE, "LinkedServices_CreateOrUpdate"],
  ["POST", PIPELINE_RUNS, "PipelineRuns_QueryByFactory"],
  ["GET", PIPELINE_RUN, "PipelineRuns_Get"],
  ["GET", ACTIVITY_RUNS, "ActivityRuns_ListByPipelineRun"],
  ["GET", PIPELINES, "Pipelines_ListByFactory"],
  ["DELETE", PIPELINE, "Pipelines_Delete"],
  ["GET", PIPELINE, "Pipelines_Get"],
  ["PUT", PIPELINE, "Pipelines_CreateOrUpdate"],
  ["POST", PIPELINE_CREATE_RUN, "Pipelines_CreateRun"],
  ["GET", TRIGGERS, "Triggers_ListByFactory"],
  ["DELETE", TRIGGER, "Triggers_Delete"],
  ["GET", TRIGGER, "Triggers_Get"],
  ["PUT", TRIGGER, "Triggers_CreateOrUpdate"],
  ["POST", TRIGGER_START, "Triggers_Start"],
  ["POST", TRIGGER_STOP, "Triggers_Stop"],
  ["GET", TRIGGER_RUNS, "Triggers_ListRuns"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Manifest indexed by operation id, used for O(1) dispatch. */
export const ENDPOINT_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Operation ids that take a request body, in the OpenAPI document's shape. */
export const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "Factories_ConfigureFactoryRepo",
  "Factories_Update",
  "Factories_CreateOrUpdate",
  "Datasets_CreateOrUpdate",
  "IntegrationRuntimes_Update",
  "IntegrationRuntimes_CreateOrUpdate",
  "IntegrationRuntimeNodes_Update",
  "IntegrationRuntimes_RegenerateAuthKey",
  "IntegrationRuntimes_RemoveNode",
  "LinkedServices_CreateOrUpdate",
  "PipelineRuns_QueryByFactory",
  "Pipelines_CreateOrUpdate",
  "Pipelines_CreateRun",
  "Triggers_CreateOrUpdate",
]);

/** Operations that accept the conditional `If-Match` header. */
export const IF_MATCH_OPERATIONS: ReadonlySet<string> = new Set([
  "Datasets_CreateOrUpdate",
  "IntegrationRuntimes_CreateOrUpdate",
  "LinkedServices_CreateOrUpdate",
  "Pipelines_CreateOrUpdate",
  "Triggers_CreateOrUpdate",
]);
