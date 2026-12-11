/** Primitive type of an OpenAPI parameter. */
export type ParamType = "string" | "integer" | "boolean";

/** One path, query or header parameter of an operation. */
export interface ParamSpec {
  readonly name: string;
  readonly type: ParamType;
  readonly required: boolean;
}

/** A single OpenAPI operation of the API Management resource provider. */
export interface OperationSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly ParamSpec[];
  readonly query: readonly ParamSpec[];
  readonly headers: readonly ParamSpec[];
  readonly hasBody: boolean;
}

/** Union of every `operationId` in this API version. */
export type OperationId =
  | "ApiManagementOperations_List"
  | "ApiManagementServiceSkus_ListAvailableServiceSkus"
  | "ApiManagementService_Restore"
  | "ApiManagementService_Backup"
  | "ApiManagementService_CreateOrUpdate"
  | "ApiManagementService_Update"
  | "ApiManagementService_Get"
  | "ApiManagementService_Delete"
  | "ApiManagementService_MigrateToStv2"
  | "ApiManagementService_ListByResourceGroup"
  | "ApiManagementService_List"
  | "ApiManagementService_GetSsoToken"
  | "ApiManagementService_CheckNameAvailability"
  | "ApiManagementService_GetDomainOwnershipIdentifier"
  | "ApiManagementService_ApplyNetworkConfigurationUpdates";

const param = (name: string, required = true): ParamSpec => ({ name, type: "string", required });

const NONE: readonly ParamSpec[] = [];
const SUBSCRIPTION = [param("subscriptionId")];
const RESOURCE_GROUP = [param("subscriptionId"), param("resourceGroupName")];
const SERVICE_PARAMS = [param("subscriptionId"), param("resourceGroupName"), param("serviceName")];
const API_VERSION: readonly ParamSpec[] = [param("api-version")];

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service";
const SERVICE = `${SERVICE_ROOT}/{serviceName}`;
const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement";

function operation(
  method: string,
  path: string,
  operationId: OperationId,
  pathParams: readonly ParamSpec[],
  hasBody: boolean
): OperationSpec {
  return { method, path, operationId, pathParams, query: API_VERSION, headers: NONE, hasBody };
}

/** 100% of the operations declared by the OpenAPI document. */
export const OPERATIONS: readonly OperationSpec[] = [
  operation("GET", "/providers/Microsoft.ApiManagement/operations", "ApiManagementOperations_List", NONE, false),
  operation("GET", `${SERVICE}/skus`, "ApiManagementServiceSkus_ListAvailableServiceSkus", SERVICE_PARAMS, false),
  operation("POST", `${SERVICE}/restore`, "ApiManagementService_Restore", SERVICE_PARAMS, true),
  operation("POST", `${SERVICE}/backup`, "ApiManagementService_Backup", SERVICE_PARAMS, true),
  operation("PUT", SERVICE, "ApiManagementService_CreateOrUpdate", SERVICE_PARAMS, true),
  operation("PATCH", SERVICE, "ApiManagementService_Update", SERVICE_PARAMS, true),
  operation("GET", SERVICE, "ApiManagementService_Get", SERVICE_PARAMS, false),
  operation("DELETE", SERVICE, "ApiManagementService_Delete", SERVICE_PARAMS, false),
  operation("POST", `${SERVICE}/migrateToStv2`, "ApiManagementService_MigrateToStv2", SERVICE_PARAMS, true),
  operation(
    "GET",
    SERVICE_ROOT,
    "ApiManagementService_ListByResourceGroup",
    RESOURCE_GROUP,
    false
  ),
  operation("GET", SUBSCRIPTION_ROOT + "/service", "ApiManagementService_List", SUBSCRIPTION, false),
  operation("POST", `${SERVICE}/getssotoken`, "ApiManagementService_GetSsoToken", SERVICE_PARAMS, false),
  operation(
    "POST",
    `${SUBSCRIPTION_ROOT}/checkNameAvailability`,
    "ApiManagementService_CheckNameAvailability",
    SUBSCRIPTION,
    true
  ),
  operation(
    "POST",
    `${SUBSCRIPTION_ROOT}/getDomainOwnershipIdentifier`,
    "ApiManagementService_GetDomainOwnershipIdentifier",
    SUBSCRIPTION,
    false
  ),
  operation(
    "POST",
    `${SERVICE}/applynetworkconfigurationupdates`,
    "ApiManagementService_ApplyNetworkConfigurationUpdates",
    SERVICE_PARAMS,
    true
  ),
];
