/**
 * The OpenAPI operation table. Every operation of the Azure Database for
 * PostgreSQL management API is one short row, and the SDK and the MCP server
 * are both built from it by a loop.
 */
import type { EndpointSpec } from "./types";

const PROVIDER = "Microsoft.DBforPostgreSQL";
const SUB = "/subscriptions/{subscriptionId}";
const SUB_PROVIDER = `${SUB}/providers/${PROVIDER}`;
const GROUP = `${SUB}/resourceGroups/{resourceGroupName}/providers/${PROVIDER}`;
const SERVER = `${GROUP}/servers/{serverName}`;

/**
 * Rows in call-index order: 0 Operations_List, 1 CheckNameAvailability_Execute,
 * 2 LocationBasedPerformanceTier_List, 3 PerformanceTiers_List, 4 Servers_List,
 * 5 Servers_ListByResourceGroup, 6 Servers_Delete, 7 Servers_Get,
 * 8 Servers_Update, 9 Servers_Create, 10 Configurations_ListByServer,
 * 11 Configurations_Get, 12 Configurations_CreateOrUpdate,
 * 13 Databases_ListByServer, 14 Databases_Delete, 15 Databases_Get,
 * 16 Databases_CreateOrUpdate, 17 FirewallRules_ListByServer,
 * 18 FirewallRules_Delete, 19 FirewallRules_Get,
 * 20 FirewallRules_CreateOrUpdate, 21 LogFiles_ListByServer.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: `/providers/${PROVIDER}/operations`, operationId: "Operations_List" },
  { method: "POST", path: `${SUB_PROVIDER}/checkNameAvailability`, operationId: "CheckNameAvailability_Execute" },
  {
    method: "GET",
    path: `${SUB_PROVIDER}/locations/{locationName}/performanceTiers`,
    operationId: "LocationBasedPerformanceTier_List",
  },
  { method: "GET", path: `${SUB_PROVIDER}/performanceTiers`, operationId: "PerformanceTiers_List" },
  { method: "GET", path: `${SUB_PROVIDER}/servers`, operationId: "Servers_List" },
  { method: "GET", path: `${GROUP}/servers`, operationId: "Servers_ListByResourceGroup" },
  { method: "DELETE", path: SERVER, operationId: "Servers_Delete" },
  { method: "GET", path: SERVER, operationId: "Servers_Get" },
  { method: "PATCH", path: SERVER, operationId: "Servers_Update" },
  { method: "PUT", path: SERVER, operationId: "Servers_Create" },
  { method: "GET", path: `${SERVER}/configurations`, operationId: "Configurations_ListByServer" },
  { method: "GET", path: `${SERVER}/configurations/{configurationName}`, operationId: "Configurations_Get" },
  { method: "PUT", path: `${SERVER}/configurations/{configurationName}`, operationId: "Configurations_CreateOrUpdate" },
  { method: "GET", path: `${SERVER}/databases`, operationId: "Databases_ListByServer" },
  { method: "DELETE", path: `${SERVER}/databases/{databaseName}`, operationId: "Databases_Delete" },
  { method: "GET", path: `${SERVER}/databases/{databaseName}`, operationId: "Databases_Get" },
  { method: "PUT", path: `${SERVER}/databases/{databaseName}`, operationId: "Databases_CreateOrUpdate" },
  { method: "GET", path: `${SERVER}/firewallRules`, operationId: "FirewallRules_ListByServer" },
  { method: "DELETE", path: `${SERVER}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Delete" },
  { method: "GET", path: `${SERVER}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_Get" },
  { method: "PUT", path: `${SERVER}/firewallRules/{firewallRuleName}`, operationId: "FirewallRules_CreateOrUpdate" },
  { method: "GET", path: `${SERVER}/logFiles`, operationId: "LogFiles_ListByServer" },
];
