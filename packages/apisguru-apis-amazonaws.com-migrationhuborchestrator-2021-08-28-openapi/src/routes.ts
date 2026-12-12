/**
 * The endpoint table of AWS Migration Hub Orchestrator (2021-08-28).
 *
 * Every OpenAPI operation is one short row, so the SDK manifest, the typed
 * methods, the MCP tool schemas and the tool handlers are all derived from
 * this table instead of being written out per endpoint.
 */
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/transport";

/** One operation: method, templated path, operation id, flags and fields. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** `q` accepts an optional query object, `b` accepts a JSON body. */
  readonly flags: string;
  /** Declared input fields; a leading `!` marks a required one. */
  readonly fields: readonly string[];
}

const WORKFLOW = "/migrationworkflow/{id}";
const STEP = "/workflowstep/{id}";
const STEP_GROUP = "/workflowstepgroup/{id}";
const TAGS = "/tags/{resourceArn}";

/** Every operation: `[method, path, operationId, flags, declared fields]`. */
export const ROUTE_ROWS = [
  ["POST", "/migrationworkflow/", "CreateWorkflow", "b", "!name,!templateId,!applicationConfigurationId,!inputParameters,description,stepTargets,tags"],
  ["POST", "/workflowstep", "CreateWorkflowStep", "b", "!name,!stepGroupId,!workflowId,!stepActionType,description,workflowStepAutomationConfiguration,stepTarget,outputs,previous,next"],
  ["POST", "/workflowstepgroups", "CreateWorkflowStepGroup", "b", "!workflowId,!name,description,next,previous"],
  ["DELETE", WORKFLOW, "DeleteWorkflow", "", ""],
  ["GET", WORKFLOW, "GetWorkflow", "", ""],
  ["POST", WORKFLOW, "UpdateWorkflow", "b", "name,description,inputParameters,stepTargets"],
  ["DELETE", `${STEP}#stepGroupId&workflowId`, "DeleteWorkflowStep", "", ""],
  ["DELETE", `${STEP_GROUP}#workflowId`, "DeleteWorkflowStepGroup", "", ""],
  ["GET", `${STEP_GROUP}#workflowId`, "GetWorkflowStepGroup", "", ""],
  ["POST", `${STEP_GROUP}#workflowId`, "UpdateWorkflowStepGroup", "b", "name,description,next,previous"],
  ["GET", "/migrationworkflowtemplate/{id}", "GetTemplate", "", ""],
  ["GET", "/templatestep/{id}#templateId&stepGroupId", "GetTemplateStep", "", ""],
  ["GET", "/templates/{templateId}/stepgroups/{id}", "GetTemplateStepGroup", "", ""],
  ["GET", `${STEP}#workflowId&stepGroupId`, "GetWorkflowStep", "", ""],
  ["GET", "/plugins", "ListPlugins", "q", "maxResults,nextToken"],
  ["GET", TAGS, "ListTagsForResource", "", ""],
  ["POST", TAGS, "TagResource", "b", "!tags"],
  ["GET", "/templatestepgroups/{templateId}", "ListTemplateStepGroups", "q", "maxResults,nextToken"],
  ["GET", "/templatesteps#templateId&stepGroupId", "ListTemplateSteps", "q", "maxResults,nextToken"],
  ["GET", "/migrationworkflowtemplates", "ListTemplates", "q", "maxResults,nextToken,name"],
  ["GET", "/workflowstepgroups#workflowId", "ListWorkflowStepGroups", "q", "nextToken,maxResults"],
  ["GET", "/workflow/{workflowId}/workflowstepgroups/{stepGroupId}/workflowsteps", "ListWorkflowSteps", "q", "nextToken,maxResults"],
  ["GET", "/migrationworkflows", "ListWorkflows", "q", "maxResults,nextToken,templateId,adsApplicationConfigurationName,status,name"],
  ["POST", "/retryworkflowstep/{id}#workflowId&stepGroupId", "RetryWorkflowStep", "", ""],
  ["POST", "/migrationworkflow/{id}/start", "StartWorkflow", "", ""],
  ["POST", "/migrationworkflow/{id}/stop", "StopWorkflow", "", ""],
  ["DELETE", `${TAGS}#tagKeys`, "UntagResource", "", ""],
  ["POST", STEP, "UpdateWorkflowStep", "b", "!stepGroupId,!workflowId,name,description,stepActionType,workflowStepAutomationConfiguration,stepTarget,outputs,previous,next,status"],
] as const;

/** The endpoint table as typed routes. */
export const ROUTES: readonly Route[] = ROUTE_ROWS.map(
  ([method, path, operationId, flags, fields]) => ({
    method,
    path,
    operationId,
    flags,
    fields: fields.length === 0 ? [] : fields.split(","),
  })
);

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** The operation id of one endpoint-table row. */
export type OperationId = (typeof ROUTE_ROWS)[number][2];

/** `GetWorkflow` becomes `getWorkflow`, the SDK method naming convention. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** `GetWorkflow` becomes `Get workflow`, used in tool descriptions. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
