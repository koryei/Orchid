/**
 * Operation table of the Service Bus SDK: one row per OpenAPI operation,
 * shared by the client (method dispatch) and the MCP server (tool surface).
 */

const M = "/providers/Microsoft.ServiceBus";
const Q = "/subscriptions/{subscriptionId}";
const G = "/resourceGroups/{resourceGroupName}";
const R = `${Q}${G}${M}`;
const S = `${Q}${M}`;
const N = `${R}/namespaces/{namespaceName}`;
const A = "/authorizationRules/{authorizationRuleName}";
const NR = `${N}/AuthorizationRules/{authorizationRuleName}`;
const QU = `${N}/queues`;
const QR = `${QU}/{queueName}`;
const QRn = `${QR}${A}`;
const TP = `${N}/topics`;
const TR = `${TP}/{topicName}`;
const TRn = `${TR}${A}`;
const SB = `${TR}/subscriptions`;
const SBn = `${SB}/{subscriptionName}`;

/** One table row: `[method, path, operationId, client method, flag]`. */
export type Row = readonly [string, string, string, string, number?];

/** Shape consumed by the generic client dispatcher. */
export interface RowShape {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly name: string;
  readonly flag: number;
}

/**
 * Flag `1` marks an operation that sends a JSON body as its second argument,
 * flag `2` the parameter-less operations listing whose first argument is the
 * per-call options object.
 */
export const ROWS: readonly Row[] = [
  ["GET", `${M}/operations`, "Operations_List", "listOperations", 2],
  ["POST", `${S}/CheckNameAvailability`, "Namespaces_CheckNameAvailability", "checkNameAvailability", 1],
  ["GET", `${S}/namespaces`, "Namespaces_ListBySubscription", "listNamespacesBySubscription"],
  ["GET", `${R}/namespaces`, "Namespaces_ListByResourceGroup", "listNamespacesByResourceGroup"],
  ["DELETE", N, "Namespaces_Delete", "deleteNamespace"],
  ["GET", N, "Namespaces_Get", "getNamespace"],
  ["PATCH", N, "Namespaces_Update", "updateNamespace", 1],
  ["PUT", N, "Namespaces_CreateOrUpdate", "createOrUpdateNamespace", 1],
  ["GET", `${N}/AuthorizationRules`, "Namespaces_ListAuthorizationRules", "listNamespaceAuthorizationRules"],
  ["DELETE", NR, "Namespaces_DeleteAuthorizationRule", "deleteNamespaceAuthorizationRule"],
  ["GET", NR, "Namespaces_GetAuthorizationRule", "getNamespaceAuthorizationRule"],
  ["PUT", NR, "Namespaces_CreateOrUpdateAuthorizationRule", "createOrUpdateNamespaceAuthorizationRule", 1],
  ["POST", `${NR}/listKeys`, "Namespaces_ListKeys", "listNamespaceKeys"],
  ["POST", `${NR}/regenerateKeys`, "Namespaces_RegenerateKeys", "regenerateNamespaceKeys", 1],
  ["GET", QU, "Queues_ListAll", "listQueues"],
  ["DELETE", QR, "Queues_Delete", "deleteQueue"],
  ["GET", QR, "Queues_Get", "getQueue"],
  ["PUT", QR, "Queues_CreateOrUpdate", "createOrUpdateQueue", 1],
  ["GET", `${QR}/authorizationRules`, "Queues_ListAuthorizationRules", "listQueueAuthorizationRules"],
  ["DELETE", QRn, "Queues_DeleteAuthorizationRule", "deleteQueueAuthorizationRule"],
  ["GET", QRn, "Queues_GetAuthorizationRule", "getQueueAuthorizationRule"],
  ["POST", QRn, "Queues_PostAuthorizationRule", "postQueueAuthorizationRule"],
  ["PUT", QRn, "Queues_CreateOrUpdateAuthorizationRule", "createOrUpdateQueueAuthorizationRule", 1],
  ["POST", `${QRn}/ListKeys`, "Queues_ListKeys", "listQueueKeys"],
  ["POST", `${QRn}/regenerateKeys`, "Queues_RegenerateKeys", "regenerateQueueKeys", 1],
  ["GET", TP, "Topics_ListAll", "listTopics"],
  ["DELETE", TR, "Topics_Delete", "deleteTopic"],
  ["GET", TR, "Topics_Get", "getTopic"],
  ["PUT", TR, "Topics_CreateOrUpdate", "createOrUpdateTopic", 1],
  ["GET", `${TR}/authorizationRules`, "Topics_ListAuthorizationRules", "listTopicAuthorizationRules"],
  ["DELETE", TRn, "Topics_DeleteAuthorizationRule", "deleteTopicAuthorizationRule"],
  ["GET", TRn, "Topics_GetAuthorizationRule", "getTopicAuthorizationRule"],
  ["POST", TRn, "Topics_PostAuthorizationRule", "postTopicAuthorizationRule"],
  ["PUT", TRn, "Topics_CreateOrUpdateAuthorizationRule", "createOrUpdateTopicAuthorizationRule", 1],
  ["POST", `${TRn}/ListKeys`, "Topics_ListKeys", "listTopicKeys"],
  ["POST", `${TRn}/regenerateKeys`, "Topics_RegenerateKeys", "regenerateTopicKeys", 1],
  ["GET", SB, "Subscriptions_ListAll", "listSubscriptions"],
  ["DELETE", SBn, "Subscriptions_Delete", "deleteSubscription"],
  ["GET", SBn, "Subscriptions_Get", "getSubscription"],
  ["PUT", SBn, "Subscriptions_CreateOrUpdate", "createOrUpdateSubscription", 1],
];

/** The operation table in dispatcher shape (`flag` defaults to `0`). */
export const ROW_SHAPES: readonly RowShape[] = ROWS.map(([method, path, operationId, name, flag]) => ({
  method,
  path,
  operationId,
  name,
  flag: flag ?? 0,
}));

/** Endpoint manifest derived from the table (100% of the OpenAPI document). */
export const ENDPOINTS = ROW_SHAPES.map(({ method, path, operationId }) => ({ method, path, operationId }));

/** Path templates grouped by their `{placeholder}` names, for schema generation. */
export const PATH_TEMPLATES: readonly string[] = ROW_SHAPES.map((row) => row.path);

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function paramNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `getRepository` becomes `get_repository`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
