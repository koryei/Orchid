/**
 * The operation table of the Azure Migrate V2 SDK.
 *
 * Every OpenAPI operation is one row: HTTP method, path template, operation id,
 * generated method name and argument layout. The typed methods, the endpoint
 * manifest and the MCP tool catalogue are all derived from this table.
 */
import type { EndpointSpec } from "./options";

/** Argument layout of a generated method. */
export const OPTIONS_ONLY = 0;
export const PARAMS_ONLY = 1;
export const PARAMS_AND_BODY = 2;

/** One dispatch row: method, path template, operationId, method name, arity. */
export type Row = readonly [method: string, path: string, operationId: string, name: string, kind: number];

const ROOT = "/subscriptions/{subscriptionId}";
const PROVIDER = "/providers/Microsoft.Migrate/assessmentProjects";
const RG = `${ROOT}/resourceGroups/{resourceGroupName}${PROVIDER}`;
const LRG = `${ROOT}/resourcegroups/{resourceGroupName}${PROVIDER}`;
const PJ = `${RG}/{projectName}`;
const LPJ = `${LRG}/{projectName}`;
const GRP = `${PJ}/groups/{groupName}`;
const ASM = `${GRP}/assessments/{assessmentName}`;
const HVC = `${PJ}/hypervcollectors/{hyperVCollectorName}`;
const VMC = `${PJ}/vmwarecollectors/{vmWareCollectorName}`;

/** 100% of the operations defined in the OpenAPI document, one row each. */
export const ROWS: readonly Row[] = [
  ["GET", "/providers/Microsoft.Migrate/operations", "Operations_List", "listOperations", OPTIONS_ONLY],
  ["GET", `${ROOT}${PROVIDER}`, "Projects_ListBySubscription", "listProjectsBySubscription", OPTIONS_ONLY],
  ["GET", `${PJ}/assessments`, "Assessments_ListByProject", "listAssessmentsByProject", PARAMS_ONLY],
  ["GET", `${PJ}/groups`, "Groups_ListByProject", "listGroups", PARAMS_ONLY],
  ["DELETE", GRP, "Groups_Delete", "deleteGroup", PARAMS_ONLY],
  ["GET", GRP, "Groups_Get", "getGroup", PARAMS_ONLY],
  ["PUT", GRP, "Groups_Create", "createGroup", PARAMS_AND_BODY],
  ["GET", `${GRP}/assessments`, "Assessments_ListByGroup", "listAssessmentsByGroup", PARAMS_ONLY],
  ["DELETE", ASM, "Assessments_Delete", "deleteAssessment", PARAMS_ONLY],
  ["GET", ASM, "Assessments_Get", "getAssessment", PARAMS_ONLY],
  ["PUT", ASM, "Assessments_Create", "createAssessment", PARAMS_AND_BODY],
  ["GET", `${ASM}/assessedMachines`, "AssessedMachines_ListByAssessment", "listAssessedMachines", PARAMS_ONLY],
  ["GET", `${ASM}/assessedMachines/{assessedMachineName}`, "AssessedMachines_Get", "getAssessedMachine", PARAMS_ONLY],
  ["POST", `${ASM}/downloadUrl`, "Assessments_GetReportDownloadUrl", "getAssessmentReportDownloadUrl", PARAMS_ONLY],
  ["POST", `${GRP}/updateMachines`, "Groups_UpdateMachines", "updateGroupMachines", PARAMS_AND_BODY],
  ["GET", `${PJ}/hypervcollectors`, "HyperVCollectors_ListByProject", "listHyperVCollectors", PARAMS_ONLY],
  ["DELETE", HVC, "HyperVCollectors_Delete", "deleteHyperVCollector", PARAMS_ONLY],
  ["GET", HVC, "HyperVCollectors_Get", "getHyperVCollector", PARAMS_ONLY],
  ["PUT", HVC, "HyperVCollectors_Create", "createHyperVCollector", PARAMS_AND_BODY],
  ["GET", `${PJ}/machines`, "Machines_ListByProject", "listMachines", PARAMS_ONLY],
  ["GET", `${PJ}/machines/{machineName}`, "Machines_Get", "getMachine", PARAMS_ONLY],
  ["GET", `${PJ}/vmwarecollectors`, "VMwareCollectors_ListByProject", "listVMwareCollectors", PARAMS_ONLY],
  ["DELETE", VMC, "VMwareCollectors_Delete", "deleteVMwareCollector", PARAMS_ONLY],
  ["GET", VMC, "VMwareCollectors_Get", "getVMwareCollector", PARAMS_ONLY],
  ["PUT", VMC, "VMwareCollectors_Create", "createVMwareCollector", PARAMS_AND_BODY],
  ["GET", LRG, "Projects_List", "listProjects", PARAMS_ONLY],
  ["DELETE", LPJ, "Projects_Delete", "deleteProject", PARAMS_ONLY],
  ["GET", LPJ, "Projects_Get", "getProject", PARAMS_ONLY],
  ["PATCH", LPJ, "Projects_Update", "updateProject", PARAMS_AND_BODY],
  ["PUT", LPJ, "Projects_Create", "createProject", PARAMS_AND_BODY],
  ["GET", `${LPJ}/assessmentOptions`, "Project_AssessmentOptionsList", "listAssessmentOptions", PARAMS_ONLY],
  ["GET", `${LPJ}/assessmentOptions/{assessmentOptionsName}`, "Project_AssessmentOptions", "getAssessmentOptions", PARAMS_ONLY],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
