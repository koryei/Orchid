/**
 * Semantic MCP server for the Kusto Management API.
 *
 * Every tool is built from one compact row: a strict Zod schema derived from
 * the path parameters plus a handler bound to the SDK client. Schemas cap
 * string lengths and reject traversal payloads, and every input is checked for
 * prototype-pollution keys and denormalised JSON before it is parsed.
 */
import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AttachedDatabaseConfiguration,
  type Cluster,
  type ClusterPrincipalAssignment,
  type ClientOptions,
  type DataConnection,
  type Database,
  type DatabasePrincipalAssignment,
  type DatabasePrincipalList,
  type JsonObject,
} from "./client";
import { assertSafeJson, redact, segmentSafetyError } from "./guard";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Kusto Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2019-11-09-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_NAME_LENGTH = 128;

const CLUSTERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters";
const CLUSTER_PATH = `${CLUSTERS_PATH}/{clusterName}`;
const ATTACHED_CONFIGS_PATH = `${CLUSTER_PATH}/attachedDatabaseConfigurations`;
const ATTACHED_CONFIG_PATH = `${ATTACHED_CONFIGS_PATH}/{attachedDatabaseConfigurationName}`;
const DATABASES_PATH = `${CLUSTER_PATH}/databases`;
const DATABASE_PATH = `${DATABASES_PATH}/{databaseName}`;
const DATA_CONNECTIONS_PATH = `${DATABASE_PATH}/dataConnections`;
const DATA_CONNECTION_PATH = `${DATA_CONNECTIONS_PATH}/{dataConnectionName}`;
const DB_PRINCIPAL_ASSIGNMENTS_PATH = `${DATABASE_PATH}/principalAssignments`;
const DB_PRINCIPAL_ASSIGNMENT_PATH = `${DB_PRINCIPAL_ASSIGNMENTS_PATH}/{principalAssignmentName}`;
const CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH = `${CLUSTER_PATH}/principalAssignments`;
const CLUSTER_PRINCIPAL_ASSIGNMENT_PATH = `${CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH}/{principalAssignmentName}`;

/** A single URL path segment: bounded, and free of traversal/CRLF payloads. */
const segment = (description: string) =>
  z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => segmentSafetyError(value) === null, { message: "Unsafe path parameter" })
    .describe(description);

const subscriptionIdSchema = segment("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = segment("The name of the resource group containing the Kusto cluster.");
const clusterNameSchema = segment("The name of the Kusto cluster.");
const databaseNameSchema = segment("The name of the database in the Kusto cluster.");
const dataConnectionNameSchema = segment("The name of the data connection.");
const attachedDatabaseConfigurationNameSchema = segment("The name of the attached database configuration.");
const principalAssignmentNameSchema = segment("The name of the Kusto principalAssignment.");
const locationSchema = segment("Azure location.");
const bodySchema = z.record(z.unknown()).describe("ARM resource payload sent as the JSON request body.");

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();
const clusterScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
  })
  .strict();
const attachedDatabaseConfigurationScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    attachedDatabaseConfigurationName: attachedDatabaseConfigurationNameSchema,
  })
  .strict();
const databaseScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
  })
  .strict();
const dataConnectionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    dataConnectionName: dataConnectionNameSchema,
  })
  .strict();
const clusterPrincipalAssignmentScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    principalAssignmentName: principalAssignmentNameSchema,
  })
  .strict();
const databasePrincipalAssignmentScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    principalAssignmentName: principalAssignmentNameSchema,
  })
  .strict();

const locationBodySchema = z
  .object({ subscriptionId: subscriptionIdSchema, location: locationSchema, body: bodySchema })
  .strict();
const clusterBodySchema = clusterScopeSchema.extend({ body: bodySchema }).strict();
const attachedDatabaseConfigurationBodySchema = attachedDatabaseConfigurationScopeSchema
  .extend({ body: bodySchema })
  .strict();
const databaseBodySchema = databaseScopeSchema.extend({ body: bodySchema }).strict();
const dataConnectionBodySchema = dataConnectionScopeSchema.extend({ body: bodySchema }).strict();
const clusterPrincipalAssignmentBodySchema = clusterPrincipalAssignmentScopeSchema
  .extend({ body: bodySchema })
  .strict();
const databasePrincipalAssignmentBodySchema = databasePrincipalAssignmentScopeSchema
  .extend({ body: bodySchema })
  .strict();
const followerDatabaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    clusterResourceId: z.string().min(1).max(2048).describe("Resource id of the follower cluster."),
    attachedDatabaseConfigurationName: segment("Attached database configuration in the follower cluster."),
    databaseName: segment("The database name owned by this cluster that was followed.").optional(),
  })
  .strict();
const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "null" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertSafeJson(input);
  } catch (error) {
    return errorResult(error);
  }
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function define<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

function asBody<T>(value: JsonObject): T {
  return value as unknown as T;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    define("operations_list", "Lists available operations for the Microsoft.Kusto provider.", "GET", "/providers/Microsoft.Kusto/operations", "Operations_List", emptySchema, () => client.operationsList()),
    define("clusters_list", "Lists all Kusto clusters within a subscription.", "GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters", "Clusters_List", subscriptionScopeSchema, (p) => client.clustersList(p)),
    define("clusters_check_name_availability", "Checks that the cluster name is valid and is not already in use.", "POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability", "Clusters_CheckNameAvailability", locationBodySchema, (p) => client.clustersCheckNameAvailability(p)),
    define("clusters_list_skus", "Lists eligible SKUs for the Kusto resource provider.", "GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus", "Clusters_ListSkus", subscriptionScopeSchema, (p) => client.clustersListSkus(p)),
    define("clusters_list_by_resource_group", "Lists all Kusto clusters within a resource group.", "GET", CLUSTERS_PATH, "Clusters_ListByResourceGroup", resourceGroupScopeSchema, (p) => client.clustersListByResourceGroup(p)),
    define("clusters_delete", "Deletes a Kusto cluster.", "DELETE", CLUSTER_PATH, "Clusters_Delete", clusterScopeSchema, (p) => client.clustersDelete(p)),
    define("clusters_get", "Gets a Kusto cluster.", "GET", CLUSTER_PATH, "Clusters_Get", clusterScopeSchema, (p) => client.clustersGet(p)),
    define("clusters_update", "Updates a Kusto cluster with the supplied ARM resource payload.", "PATCH", CLUSTER_PATH, "Clusters_Update", clusterBodySchema, (p) => client.clustersUpdate({ ...p, body: asBody<Cluster>(p.body) })),
    define("clusters_create_or_update", "Creates or updates a Kusto cluster.", "PUT", CLUSTER_PATH, "Clusters_CreateOrUpdate", clusterBodySchema, (p) => client.clustersCreateOrUpdate({ ...p, body: asBody<Cluster>(p.body) })),
    define("attached_database_configurations_list_by_cluster", "Returns the list of attached database configurations of the given Kusto cluster.", "GET", ATTACHED_CONFIGS_PATH, "AttachedDatabaseConfigurations_ListByCluster", clusterScopeSchema, (p) => client.attachedDatabaseConfigurationsListByCluster(p)),
    define("attached_database_configurations_delete", "Deletes the attached database configuration with the given name.", "DELETE", ATTACHED_CONFIG_PATH, "AttachedDatabaseConfigurations_Delete", attachedDatabaseConfigurationScopeSchema, (p) => client.attachedDatabaseConfigurationsDelete(p)),
    define("attached_database_configurations_get", "Returns an attached database configuration.", "GET", ATTACHED_CONFIG_PATH, "AttachedDatabaseConfigurations_Get", attachedDatabaseConfigurationScopeSchema, (p) => client.attachedDatabaseConfigurationsGet(p)),
    define("attached_database_configurations_create_or_update", "Creates or updates an attached database configuration.", "PUT", ATTACHED_CONFIG_PATH, "AttachedDatabaseConfigurations_CreateOrUpdate", attachedDatabaseConfigurationBodySchema, (p) => client.attachedDatabaseConfigurationsCreateOrUpdate({ ...p, body: asBody<AttachedDatabaseConfiguration>(p.body) })),
    define("databases_check_name_availability", "Checks that the database name is valid and is not already in use.", "POST", `${CLUSTER_PATH}/checkNameAvailability`, "Databases_CheckNameAvailability", clusterBodySchema, (p) => client.databasesCheckNameAvailability(p)),
    define("cluster_principal_assignments_check_name_availability", "Checks that the principal assignment name is valid and is not already in use.", "POST", `${CLUSTER_PATH}/checkPrincipalAssignmentNameAvailability`, "ClusterPrincipalAssignments_CheckNameAvailability", clusterBodySchema, (p) => client.clusterPrincipalAssignmentsCheckNameAvailability(p)),
    define("databases_list_by_cluster", "Returns the list of databases of the given Kusto cluster.", "GET", DATABASES_PATH, "Databases_ListByCluster", clusterScopeSchema, (p) => client.databasesListByCluster(p)),
    define("databases_delete", "Deletes the database with the given name.", "DELETE", DATABASE_PATH, "Databases_Delete", databaseScopeSchema, (p) => client.databasesDelete(p)),
    define("databases_get", "Returns a database.", "GET", DATABASE_PATH, "Databases_Get", databaseScopeSchema, (p) => client.databasesGet(p)),
    define("databases_update", "Updates a database.", "PATCH", DATABASE_PATH, "Databases_Update", databaseBodySchema, (p) => client.databasesUpdate({ ...p, body: asBody<Database>(p.body) })),
    define("databases_create_or_update", "Creates or updates a database.", "PUT", DATABASE_PATH, "Databases_CreateOrUpdate", databaseBodySchema, (p) => client.databasesCreateOrUpdate({ ...p, body: asBody<Database>(p.body) })),
    define("databases_add_principals", "Add Database principals permissions.", "POST", `${DATABASE_PATH}/addPrincipals`, "Databases_AddPrincipals", databaseBodySchema, (p) => client.databasesAddPrincipals({ ...p, body: asBody<DatabasePrincipalList>(p.body) })),
    define("data_connections_check_name_availability", "Checks that the data connection name is valid and is not already in use.", "POST", `${DATABASE_PATH}/checkNameAvailability`, "DataConnections_CheckNameAvailability", databaseBodySchema, (p) => client.dataConnectionsCheckNameAvailability(p)),
    define("database_principal_assignments_check_name_availability", "Checks that the database principal assignment is valid and is not already in use.", "POST", `${DATABASE_PATH}/checkPrincipalAssignmentNameAvailability`, "DatabasePrincipalAssignments_CheckNameAvailability", databaseBodySchema, (p) => client.databasePrincipalAssignmentsCheckNameAvailability(p)),
    define("data_connections_data_connection_validation", "Checks that the data connection parameters are valid.", "POST", `${DATABASE_PATH}/dataConnectionValidation`, "DataConnections_dataConnectionValidation", databaseBodySchema, (p) => client.dataConnectionsDataConnectionValidation(p)),
    define("data_connections_list_by_database", "Returns the list of data connections of the given Kusto database.", "GET", DATA_CONNECTIONS_PATH, "DataConnections_ListByDatabase", databaseScopeSchema, (p) => client.dataConnectionsListByDatabase(p)),
    define("data_connections_delete", "Deletes the data connection with the given name.", "DELETE", DATA_CONNECTION_PATH, "DataConnections_Delete", dataConnectionScopeSchema, (p) => client.dataConnectionsDelete(p)),
    define("data_connections_get", "Returns a data connection.", "GET", DATA_CONNECTION_PATH, "DataConnections_Get", dataConnectionScopeSchema, (p) => client.dataConnectionsGet(p)),
    define("data_connections_update", "Updates a data connection.", "PATCH", DATA_CONNECTION_PATH, "DataConnections_Update", dataConnectionBodySchema, (p) => client.dataConnectionsUpdate({ ...p, body: asBody<DataConnection>(p.body) })),
    define("data_connections_create_or_update", "Creates or updates a data connection.", "PUT", DATA_CONNECTION_PATH, "DataConnections_CreateOrUpdate", dataConnectionBodySchema, (p) => client.dataConnectionsCreateOrUpdate({ ...p, body: asBody<DataConnection>(p.body) })),
    define("databases_list_principals", "Returns a list of database principals of the given Kusto cluster and database.", "POST", `${DATABASE_PATH}/listPrincipals`, "Databases_ListPrincipals", databaseScopeSchema, (p) => client.databasesListPrincipals(p)),
    define("database_principal_assignments_list", "Lists all Kusto cluster database principalAssignments.", "GET", DB_PRINCIPAL_ASSIGNMENTS_PATH, "DatabasePrincipalAssignments_List", databaseScopeSchema, (p) => client.databasePrincipalAssignmentsList(p)),
    define("database_principal_assignments_delete", "Deletes a Kusto principalAssignment.", "DELETE", DB_PRINCIPAL_ASSIGNMENT_PATH, "DatabasePrincipalAssignments_Delete", databasePrincipalAssignmentScopeSchema, (p) => client.databasePrincipalAssignmentsDelete(p)),
    define("database_principal_assignments_get", "Gets a Kusto cluster database principalAssignment.", "GET", DB_PRINCIPAL_ASSIGNMENT_PATH, "DatabasePrincipalAssignments_Get", databasePrincipalAssignmentScopeSchema, (p) => client.databasePrincipalAssignmentsGet(p)),
    define("database_principal_assignments_create_or_update", "Creates a Kusto cluster database principalAssignment.", "PUT", DB_PRINCIPAL_ASSIGNMENT_PATH, "DatabasePrincipalAssignments_CreateOrUpdate", databasePrincipalAssignmentBodySchema, (p) => client.databasePrincipalAssignmentsCreateOrUpdate({ ...p, body: asBody<DatabasePrincipalAssignment>(p.body) })),
    define("databases_remove_principals", "Remove Database principals permissions.", "POST", `${DATABASE_PATH}/removePrincipals`, "Databases_RemovePrincipals", databaseBodySchema, (p) => client.databasesRemovePrincipals({ ...p, body: asBody<DatabasePrincipalList>(p.body) })),
    define("clusters_detach_follower_databases", "Detaches all followers of a database owned by this cluster.", "POST", `${CLUSTER_PATH}/detachFollowerDatabases`, "Clusters_DetachFollowerDatabases", followerDatabaseSchema, (p) =>
      client.clustersDetachFollowerDatabases({
        subscriptionId: p.subscriptionId,
        resourceGroupName: p.resourceGroupName,
        clusterName: p.clusterName,
        body: {
          clusterResourceId: p.clusterResourceId,
          attachedDatabaseConfigurationName: p.attachedDatabaseConfigurationName,
          databaseName: p.databaseName,
        },
      })
    ),
    define("clusters_diagnose_virtual_network", "Diagnoses network connectivity status for external resources the service depends on.", "POST", `${CLUSTER_PATH}/diagnoseVirtualNetwork`, "Clusters_DiagnoseVirtualNetwork", clusterScopeSchema, (p) => client.clustersDiagnoseVirtualNetwork(p)),
    define("clusters_list_follower_databases", "Returns databases owned by this cluster that were followed by another cluster.", "POST", `${CLUSTER_PATH}/listFollowerDatabases`, "Clusters_ListFollowerDatabases", clusterScopeSchema, (p) => client.clustersListFollowerDatabases(p)),
    define("cluster_principal_assignments_list", "Lists all Kusto cluster principalAssignments.", "GET", CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH, "ClusterPrincipalAssignments_List", clusterScopeSchema, (p) => client.clusterPrincipalAssignmentsList(p)),
    define("cluster_principal_assignments_delete", "Deletes a Kusto cluster principalAssignment.", "DELETE", CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, "ClusterPrincipalAssignments_Delete", clusterPrincipalAssignmentScopeSchema, (p) => client.clusterPrincipalAssignmentsDelete(p)),
    define("cluster_principal_assignments_get", "Gets a Kusto cluster principalAssignment.", "GET", CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, "ClusterPrincipalAssignments_Get", clusterPrincipalAssignmentScopeSchema, (p) => client.clusterPrincipalAssignmentsGet(p)),
    define("cluster_principal_assignments_create_or_update", "Creates a Kusto cluster principalAssignment.", "PUT", CLUSTER_PRINCIPAL_ASSIGNMENT_PATH, "ClusterPrincipalAssignments_CreateOrUpdate", clusterPrincipalAssignmentBodySchema, (p) => client.clusterPrincipalAssignmentsCreateOrUpdate({ ...p, body: asBody<ClusterPrincipalAssignment>(p.body) })),
    define("clusters_list_skus_by_resource", "Returns the SKUs available for the provided resource.", "GET", `${CLUSTER_PATH}/skus`, "Clusters_ListSkusByResource", clusterScopeSchema, (p) => client.clustersListSkusByResource(p)),
    define("clusters_start", "Starts a Kusto cluster.", "POST", `${CLUSTER_PATH}/start`, "Clusters_Start", clusterScopeSchema, (p) => client.clustersStart(p)),
    define("clusters_stop", "Stops a Kusto cluster.", "POST", `${CLUSTER_PATH}/stop`, "Clusters_Stop", clusterScopeSchema, (p) => client.clustersStop(p)),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
