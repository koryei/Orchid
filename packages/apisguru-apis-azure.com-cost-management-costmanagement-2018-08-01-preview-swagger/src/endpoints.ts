/**
 * Table-driven description of every Azure Cost Management operation.
 *
 * Each row is `[method, pathTemplate, operationId]`; the path template uses
 * `{parameter}` placeholders filled from the call scope, and the calling
 * convention is derived from the verb and the last path segment by
 * {@link kindOf}. The SDK method name is derived from the operationId, so
 * nothing is stored twice.
 */

const C = "providers/Microsoft.CostManagement";
const B = "/providers/Microsoft.Billing/billingAccounts/{billingAccountId}";
const BD = `${B}/departments/{departmentId}`;
const D = "/providers/Microsoft.Billing/departments/{departmentId}";
const E = `${B}/enrollmentAccounts/{enrollmentAccountId}`;
const S = "/subscriptions/{subscriptionId}";
const R = `${S}/resourceGroups/{resourceGroupName}`;
const G = `${S}/resourcegroups/{resourceGroupName}`;
const M = "/providers/Microsoft.Management/managementGroups/{managementGroupId}";

const AL = `/${C}/alerts`;
const ALI = `${AL}/{alertId}`;
const ALU = `${ALI}/updateStatus`;
const ALM = `${ALI}/UpdateStatus`;
const RP = `/${C}/reports`;
const RPN = `${RP}/{reportName}`;
const DM = `/${C}/dimensions`;
const CN = `/${C}/connectors`;
const CNN = `${CN}/{connectorName}`;
const QY = `/${C}/Query`;

/** 100% of the operations defined in the OpenAPI document. */
export const ROWS = [
  ["GET", `${BD}${AL}`, "Alerts_ListByDepartment"],
  ["GET", `${BD}${ALI}`, "Alerts_GetByDepartment"],
  ["PATCH", `${BD}${ALU}`, "Alerts_UpdateDepartmentsAlertStatus"],
  ["GET", `${E}${AL}`, "Alerts_ListByAccount"],
  ["GET", `${E}${ALI}`, "Alerts_GetByAccount"],
  ["PATCH", `${E}${ALU}`, "Alerts_UpdateEnrollmentAccountAlertStatus"],
  ["POST", `${B}${QY}`, "QueryBillingAccount"],
  ["GET", `${B}${AL}`, "Alerts_ListByEnrollment"],
  ["GET", `${B}${ALI}`, "Alerts_GetByEnrollment"],
  ["PATCH", `${B}${ALU}`, "Alerts_UpdateBillingAccountAlertStatus"],
  ["GET", `${B}${DM}`, "BillingAccountDimensions_List"],
  ["GET", `${B}${RP}`, "Reports_ListByBillingAccount"],
  ["DELETE", `${B}${RPN}`, "Reports_DeleteByBillingAccount"],
  ["GET", `${B}${RPN}`, "Reports_GetByBillingAccount"],
  ["PUT", `${B}${RPN}`, "Reports_CreateOrUpdateByBillingAccount"],
  ["POST", `${B}${RPN}/run`, "Reports_ExecuteByBillingAccount"],
  ["GET", `${B}${RPN}/runHistory`, "Reports_GetExecutionHistoryByBillingAccount"],
  ["GET", `${D}${RP}`, "Reports_ListByDepartment"],
  ["DELETE", `${D}${RPN}`, "Reports_DeleteByDepartment"],
  ["GET", `${D}${RPN}`, "Reports_GetByDepartment"],
  ["PUT", `${D}${RPN}`, "Reports_CreateOrUpdateByDepartment"],
  ["POST", `${D}${RPN}/run`, "Reports_ExecuteByDepartment"],
  ["GET", `${D}${RPN}/runHistory`, "Reports_GetExecutionHistoryByDepartment"],
  ["GET", `/${C}/operations`, "Operations_List"],
  ["GET", `${M}${AL}`, "Alerts_ListByManagementGroups"],
  ["GET", `${M}${ALI}`, "Alerts_GetAlertByManagementGroups"],
  ["PATCH", `${M}${ALM}`, "Alerts_UpdateManagementGroupAlertStatus"],
  ["POST", `${S}${QY}`, "QuerySubscription"],
  ["GET", `${S}${AL}`, "Alerts_List"],
  ["GET", `${S}${ALI}`, "Alerts_GetBySubscription"],
  ["PATCH", `${S}${ALU}`, "Alerts_UpdateSubscriptionAlertStatus"],
  ["GET", `${S}${CN}`, "Connector_List"],
  ["GET", `${S}${DM}`, "SubscriptionDimensions_List"],
  ["GET", `${S}${RP}`, "Reports_List"],
  ["DELETE", `${S}${RPN}`, "Reports_Delete"],
  ["GET", `${S}${RPN}`, "Reports_Get"],
  ["PUT", `${S}${RPN}`, "Reports_CreateOrUpdate"],
  ["POST", `${S}${RPN}/run`, "Reports_Execute"],
  ["GET", `${S}${RPN}/runHistory`, "Reports_GetExecutionHistory"],
  ["GET", `${R}${AL}`, "Alerts_ListByResourceGroupName"],
  ["GET", `${R}${ALI}`, "Alerts_GetByResourceGroupName"],
  ["PATCH", `${R}${ALU}`, "Alerts_UpdateResourceGroupNameAlertStatus"],
  ["GET", `${R}${DM}`, "ResourceGroupDimensions_List"],
  ["GET", `${R}${RP}`, "Reports_ListByResourceGroupName"],
  ["DELETE", `${R}${RPN}`, "Reports_DeleteByResourceGroupName"],
  ["GET", `${R}${RPN}`, "Reports_GetByResourceGroupName"],
  ["PUT", `${R}${RPN}`, "Reports_CreateOrUpdateByResourceGroupName"],
  ["POST", `${R}${RPN}/run`, "Reports_ExecuteByResourceGroupName"],
  ["GET", `${R}${RPN}/runHistory`, "Reports_GetExecutionHistoryByResourceGroupName"],
  ["POST", `${G}${QY}`, "QueryResourceGroup"],
  ["GET", `${G}${CN}`, "Connector_ListByResourceGroupName"],
  ["DELETE", `${G}${CNN}`, "Connector_Delete"],
  ["GET", `${G}${CNN}`, "Connector_Get"],
  ["PATCH", `${G}${CNN}`, "Connector_Update"],
  ["PUT", `${G}${CNN}`, "Connector_CreateOrUpdate"],
] as const;

/** One row of the operation table. */
export type Row = (typeof ROWS)[number];

/** Keys that would let a caller reach an object prototype. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True when a key must never be copied into a request or a scope object. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * True when `text` is safe to embed as a single URL path segment.
 *
 * Rejects dot segments (`.`/`..`), both raw and percent-encoded separators
 * (`/`, `\`, `%2e`, `%2f`, `%5c`) and control characters, so a path parameter
 * can never escape its segment or normalise into a different endpoint.
 */
export function isSafePathSegment(text: string): boolean {
  if (!text) {
    return false;
  }
  if (text === "." || text === "..") {
    return false;
  }
  if (/[\\/]/.test(text)) {
    return false;
  }
  if (/[\u0000-\u001f\u007f]/.test(text)) {
    return false;
  }
  return !/%2e|%2f|%5c/i.test(text);
}

/**
 * Calling convention of a generated SDK method: `2` sends a JSON body,
 * `1` adds list parameters, `4` adds dimension parameters, `0` is plain.
 */
export function kindOf(method: string, path: string): number {
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    return 2;
  }
  const tail = path.slice(path.lastIndexOf("/") + 1);
  return tail === "alerts" ? 1 : tail === "dimensions" ? 4 : 0;
}

/** Fill every `{parameter}` placeholder of a path template from `scope`. */
export function fill(template: string, scope: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    if (isForbiddenKey(key)) {
      throw new Error(`Forbidden path parameter name: ${key}`);
    }
    const value = Object.hasOwn(scope, key) ? scope[key] : undefined;
    if (typeof value !== "string" && typeof value !== "number") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const text = String(value);
    if (!text) {
      throw new Error("Path parameter must not be empty");
    }
    if (/[\\/]/.test(text)) {
      throw new Error(`Path parameter must not contain a slash: ${text}`);
    }
    if (text === "." || text === "..") {
      throw new Error(`Path parameter must not be a dot segment: ${text}`);
    }
    if (/[\u0000-\u001f\u007f]/.test(text)) {
      throw new Error("Path parameter must not contain control characters");
    }
    if (/%2e|%2f|%5c/i.test(text)) {
      throw new Error(`Path parameter must not contain encoded separators: ${text}`);
    }
    return encodeURIComponent(text);
  });
}

/** SDK method name of an operationId: `Alerts_List` becomes `alertsList`. */
export function methodName(operationId: string): string {
  return operationId
    .replace(/_(\w)/g, (_match, char: string) => char.toUpperCase())
    .replace(/^./, (char) => char.toLowerCase());
}
