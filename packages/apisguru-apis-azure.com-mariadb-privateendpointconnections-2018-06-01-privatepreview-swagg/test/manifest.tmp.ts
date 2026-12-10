/**
 * Shared fixtures and OpenAPI path templates for the Azure MariaDB private
 * endpoint connections test suite.
 */

/** Collection path of every private endpoint connection of a server. */
export const COLLECTION_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}/privateEndpointConnections";

/** Path of one named private endpoint connection. */
export const CONNECTION_PATH_TEMPLATE = `${COLLECTION_PATH_TEMPLATE}/{privateEndpointConnectionName}`;

/** Every `(method, path)` operation defined by the OpenAPI document. */
export const OPENAPI_OPERATIONS: readonly string[] = [
  `GET ${COLLECTION_PATH_TEMPLATE}`,
  `DELETE ${CONNECTION_PATH_TEMPLATE}`,
  `GET ${CONNECTION_PATH_TEMPLATE}`,
  `PATCH ${CONNECTION_PATH_TEMPLATE}`,
  `PUT ${CONNECTION_PATH_TEMPLATE}`,
];

/** Server identifiers reused across the SDK and MCP tests. */
export const SERVER_PARAMS = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "Default",
  serverName: "test-svr",
} as const;

/** Connection identifiers reused across the SDK and MCP tests. */
export const CONNECTION_PARAMS = {
  ...SERVER_PARAMS,
  privateEndpointConnectionName: "private-endpoint-connection-name",
} as const;

/** Concrete collection path for {@link SERVER_PARAMS}. */
export const COLLECTION_PATH = `/subscriptions/${SERVER_PARAMS.subscriptionId}/resourceGroups/${SERVER_PARAMS.resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/${SERVER_PARAMS.serverName}/privateEndpointConnections`;
