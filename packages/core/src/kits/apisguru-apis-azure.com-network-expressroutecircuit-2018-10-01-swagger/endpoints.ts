/**
 * The complete ExpressRoute circuit operation table.
 *
 * Every row is `[method, path, operationId, sdkMethod, toolName, description]`.
 * The SDK installs `sdkMethod` on the client and the MCP server builds one tool
 * named `toolName` per row, so the two surfaces can never drift apart.
 */
import type { EndpointSpec, ExpressRouteRow } from "./types";

/** Base path of a circuit collection. */
export const CIRCUIT_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits";

/** 100% of the operations defined in the ExpressRoute circuit OpenAPI document. */
export const EXPRESS_ROUTE_ROWS: readonly ExpressRouteRow[] = [
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCircuits",
    "ExpressRouteCircuits_ListAll",
    "listAllExpressRouteCircuits",
    "express_route_circuits_list_all",
    "Gets all the express route circuits in a subscription.",
  ],
  [
    "GET",
    "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteServiceProviders",
    "ExpressRouteServiceProviders_List",
    "listExpressRouteServiceProviders",
    "express_route_service_providers_list",
    "Gets all the available express route service providers.",
  ],
  [
    "GET",
    CIRCUIT_BASE,
    "ExpressRouteCircuits_List",
    "listExpressRouteCircuits",
    "express_route_circuits_list",
    "Gets all the express route circuits in a resource group.",
  ],
  [
    "DELETE",
    `${CIRCUIT_BASE}/{circuitName}`,
    "ExpressRouteCircuits_Delete",
    "deleteExpressRouteCircuit",
    "express_route_circuits_delete",
    "Deletes the specified express route circuit.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}`,
    "ExpressRouteCircuits_Get",
    "getExpressRouteCircuit",
    "express_route_circuits_get",
    "Gets information about the specified express route circuit.",
  ],
  [
    "PATCH",
    `${CIRCUIT_BASE}/{circuitName}`,
    "ExpressRouteCircuits_UpdateTags",
    "updateExpressRouteCircuitTags",
    "express_route_circuits_update_tags",
    "Updates an express route circuit tags.",
  ],
  [
    "PUT",
    `${CIRCUIT_BASE}/{circuitName}`,
    "ExpressRouteCircuits_CreateOrUpdate",
    "createOrUpdateExpressRouteCircuit",
    "express_route_circuits_create_or_update",
    "Creates or updates an express route circuit.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/authorizations`,
    "ExpressRouteCircuitAuthorizations_List",
    "listExpressRouteCircuitAuthorizations",
    "express_route_circuit_authorizations_list",
    "Gets all authorizations in an express route circuit.",
  ],
  [
    "DELETE",
    `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
    "ExpressRouteCircuitAuthorizations_Delete",
    "deleteExpressRouteCircuitAuthorization",
    "express_route_circuit_authorizations_delete",
    "Deletes the specified authorization from the specified express route circuit.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
    "ExpressRouteCircuitAuthorizations_Get",
    "getExpressRouteCircuitAuthorization",
    "express_route_circuit_authorizations_get",
    "Gets the specified authorization from the specified express route circuit.",
  ],
  [
    "PUT",
    `${CIRCUIT_BASE}/{circuitName}/authorizations/{authorizationName}`,
    "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
    "createOrUpdateExpressRouteCircuitAuthorization",
    "express_route_circuit_authorizations_create_or_update",
    "Creates or updates an authorization in the specified express route circuit.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/peerings`,
    "ExpressRouteCircuitPeerings_List",
    "listExpressRouteCircuitPeerings",
    "express_route_circuit_peerings_list",
    "Gets all peerings in a specified express route circuit.",
  ],
  [
    "DELETE",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
    "ExpressRouteCircuitPeerings_Delete",
    "deleteExpressRouteCircuitPeering",
    "express_route_circuit_peerings_delete",
    "Deletes the specified peering from the specified express route circuit.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
    "ExpressRouteCircuitPeerings_Get",
    "getExpressRouteCircuitPeering",
    "express_route_circuit_peerings_get",
    "Gets the specified peering for the express route circuit.",
  ],
  [
    "PUT",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}`,
    "ExpressRouteCircuitPeerings_CreateOrUpdate",
    "createOrUpdateExpressRouteCircuitPeering",
    "express_route_circuit_peerings_create_or_update",
    "Creates or updates a peering in the specified express route circuits.",
  ],
  [
    "POST",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/arpTables/{devicePath}`,
    "ExpressRouteCircuits_ListArpTable",
    "listArpTable",
    "express_route_circuits_list_arp_table",
    "Gets the currently advertised ARP table associated with the express route circuit in a resource group.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections`,
    "ExpressRouteCircuitConnections_List",
    "listExpressRouteCircuitConnections",
    "express_route_circuit_connections_list",
    "Gets all global reach connections associated with a private peering in an express route circuit.",
  ],
  [
    "DELETE",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
    "ExpressRouteCircuitConnections_Delete",
    "deleteExpressRouteCircuitConnection",
    "express_route_circuit_connections_delete",
    "Deletes the specified Express Route Circuit Connection from the specified express route circuit.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
    "ExpressRouteCircuitConnections_Get",
    "getExpressRouteCircuitConnection",
    "express_route_circuit_connections_get",
    "Gets the specified Express Route Circuit Connection from the specified express route circuit.",
  ],
  [
    "PUT",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/connections/{connectionName}`,
    "ExpressRouteCircuitConnections_CreateOrUpdate",
    "createOrUpdateExpressRouteCircuitConnection",
    "express_route_circuit_connections_create_or_update",
    "Creates or updates a Express Route Circuit Connection in the specified express route circuits.",
  ],
  [
    "POST",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTables/{devicePath}`,
    "ExpressRouteCircuits_ListRoutesTable",
    "listRoutesTable",
    "express_route_circuits_list_routes_table",
    "Gets the currently advertised routes table associated with the express route circuit in a resource group.",
  ],
  [
    "POST",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/routeTablesSummary/{devicePath}`,
    "ExpressRouteCircuits_ListRoutesTableSummary",
    "listRoutesTableSummary",
    "express_route_circuits_list_routes_table_summary",
    "Gets the currently advertised routes table summary associated with the express route circuit in a resource group.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/peerings/{peeringName}/stats`,
    "ExpressRouteCircuits_GetPeeringStats",
    "getPeeringStats",
    "express_route_circuits_get_peering_stats",
    "Gets all stats from an express route circuit in a resource group.",
  ],
  [
    "GET",
    `${CIRCUIT_BASE}/{circuitName}/stats`,
    "ExpressRouteCircuits_GetStats",
    "getStats",
    "express_route_circuits_get_stats",
    "Gets all the stats from an express route circuit in a resource group.",
  ],
];

/** The manifest exposed as `SDK_ENDPOINTS` by the SDK. */
export const EXPRESS_ROUTE_ENDPOINTS: readonly EndpointSpec[] = EXPRESS_ROUTE_ROWS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Path parameter names of a template, in declaration order. */
export function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** True when a row carries a JSON request body. */
export function rowHasBody(row: ExpressRouteRow): boolean {
  return row[0] === "PUT" || row[0] === "PATCH";
}
