import type { EndpointSpec } from "./types";

/* Path fragments shared by the route table, so no template is written twice. */
const S = "/subscriptions/{subscriptionId}";
const M = "/providers/Microsoft.EventHub";
const P = `${S}${M}`;
const G = `${S}/resourceGroups/{resourceGroupName}${M}`;
const N = `${G}/namespaces/{namespaceName}`;
const A = `${N}/AuthorizationRules`;
const R = `${A}/{authorizationRuleName}`;
const E = `${N}/eventhubs`;
const H = `${E}/{eventHubName}`;
const HA = `${H}/authorizationRules`;
const HR = `${HA}/{authorizationRuleName}`;
const C = `${H}/consumergroups`;
const CR = `${C}/{consumerGroupName}`;
export const OPS_PATH = `${M}/operations`;

/** One route row: `[method, path template, operationId]`. */
export type Route = readonly [method: string, path: string, operationId: string];

/** Route table, one row per operation: the subscription-scoped listing is first. */
export const ROUTES: readonly Route[] = [
  ["GET", `${S}${OPS_PATH}`, "Operations_List"],
  ["POST", `${P}/CheckNameAvailability`, "Namespaces_CheckNameAvailability"],
  ["POST", `${P}/CheckNamespaceAvailability`, "Namespaces_CheckNameSpaceAvailability"],
  ["GET", `${P}/namespaces`, "Namespaces_ListBySubscription"],
  ["GET", `${G}/namespaces`, "Namespaces_ListByResourceGroup"],
  ["GET", N, "Namespaces_Get"],
  ["PUT", N, "Namespaces_CreateOrUpdate"],
  ["PATCH", N, "Namespaces_Update"],
  ["DELETE", N, "Namespaces_Delete"],
  ["GET", A, "Namespaces_ListAuthorizationRules"],
  ["POST", A, "Namespaces_ListPostAuthorizationRules"],
  ["GET", R, "Namespaces_GetAuthorizationRule"],
  ["POST", R, "Namespaces_PostAuthorizationRule"],
  ["PUT", R, "Namespaces_CreateOrUpdateAuthorizationRule"],
  ["DELETE", R, "Namespaces_DeleteAuthorizationRule"],
  ["GET", E, "EventHubs_ListAll"],
  ["GET", H, "EventHubs_Get"],
  ["PUT", H, "EventHubs_CreateOrUpdate"],
  ["DELETE", H, "EventHubs_Delete"],
  ["GET", HA, "EventHubs_ListAuthorizationRules"],
  ["GET", HR, "EventHubs_GetAuthorizationRule"],
  ["POST", HR, "EventHubs_PostAuthorizationRule"],
  ["PUT", HR, "EventHubs_CreateOrUpdateAuthorizationRule"],
  ["DELETE", HR, "EventHubs_DeleteAuthorizationRule"],
  ["GET", C, "ConsumerGroups_ListAll"],
  ["GET", CR, "ConsumerGroups_Get"],
  ["PUT", CR, "ConsumerGroups_CreateOrUpdate"],
  ["DELETE", CR, "ConsumerGroups_Delete"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId], index) => ({
  method,
  path: index ? path : OPS_PATH,
  operationId,
}));

/** `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}
