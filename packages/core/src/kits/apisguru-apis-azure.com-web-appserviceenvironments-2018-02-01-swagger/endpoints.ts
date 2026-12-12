/**
 * The complete App Service Environments operation table.
 *
 * Every row is `[method, path, operationId]`. The SDK manifest and the MCP
 * tool catalogue are both derived from this single source of truth, so the two
 * surfaces can never drift apart.
 */
import type { EndpointSpec } from "./types";

/** Base path of an App Service Environment collection in a resource group. */
export const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments";

/** Base path of a single App Service Environment. */
export const ENVIRONMENT_BASE = `${RESOURCE_GROUP_BASE}/{name}`;

/** Base path of the default multi-role pool. */
export const MULTI_ROLE_BASE = `${ENVIRONMENT_BASE}/multiRolePools/default`;

/** Base path of one worker pool. */
export const WORKER_POOL_BASE = `${ENVIRONMENT_BASE}/workerPools/{workerPoolName}`;

/** Base path of the subscription-wide collection. */
export const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Web/hostingEnvironments";

type Row = readonly [method: string, path: string, operationId: string];

/** 100% of the operations defined in the OpenAPI document, one row each. */
const ROWS: readonly Row[] = [
  ["GET", SUBSCRIPTION_BASE, "AppServiceEnvironments_List"],
  ["GET", RESOURCE_GROUP_BASE, "AppServiceEnvironments_ListByResourceGroup"],
  ["DELETE", ENVIRONMENT_BASE, "AppServiceEnvironments_Delete"],
  ["GET", ENVIRONMENT_BASE, "AppServiceEnvironments_Get"],
  ["PATCH", ENVIRONMENT_BASE, "AppServiceEnvironments_Update"],
  ["PUT", ENVIRONMENT_BASE, "AppServiceEnvironments_CreateOrUpdate"],
  ["GET", `${ENVIRONMENT_BASE}/capacities/compute`, "AppServiceEnvironments_ListCapacities"],
  ["GET", `${ENVIRONMENT_BASE}/capacities/virtualip`, "AppServiceEnvironments_ListVips"],
  ["POST", `${ENVIRONMENT_BASE}/changeVirtualNetwork`, "AppServiceEnvironments_ChangeVnet"],
  ["GET", `${ENVIRONMENT_BASE}/diagnostics`, "AppServiceEnvironments_ListDiagnostics"],
  ["GET", `${ENVIRONMENT_BASE}/diagnostics/{diagnosticsName}`, "AppServiceEnvironments_GetDiagnosticsItem"],
  [
    "GET",
    `${ENVIRONMENT_BASE}/inboundNetworkDependenciesEndpoints`,
    "AppServiceEnvironments_GetInboundNetworkDependenciesEndpoints",
  ],
  ["GET", `${ENVIRONMENT_BASE}/metricdefinitions`, "AppServiceEnvironments_ListMetricDefinitions"],
  ["GET", `${ENVIRONMENT_BASE}/metrics`, "AppServiceEnvironments_ListMetrics"],
  ["GET", `${ENVIRONMENT_BASE}/multiRolePools`, "AppServiceEnvironments_ListMultiRolePools"],
  ["GET", MULTI_ROLE_BASE, "AppServiceEnvironments_GetMultiRolePool"],
  ["PATCH", MULTI_ROLE_BASE, "AppServiceEnvironments_UpdateMultiRolePool"],
  ["PUT", MULTI_ROLE_BASE, "AppServiceEnvironments_CreateOrUpdateMultiRolePool"],
  [
    "GET",
    `${MULTI_ROLE_BASE}/instances/{instance}/metricdefinitions`,
    "AppServiceEnvironments_ListMultiRolePoolInstanceMetricDefinitions",
  ],
  [
    "GET",
    `${MULTI_ROLE_BASE}/instances/{instance}/metrics`,
    "AppServiceEnvironments_ListMultiRolePoolInstanceMetrics",
  ],
  ["GET", `${MULTI_ROLE_BASE}/metricdefinitions`, "AppServiceEnvironments_ListMultiRoleMetricDefinitions"],
  ["GET", `${MULTI_ROLE_BASE}/metrics`, "AppServiceEnvironments_ListMultiRoleMetrics"],
  ["GET", `${MULTI_ROLE_BASE}/skus`, "AppServiceEnvironments_ListMultiRolePoolSkus"],
  ["GET", `${MULTI_ROLE_BASE}/usages`, "AppServiceEnvironments_ListMultiRoleUsages"],
  ["GET", `${ENVIRONMENT_BASE}/operations`, "AppServiceEnvironments_ListOperations"],
  [
    "GET",
    `${ENVIRONMENT_BASE}/outboundNetworkDependenciesEndpoints`,
    "AppServiceEnvironments_GetOutboundNetworkDependenciesEndpoints",
  ],
  ["POST", `${ENVIRONMENT_BASE}/reboot`, "AppServiceEnvironments_Reboot"],
  ["POST", `${ENVIRONMENT_BASE}/resume`, "AppServiceEnvironments_Resume"],
  ["GET", `${ENVIRONMENT_BASE}/serverfarms`, "AppServiceEnvironments_ListAppServicePlans"],
  ["GET", `${ENVIRONMENT_BASE}/sites`, "AppServiceEnvironments_ListWebApps"],
  ["POST", `${ENVIRONMENT_BASE}/suspend`, "AppServiceEnvironments_Suspend"],
  ["GET", `${ENVIRONMENT_BASE}/usages`, "AppServiceEnvironments_ListUsages"],
  ["GET", `${ENVIRONMENT_BASE}/workerPools`, "AppServiceEnvironments_ListWorkerPools"],
  ["GET", WORKER_POOL_BASE, "AppServiceEnvironments_GetWorkerPool"],
  ["PATCH", WORKER_POOL_BASE, "AppServiceEnvironments_UpdateWorkerPool"],
  ["PUT", WORKER_POOL_BASE, "AppServiceEnvironments_CreateOrUpdateWorkerPool"],
  [
    "GET",
    `${WORKER_POOL_BASE}/instances/{instance}/metricdefinitions`,
    "AppServiceEnvironments_ListWorkerPoolInstanceMetricDefinitions",
  ],
  [
    "GET",
    `${WORKER_POOL_BASE}/instances/{instance}/metrics`,
    "AppServiceEnvironments_ListWorkerPoolInstanceMetrics",
  ],
  ["GET", `${WORKER_POOL_BASE}/metricdefinitions`, "AppServiceEnvironments_ListWebWorkerMetricDefinitions"],
  ["GET", `${WORKER_POOL_BASE}/metrics`, "AppServiceEnvironments_ListWebWorkerMetrics"],
  ["GET", `${WORKER_POOL_BASE}/skus`, "AppServiceEnvironments_ListWorkerPoolSkus"],
  ["GET", `${WORKER_POOL_BASE}/usages`, "AppServiceEnvironments_ListWebWorkerUsages"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const ENVIRONMENT_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Path parameter names of a template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}
