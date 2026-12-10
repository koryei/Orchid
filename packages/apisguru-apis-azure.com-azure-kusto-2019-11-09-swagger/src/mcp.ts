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

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group containing the Kusto cluster.");
const clusterNameSchema = z.string().min(1).describe("The name of the Kusto cluster.");
const databaseNameSchema = z.string().min(1).describe("The name of the database in the Kusto cluster.");
const dataConnectionNameSchema = z.string().min(1).describe("The name of the data connection.");
const attachedDatabaseConfigurationNameSchema = z
  .string()
  .min(1)
  .describe("The name of the attached database configuration.");
const principalAssignmentNameSchema = z.string().min(1).describe("The name of the Kusto principalAssignment.");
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

const subscriptionBodySchema = z.object({ subscriptionId: subscriptionIdSchema, body: bodySchema }).strict();
const locationBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: z.string().min(1).describe("Azure location."),
    body: bodySchema,
  })
  .strict();
const clusterBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: bodySchema,
  })
  .strict();
const attachedDatabaseConfigurationBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    attachedDatabaseConfigurationName: attachedDatabaseConfigurationNameSchema,
    body: bodySchema,
  })
  .strict();
const databaseBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    body: bodySchema,
  })
  .strict();
const dataConnectionBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    dataConnectionName: dataConnectionNameSchema,
    body: bodySchema,
  })
  .strict();
const clusterPrincipalAssignmentBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    principalAssignmentName: principalAssignmentNameSchema,
    body: bodySchema,
  })
  .strict();
const databasePrincipalAssignmentBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    principalAssignmentName: principalAssignmentNameSchema,
    body: bodySchema,
  })
  .strict();
const followerDatabaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    clusterResourceId: z.string().min(1).describe("Resource id of the cluster that follows a database owned by this cluster."),
    attachedDatabaseConfigurationName: z
      .string()
      .min(1)
      .describe("Resource name of the attached database configuration in the follower cluster."),
    databaseName: z.string().min(1).optional().describe("The database name owned by this cluster that was followed."),
  })
  .strict();
const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "null" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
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

function asBody<T>(value: JsonObject): T {
  return value as unknown as T;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists available operations for the Microsoft.Kusto provider.",
      method: "GET",
      path: "/providers/Microsoft.Kusto/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.operationsList()),
    },
    {
      name: "clusters_list",
      description: "Lists all Kusto clusters within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters",
      operationId: "Clusters_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) => run(subscriptionScopeSchema, input, (p) => client.clustersList(p)),
    },
    {
      name: "clusters_check_name_availability",
      description: "Checks that the cluster name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
      operationId: "Clusters_CheckNameAvailability",
      inputSchema: locationBodySchema,
      handler: (input) => run(locationBodySchema, input, (p) => client.clustersCheckNameAvailability(p)),
    },
    {
      name: "clusters_list_skus",
      description: "Lists eligible SKUs for the Kusto resource provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
      operationId: "Clusters_ListSkus",
      inputSchema: subscriptionScopeSchema,
      handler: (input) => run(subscriptionScopeSchema, input, (p) => client.clustersListSkus(p)),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists all Kusto clusters within a resource group.",
      method: "GET",
      path: CLUSTERS_PATH,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) => run(resourceGroupScopeSchema, input, (p) => client.clustersListByResourceGroup(p)),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Kusto cluster.",
      method: "DELETE",
      path: CLUSTER_PATH,
      operationId: "Clusters_Delete",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersDelete(p)),
    },
    {
      name: "clusters_get",
      description: "Gets a Kusto cluster.",
      method: "GET",
      path: CLUSTER_PATH,
      operationId: "Clusters_Get",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersGet(p)),
    },
    {
      name: "clusters_update",
      description: "Updates a Kusto cluster with the supplied ARM resource payload.",
      method: "PATCH",
      path: CLUSTER_PATH,
      operationId: "Clusters_Update",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        run(clusterBodySchema, input, (p) => client.clustersUpdate({ ...p, body: asBody<Cluster>(p.body) })),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Kusto cluster.",
      method: "PUT",
      path: CLUSTER_PATH,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        run(clusterBodySchema, input, (p) => client.clustersCreateOrUpdate({ ...p, body: asBody<Cluster>(p.body) })),
    },
    {
      name: "attached_database_configurations_list_by_cluster",
      description: "Returns the list of attached database configurations of the given Kusto cluster.",
      method: "GET",
      path: ATTACHED_CONFIGS_PATH,
      operationId: "AttachedDatabaseConfigurations_ListByCluster",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(clusterScopeSchema, input, (p) => client.attachedDatabaseConfigurationsListByCluster(p)),
    },
    {
      name: "attached_database_configurations_delete",
      description: "Deletes the attached database configuration with the given name.",
      method: "DELETE",
      path: ATTACHED_CONFIG_PATH,
      operationId: "AttachedDatabaseConfigurations_Delete",
      inputSchema: attachedDatabaseConfigurationScopeSchema,
      handler: (input) =>
        run(attachedDatabaseConfigurationScopeSchema, input, (p) =>
          client.attachedDatabaseConfigurationsDelete(p)
        ),
    },
    {
      name: "attached_database_configurations_get",
      description: "Returns an attached database configuration.",
      method: "GET",
      path: ATTACHED_CONFIG_PATH,
      operationId: "AttachedDatabaseConfigurations_Get",
      inputSchema: attachedDatabaseConfigurationScopeSchema,
      handler: (input) =>
        run(attachedDatabaseConfigurationScopeSchema, input, (p) => client.attachedDatabaseConfigurationsGet(p)),
    },
    {
      name: "attached_database_configurations_create_or_update",
      description: "Creates or updates an attached database configuration.",
      method: "PUT",
      path: ATTACHED_CONFIG_PATH,
      operationId: "AttachedDatabaseConfigurations_CreateOrUpdate",
      inputSchema: attachedDatabaseConfigurationBodySchema,
      handler: (input) =>
        run(attachedDatabaseConfigurationBodySchema, input, (p) =>
          client.attachedDatabaseConfigurationsCreateOrUpdate({
            ...p,
            body: asBody<AttachedDatabaseConfiguration>(p.body),
          })
        ),
    },
    {
      name: "databases_check_name_availability",
      description: "Checks that the database name is valid and is not already in use.",
      method: "POST",
      path: `${CLUSTER_PATH}/checkNameAvailability`,
      operationId: "Databases_CheckNameAvailability",
      inputSchema: clusterBodySchema,
      handler: (input) => run(clusterBodySchema, input, (p) => client.databasesCheckNameAvailability(p)),
    },
    {
      name: "cluster_principal_assignments_check_name_availability",
      description: "Checks that the principal assignment name is valid and is not already in use.",
      method: "POST",
      path: `${CLUSTER_PATH}/checkPrincipalAssignmentNameAvailability`,
      operationId: "ClusterPrincipalAssignments_CheckNameAvailability",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        run(clusterBodySchema, input, (p) => client.clusterPrincipalAssignmentsCheckNameAvailability(p)),
    },
    {
      name: "databases_list_by_cluster",
      description: "Returns the list of databases of the given Kusto cluster.",
      method: "GET",
      path: DATABASES_PATH,
      operationId: "Databases_ListByCluster",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.databasesListByCluster(p)),
    },
    {
      name: "databases_delete",
      description: "Deletes the database with the given name.",
      method: "DELETE",
      path: DATABASE_PATH,
      operationId: "Databases_Delete",
      inputSchema: databaseScopeSchema,
      handler: (input) => run(databaseScopeSchema, input, (p) => client.databasesDelete(p)),
    },
    {
      name: "databases_get",
      description: "Returns a database.",
      method: "GET",
      path: DATABASE_PATH,
      operationId: "Databases_Get",
      inputSchema: databaseScopeSchema,
      handler: (input) => run(databaseScopeSchema, input, (p) => client.databasesGet(p)),
    },
    {
      name: "databases_update",
      description: "Updates a database.",
      method: "PATCH",
      path: DATABASE_PATH,
      operationId: "Databases_Update",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        run(databaseBodySchema, input, (p) => client.databasesUpdate({ ...p, body: asBody<Database>(p.body) })),
    },
    {
      name: "databases_create_or_update",
      description: "Creates or updates a database.",
      method: "PUT",
      path: DATABASE_PATH,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        run(databaseBodySchema, input, (p) =>
          client.databasesCreateOrUpdate({ ...p, body: asBody<Database>(p.body) })
        ),
    },
    {
      name: "databases_add_principals",
      description: "Add Database principals permissions.",
      method: "POST",
      path: `${DATABASE_PATH}/addPrincipals`,
      operationId: "Databases_AddPrincipals",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        run(databaseBodySchema, input, (p) =>
          client.databasesAddPrincipals({ ...p, body: asBody<DatabasePrincipalList>(p.body) })
        ),
    },
    {
      name: "data_connections_check_name_availability",
      description: "Checks that the data connection name is valid and is not already in use.",
      method: "POST",
      path: `${DATABASE_PATH}/checkNameAvailability`,
      operationId: "DataConnections_CheckNameAvailability",
      inputSchema: databaseBodySchema,
      handler: (input) => run(databaseBodySchema, input, (p) => client.dataConnectionsCheckNameAvailability(p)),
    },
    {
      name: "database_principal_assignments_check_name_availability",
      description: "Checks that the database principal assignment is valid and is not already in use.",
      method: "POST",
      path: `${DATABASE_PATH}/checkPrincipalAssignmentNameAvailability`,
      operationId: "DatabasePrincipalAssignments_CheckNameAvailability",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        run(databaseBodySchema, input, (p) =>
          client.databasePrincipalAssignmentsCheckNameAvailability(p)
        ),
    },
    {
      name: "data_connections_data_connection_validation",
      description: "Checks that the data connection parameters are valid.",
      method: "POST",
      path: `${DATABASE_PATH}/dataConnectionValidation`,
      operationId: "DataConnections_dataConnectionValidation",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        run(databaseBodySchema, input, (p) => client.dataConnectionsDataConnectionValidation(p)),
    },
    {
      name: "data_connections_list_by_database",
      description: "Returns the list of data connections of the given Kusto database.",
      method: "GET",
      path: DATA_CONNECTIONS_PATH,
      operationId: "DataConnections_ListByDatabase",
      inputSchema: databaseScopeSchema,
      handler: (input) => run(databaseScopeSchema, input, (p) => client.dataConnectionsListByDatabase(p)),
    },
    {
      name: "data_connections_delete",
      description: "Deletes the data connection with the given name.",
      method: "DELETE",
      path: DATA_CONNECTION_PATH,
      operationId: "DataConnections_Delete",
      inputSchema: dataConnectionScopeSchema,
      handler: (input) => run(dataConnectionScopeSchema, input, (p) => client.dataConnectionsDelete(p)),
    },
    {
      name: "data_connections_get",
      description: "Returns a data connection.",
      method: "GET",
      path: DATA_CONNECTION_PATH,
      operationId: "DataConnections_Get",
      inputSchema: dataConnectionScopeSchema,
      handler: (input) => run(dataConnectionScopeSchema, input, (p) => client.dataConnectionsGet(p)),
    },
    {
      name: "data_connections_update",
      description: "Updates a data connection.",
      method: "PATCH",
      path: DATA_CONNECTION_PATH,
      operationId: "DataConnections_Update",
      inputSchema: dataConnectionBodySchema,
      handler: (input) =>
        run(dataConnectionBodySchema, input, (p) =>
          client.dataConnectionsUpdate({ ...p, body: asBody<DataConnection>(p.body) })
        ),
    },
    {
      name: "data_connections_create_or_update",
      description: "Creates or updates a data connection.",
      method: "PUT",
      path: DATA_CONNECTION_PATH,
      operationId: "DataConnections_CreateOrUpdate",
      inputSchema: dataConnectionBodySchema,
      handler: (input) =>
        run(dataConnectionBodySchema, input, (p) =>
          client.dataConnectionsCreateOrUpdate({ ...p, body: asBody<DataConnection>(p.body) })
        ),
    },
    {
      name: "databases_list_principals",
      description: "Returns a list of database principals of the given Kusto cluster and database.",
      method: "POST",
      path: `${DATABASE_PATH}/listPrincipals`,
      operationId: "Databases_ListPrincipals",
      inputSchema: databaseScopeSchema,
      handler: (input) => run(databaseScopeSchema, input, (p) => client.databasesListPrincipals(p)),
    },
    {
      name: "database_principal_assignments_list",
      description: "Lists all Kusto cluster database principalAssignments.",
      method: "GET",
      path: DB_PRINCIPAL_ASSIGNMENTS_PATH,
      operationId: "DatabasePrincipalAssignments_List",
      inputSchema: databaseScopeSchema,
      handler: (input) => run(databaseScopeSchema, input, (p) => client.databasePrincipalAssignmentsList(p)),
    },
    {
      name: "database_principal_assignments_delete",
      description: "Deletes a Kusto principalAssignment.",
      method: "DELETE",
      path: DB_PRINCIPAL_ASSIGNMENT_PATH,
      operationId: "DatabasePrincipalAssignments_Delete",
      inputSchema: databasePrincipalAssignmentScopeSchema,
      handler: (input) =>
        run(databasePrincipalAssignmentScopeSchema, input, (p) =>
          client.databasePrincipalAssignmentsDelete(p)
        ),
    },
    {
      name: "database_principal_assignments_get",
      description: "Gets a Kusto cluster database principalAssignment.",
      method: "GET",
      path: DB_PRINCIPAL_ASSIGNMENT_PATH,
      operationId: "DatabasePrincipalAssignments_Get",
      inputSchema: databasePrincipalAssignmentScopeSchema,
      handler: (input) =>
        run(databasePrincipalAssignmentScopeSchema, input, (p) => client.databasePrincipalAssignmentsGet(p)),
    },
    {
      name: "database_principal_assignments_create_or_update",
      description: "Creates a Kusto cluster database principalAssignment.",
      method: "PUT",
      path: DB_PRINCIPAL_ASSIGNMENT_PATH,
      operationId: "DatabasePrincipalAssignments_CreateOrUpdate",
      inputSchema: databasePrincipalAssignmentBodySchema,
      handler: (input) =>
        run(databasePrincipalAssignmentBodySchema, input, (p) =>
          client.databasePrincipalAssignmentsCreateOrUpdate({
            ...p,
            body: asBody<DatabasePrincipalAssignment>(p.body),
          })
        ),
    },
    {
      name: "databases_remove_principals",
      description: "Remove Database principals permissions.",
      method: "POST",
      path: `${DATABASE_PATH}/removePrincipals`,
      operationId: "Databases_RemovePrincipals",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        run(databaseBodySchema, input, (p) =>
          client.databasesRemovePrincipals({ ...p, body: asBody<DatabasePrincipalList>(p.body) })
        ),
    },
    {
      name: "clusters_detach_follower_databases",
      description: "Detaches all followers of a database owned by this cluster.",
      method: "POST",
      path: `${CLUSTER_PATH}/detachFollowerDatabases`,
      operationId: "Clusters_DetachFollowerDatabases",
      inputSchema: followerDatabaseSchema,
      handler: (input) =>
        run(followerDatabaseSchema, input, (p) =>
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
    },
    {
      name: "clusters_diagnose_virtual_network",
      description: "Diagnoses network connectivity status for external resources the service depends on.",
      method: "POST",
      path: `${CLUSTER_PATH}/diagnoseVirtualNetwork`,
      operationId: "Clusters_DiagnoseVirtualNetwork",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersDiagnoseVirtualNetwork(p)),
    },
    {
      name: "clusters_list_follower_databases",
      description: "Returns databases owned by this cluster that were followed by another cluster.",
      method: "POST",
      path: `${CLUSTER_PATH}/listFollowerDatabases`,
      operationId: "Clusters_ListFollowerDatabases",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersListFollowerDatabases(p)),
    },
    {
      name: "cluster_principal_assignments_list",
      description: "Lists all Kusto cluster principalAssignments.",
      method: "GET",
      path: CLUSTER_PRINCIPAL_ASSIGNMENTS_PATH,
      operationId: "ClusterPrincipalAssignments_List",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clusterPrincipalAssignmentsList(p)),
    },
    {
      name: "cluster_principal_assignments_delete",
      description: "Deletes a Kusto cluster principalAssignment.",
      method: "DELETE",
      path: CLUSTER_PRINCIPAL_ASSIGNMENT_PATH,
      operationId: "ClusterPrincipalAssignments_Delete",
      inputSchema: clusterPrincipalAssignmentScopeSchema,
      handler: (input) =>
        run(clusterPrincipalAssignmentScopeSchema, input, (p) => client.clusterPrincipalAssignmentsDelete(p)),
    },
    {
      name: "cluster_principal_assignments_get",
      description: "Gets a Kusto cluster principalAssignment.",
      method: "GET",
      path: CLUSTER_PRINCIPAL_ASSIGNMENT_PATH,
      operationId: "ClusterPrincipalAssignments_Get",
      inputSchema: clusterPrincipalAssignmentScopeSchema,
      handler: (input) =>
        run(clusterPrincipalAssignmentScopeSchema, input, (p) => client.clusterPrincipalAssignmentsGet(p)),
    },
    {
      name: "cluster_principal_assignments_create_or_update",
      description: "Creates a Kusto cluster principalAssignment.",
      method: "PUT",
      path: CLUSTER_PRINCIPAL_ASSIGNMENT_PATH,
      operationId: "ClusterPrincipalAssignments_CreateOrUpdate",
      inputSchema: clusterPrincipalAssignmentBodySchema,
      handler: (input) =>
        run(clusterPrincipalAssignmentBodySchema, input, (p) =>
          client.clusterPrincipalAssignmentsCreateOrUpdate({
            ...p,
            body: asBody<ClusterPrincipalAssignment>(p.body),
          })
        ),
    },
    {
      name: "clusters_list_skus_by_resource",
      description: "Returns the SKUs available for the provided resource.",
      method: "GET",
      path: `${CLUSTER_PATH}/skus`,
      operationId: "Clusters_ListSkusByResource",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersListSkusByResource(p)),
    },
    {
      name: "clusters_start",
      description: "Starts a Kusto cluster.",
      method: "POST",
      path: `${CLUSTER_PATH}/start`,
      operationId: "Clusters_Start",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersStart(p)),
    },
    {
      name: "clusters_stop",
      description: "Stops a Kusto cluster.",
      method: "POST",
      path: `${CLUSTER_PATH}/stop`,
      operationId: "Clusters_Stop",
      inputSchema: clusterScopeSchema,
      handler: (input) => run(clusterScopeSchema, input, (p) => client.clustersStop(p)),
    },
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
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
