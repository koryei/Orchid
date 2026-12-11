import type { EndpointRow } from "./types";

const WF = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/workflows/{workflowName}";

/** Workflow triggers, trigger histories, validation and workflow versions. */
export const PART_4: readonly EndpointRow[] = [
  ["GET", `${WF}/triggers`, "WorkflowTriggers_List"],
  ["GET", `${WF}/triggers/{triggerName}`, "WorkflowTriggers_Get"],
  ["GET", `${WF}/triggers/{triggerName}/histories`, "WorkflowTriggerHistories_List"],
  ["GET", `${WF}/triggers/{triggerName}/histories/{historyName}`, "WorkflowTriggerHistories_Get"],
  ["POST", `${WF}/triggers/{triggerName}/histories/{historyName}/resubmit`, "WorkflowTriggerHistories_Resubmit"],
  ["POST", `${WF}/triggers/{triggerName}/listCallbackUrl`, "WorkflowTriggers_ListCallbackUrl"],
  ["POST", `${WF}/triggers/{triggerName}/reset`, "WorkflowTriggers_Reset"],
  ["POST", `${WF}/triggers/{triggerName}/run`, "WorkflowTriggers_Run"],
  ["GET", `${WF}/triggers/{triggerName}/schemas/json`, "WorkflowTriggers_GetSchemaJson"],
  ["POST", `${WF}/triggers/{triggerName}/setState`, "WorkflowTriggers_SetState"],
  ["POST", `${WF}/validate`, "Workflows_ValidateByResourceGroup"],
  ["GET", `${WF}/versions`, "WorkflowVersions_List"],
  ["GET", `${WF}/versions/{versionId}`, "WorkflowVersions_Get"],
  ["POST", `${WF}/versions/{versionId}/triggers/{triggerName}/listCallbackUrl`, "WorkflowVersionTriggers_ListCallbackUrl"],
];
