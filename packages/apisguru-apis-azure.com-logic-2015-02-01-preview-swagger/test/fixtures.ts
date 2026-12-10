import type { Workflow, WorkflowListResult, WorkflowRun, WorkflowTrigger } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const WORKFLOW_NAME = "orchid-workflow";
export const ACCESS_KEY_NAME = "default";
export const RUN_NAME = "08585260000000000000000000000CU00";
export const ACTION_NAME = "Compose";
export const TRIGGER_NAME = "manual";
export const HISTORY_NAME = "08585260000000000000000000000CU01";
export const VERSION_ID = "08585260000000000000000000000CU02";

export const LOGIC = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic";
export const WF_TEMPLATE = `${LOGIC}/workflows/{workflowName}`;

export const SUB_PATH = `/subscriptions/${SUB_ID}`;
export const WF_PATH = `${SUB_PATH}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Logic/workflows/${WORKFLOW_NAME}`;
export const RUN_PATH = `${WF_PATH}/runs/${RUN_NAME}`;
export const TRIGGER_PATH = `${WF_PATH}/triggers/${TRIGGER_NAME}`;

export const WORKFLOW: Workflow = {
  id: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Logic/workflows/${WORKFLOW_NAME}`,
  name: WORKFLOW_NAME,
  type: "Microsoft.Logic/workflows",
  location: "westus",
  tags: { env: "test" },
  properties: {
    state: "Enabled",
    version: "1.0",
    provisioningState: "Succeeded",
    definition: { $schema: "https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#" },
  },
};

export const WORKFLOW_LIST: WorkflowListResult = {
  value: [WORKFLOW],
  nextLink: "https://management.azure.com/next-page",
};

export const WORKFLOW_RUN: WorkflowRun = {
  id: `${WF_PATH}/runs/${RUN_NAME}`,
  name: RUN_NAME,
  type: "Microsoft.Logic/workflows/runs",
  properties: {
    status: "Succeeded",
    code: "OK",
    correlationId: "corr-1",
    startTime: "2024-01-01T00:00:00Z",
    endTime: "2024-01-01T00:00:05Z",
  },
};

export const WORKFLOW_TRIGGER: WorkflowTrigger = {
  id: TRIGGER_PATH,
  name: TRIGGER_NAME,
  type: "Microsoft.Logic/workflows/triggers",
  properties: {
    state: "Enabled",
    status: "Running",
    recurrence: { frequency: "Hour", interval: 1, timeZone: "UTC" },
  },
};
