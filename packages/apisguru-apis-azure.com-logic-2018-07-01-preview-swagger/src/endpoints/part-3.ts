import type { EndpointRow } from "./types";

const WF = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}";

/** Workflows, workflow runs and workflow run actions. */
export const PART_3: readonly EndpointRow[] = [
  ["DELETE", `${WF}`, "Workflows_Delete"],
  ["GET", `${WF}`, "Workflows_Get"],
  ["PATCH", `${WF}`, "Workflows_Update"],
  ["PUT", `${WF}`, "Workflows_CreateOrUpdate"],
  ["POST", `${WF}/disable`, "Workflows_Disable"],
  ["POST", `${WF}/enable`, "Workflows_Enable"],
  ["POST", `${WF}/generateUpgradedDefinition`, "Workflows_GenerateUpgradedDefinition"],
  ["POST", `${WF}/listCallbackUrl`, "Workflows_ListCallbackUrl"],
  ["POST", `${WF}/listSwagger`, "Workflows_ListSwagger"],
  ["POST", `${WF}/move`, "Workflows_Move"],
  ["POST", `${WF}/regenerateAccessKey`, "Workflows_RegenerateAccessKey"],
  ["GET", `${WF}/runs`, "WorkflowRuns_List"],
  ["DELETE", `${WF}/runs/{runName}`, "WorkflowRuns_Delete"],
  ["GET", `${WF}/runs/{runName}`, "WorkflowRuns_Get"],
  ["GET", `${WF}/runs/{runName}/actions`, "WorkflowRunActions_List"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}`, "WorkflowRunActions_Get"],
  ["POST", `${WF}/runs/{runName}/actions/{actionName}/listExpressionTraces`, "WorkflowRunActions_ListExpressionTraces"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/repetitions`, "WorkflowRunActionRepetitions_List"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/repetitions/{repetitionName}`, "WorkflowRunActionRepetitions_Get"],
  ["POST", `${WF}/runs/{runName}/actions/{actionName}/repetitions/{repetitionName}/listExpressionTraces`, "WorkflowRunActionRepetitions_ListExpressionTraces"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/repetitions/{repetitionName}/requestHistories`, "WorkflowRunActionRepetitionsRequestHistories_List"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/repetitions/{repetitionName}/requestHistories/{requestHistoryName}`, "WorkflowRunActionRepetitionsRequestHistories_Get"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/requestHistories`, "WorkflowRunActionRequestHistories_List"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/requestHistories/{requestHistoryName}`, "WorkflowRunActionRequestHistories_Get"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/scopeRepetitions`, "WorkflowRunActionScopeRepetitions_List"],
  ["GET", `${WF}/runs/{runName}/actions/{actionName}/scopeRepetitions/{repetitionName}`, "WorkflowRunActionScopeRepetitions_Get"],
  ["POST", `${WF}/runs/{runName}/cancel`, "WorkflowRuns_Cancel"],
  ["GET", `${WF}/runs/{runName}/operations/{operationId}`, "WorkflowRunOperations_Get"],
];
