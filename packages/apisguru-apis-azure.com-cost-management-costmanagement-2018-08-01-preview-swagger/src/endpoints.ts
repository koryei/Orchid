/**
 * Table-driven description of every Azure Cost Management operation.
 *
 * Each row is `[method, pathTemplate, operationId, kind]` where the path
 * template uses `{parameter}` placeholders filled from the call scope. `kind`
 * selects the calling convention of the SDK method: `0` scope + options,
 * `1` scope + list params, `2` scope + body, `3` options only,
 * `4` scope + dimension params. The SDK method name is derived from the
 * operationId, so nothing is stored twice.
 */

const C = "/providers/Microsoft.CostManagement";
const B = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const BD = `${B}/departments/{departmentId}`;
const D = "/providers/Microsoft.Billing/departments/{departmentId}";
const E = `${B}/enrollmentAccounts/{enrollmentAccountId}`;
const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const G = `${S}/resourcegroups/{resourceGroupName}`;
const M = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";

/** Calling convention of a generated SDK method. */
export type OperationKind = 0 | 1 | 2 | 3 | 4;

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS = [
  ["GET", `${BD}${C}/alerts`, "Alerts_ListByDepartment", 1],
  ["GET", `${BD}${C}/alerts/{alertId}`, "Alerts_GetByDepartment", 0],
  ["PATCH", `${BD}${C}/alerts/{alertId}/updateStatus`, "Alerts_UpdateDepartmentsAlertStatus", 2],
  ["GET", `${E}${C}/alerts`, "Alerts_ListByAccount", 1],
  ["GET", `${E}${C}/alerts/{alertId}`, "Alerts_GetByAccount", 0],
  ["PATCH", `${E}${C}/alerts/{alertId}/updateStatus`, "Alerts_UpdateEnrollmentAccountAlertStatus", 2],
  ["POST", `${B}${C}/Query`, "QueryBillingAccount", 2],
  ["GET", `${B}${C}/alerts`, "Alerts_ListByEnrollment", 1],
  ["GET", `${B}${C}/alerts/{alertId}`, "Alerts_GetByEnrollment", 0],
  ["PATCH", `${B}${C}/alerts/{alertId}/updateStatus`, "Alerts_UpdateBillingAccountAlertStatus", 2],
  ["GET", `${B}${C}/dimensions`, "BillingAccountDimensions_List", 4],
  ["GET", `${B}${C}/reports`, "Reports_ListByBillingAccount", 0],
  ["DELETE", `${B}${C}/reports/{reportName}`, "Reports_DeleteByBillingAccount", 0],
  ["GET", `${B}${C}/reports/{reportName}`, "Reports_GetByBillingAccount", 0],
  ["PUT", `${B}${C}/reports/{reportName}`, "Reports_CreateOrUpdateByBillingAccount", 2],
  ["POST", `${B}${C}/reports/{reportName}/run`, "Reports_ExecuteByBillingAccount", 0],
  ["GET", `${B}${C}/reports/{reportName}/runHistory`, "Reports_GetExecutionHistoryByBillingAccount", 0],
  ["GET", `${D}${C}/reports`, "Reports_ListByDepartment", 0],
  ["DELETE", `${D}${C}/reports/{reportName}`, "Reports_DeleteByDepartment", 0],
  ["GET", `${D}${C}/reports/{reportName}`, "Reports_GetByDepartment", 0],
  ["PUT", `${D}${C}/reports/{reportName}`, "Reports_CreateOrUpdateByDepartment", 2],
  ["POST", `${D}${C}/reports/{reportName}/run`, "Reports_ExecuteByDepartment", 0],
  ["GET", `${D}${C}/reports/{reportName}/runHistory`, "Reports_GetExecutionHistoryByDepartment", 0],
  ["GET", `${C}/operations`, "Operations_List", 3],
  ["GET", `${M}${C}/alerts`, "Alerts_ListByManagementGroups", 1],
  ["GET", `${M}${C}/alerts/{alertId}`, "Alerts_GetAlertByManagementGroups", 0],
  ["PATCH", `${M}${C}/alerts/{alertId}/UpdateStatus`, "Alerts_UpdateManagementGroupAlertStatus", 2],
  ["POST", `${S}${C}/Query`, "QuerySubscription", 2],
  ["GET", `${S}${C}/alerts`, "Alerts_List", 1],
  ["GET", `${S}${C}/alerts/{alertId}`, "Alerts_GetBySubscription", 0],
  ["PATCH", `${S}${C}/alerts/{alertId}/updateStatus`, "Alerts_UpdateSubscriptionAlertStatus", 2],
  ["GET", `${S}${C}/connectors`, "Connector_List", 0],
  ["GET", `${S}${C}/dimensions`, "SubscriptionDimensions_List", 4],
  ["GET", `${S}${C}/reports`, "Reports_List", 0],
  ["DELETE", `${S}${C}/reports/{reportName}`, "Reports_Delete", 0],
  ["GET", `${S}${C}/reports/{reportName}`, "Reports_Get", 0],
  ["PUT", `${S}${C}/reports/{reportName}`, "Reports_CreateOrUpdate", 2],
  ["POST", `${S}${C}/reports/{reportName}/run`, "Reports_Execute", 0],
  ["GET", `${S}${C}/reports/{reportName}/runHistory`, "Reports_GetExecutionHistory", 0],
  ["GET", `${R}${C}/alerts`, "Alerts_ListByResourceGroupName", 1],
  ["GET", `${R}${C}/alerts/{alertId}`, "Alerts_GetByResourceGroupName", 0],
  ["PATCH", `${R}${C}/alerts/{alertId}/updateStatus`, "Alerts_UpdateResourceGroupNameAlertStatus", 2],
  ["GET", `${R}${C}/dimensions`, "ResourceGroupDimensions_List", 4],
  ["GET", `${R}${C}/reports`, "Reports_ListByResourceGroupName", 0],
  ["DELETE", `${R}${C}/reports/{reportName}`, "Reports_DeleteByResourceGroupName", 0],
  ["GET", `${R}${C}/reports/{reportName}`, "Reports_GetByResourceGroupName", 0],
  ["PUT", `${R}${C}/reports/{reportName}`, "Reports_CreateOrUpdateByResourceGroupName", 2],
  ["POST", `${R}${C}/reports/{reportName}/run`, "Reports_ExecuteByResourceGroupName", 0],
  ["GET", `${R}${C}/reports/{reportName}/runHistory`, "Reports_GetExecutionHistoryByResourceGroupName", 0],
  ["POST", `${G}${C}/Query`, "QueryResourceGroup", 2],
  ["GET", `${G}${C}/connectors`, "Connector_ListByResourceGroupName", 0],
  ["DELETE", `${G}${C}/connectors/{connectorName}`, "Connector_Delete", 0],
  ["GET", `${G}${C}/connectors/{connectorName}`, "Connector_Get", 0],
  ["PATCH", `${G}${C}/connectors/{connectorName}`, "Connector_Update", 2],
  ["PUT", `${G}${C}/connectors/{connectorName}`, "Connector_CreateOrUpdate", 2],
] as const;

/** One row of the operation table. */
export type Row = (typeof ROWS)[number];

/** Percent-encode one path segment, preventing path traversal via ids. */
export function seg(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\\/]/.test(value)) {
    throw new Error(`Path parameter must not contain a slash: ${value}`);
  }
  return encodeURIComponent(value);
}

/** Fill every `{parameter}` placeholder of a path template from `scope`. */
export function fill(template: string, scope: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = scope[key];
    return seg(typeof value === "string" ? value : `missing:${key}`);
  });
}

/** SDK method name of an operationId: `Alerts_List` becomes `alertsList`. */
export function methodName(operationId: string): string {
  return operationId
    .replace(/_(\w)/g, (_match, char: string) => char.toUpperCase())
    .replace(/^./, (char) => char.toLowerCase());
}
