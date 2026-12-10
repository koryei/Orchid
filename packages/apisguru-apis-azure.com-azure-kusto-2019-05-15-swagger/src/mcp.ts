import { z } from "zod";
import { ApiError, OrchidClient, type KustoBody } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2019-05-15-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto";
const GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto";
const CLUSTER_BASE = `${GROUP_BASE}/clusters/{clusterName}`;
const DATABASE_BASE = `${CLUSTER_BASE}/databases/{databaseName}`;
const DATA_CONNECTION_BASE = `${DATABASE_BASE}/dataConnections/{dataConnectionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group containing the Kusto cluster.");

const clusterNameSchema = z
  .string()
  .min(3)
  .max(22)
  .regex(/^[a-z][a-z0-9]*$/)
  .describe("The name of the Kusto cluster: 3-22 lowercase alphanumeric characters.");

const databaseNameSchema = z
  .string()
  .min(1)
  .max(260)
  .describe("The name of the database in the Kusto cluster.");

const dataConnectionNameSchema = z
  .string()
  .min(1)
  .max(260)
  .describe("The name of the data connection.");

const locationSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Azure location, for example West US.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-05-15).");

const bodySchema = z.record(z.unknown()).describe("JSON request body forwarded verbatim to the API.");

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    body: bodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: bodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const databaseBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    body: bodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dataConnectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    dataConnectionName: dataConnectionNameSchema,
    apiVersion: apiVersionSchema,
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
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  call: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await call(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists the available operations for the Microsoft.Kusto resource provider.",
      method: "GET",
      path: "/providers/Microsoft.Kusto/operations",
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        execute(noParamsSchema, input, (parsed) => client.operationsList({ apiVersion: parsed.apiVersion })),
    },
    {
      name: "clusters_list",
      description: "Lists all Kusto clusters within a subscription.",
      method: "GET",
      path: `${SUB_BASE}/clusters`,
      operationId: "Clusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        execute(subscriptionSchema, input, (parsed) =>
          client.clustersList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_check_name_availability",
      description: "Checks that a cluster name is valid and is not already in use.",
      method: "POST",
      path: `${SUB_BASE}/locations/{location}/checkNameAvailability`,
      operationId: "Clusters_CheckNameAvailability",
      inputSchema: locationBodySchema,
      handler: (input) =>
        execute(locationBodySchema, input, (parsed) =>
          client.clustersCheckNameAvailability(
            parsed.subscriptionId,
            parsed.location,
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_list_skus",
      description: "Lists the eligible SKUs for the Kusto resource provider.",
      method: "GET",
      path: `${SUB_BASE}/skus`,
      operationId: "Clusters_ListSkus",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        execute(subscriptionSchema, input, (parsed) =>
          client.clustersListSkus(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists all Kusto clusters within a resource group.",
      method: "GET",
      path: `${GROUP_BASE}/clusters`,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        execute(resourceGroupSchema, input, (parsed) =>
          client.clustersListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Kusto cluster (long running operation).",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "Clusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        execute(clusterSchema, input, (parsed) =>
          client.clustersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_get",
      description: "Gets a Kusto cluster.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "Clusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        execute(clusterSchema, input, (parsed) =>
          client.clustersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_update",
      description: "Updates a Kusto cluster (long running operation).",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "Clusters_Update",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        execute(clusterBodySchema, input, (parsed) =>
          client.clustersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Kusto cluster (long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        execute(clusterBodySchema, input, (parsed) =>
          client.clustersCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_check_name_availability",
      description: "Checks that a database name is valid and is not already in use.",
      method: "POST",
      path: `${CLUSTER_BASE}/checkNameAvailability`,
      operationId: "Databases_CheckNameAvailability",
      inputSchema: clusterBodySchema,
      handler: (input) =>
        execute(clusterBodySchema, input, (parsed) =>
          client.databasesCheckNameAvailability(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_list_by_cluster",
      description: "Returns the list of databases of the given Kusto cluster.",
      method: "GET",
      path: `${CLUSTER_BASE}/databases`,
      operationId: "Databases_ListByCluster",
      inputSchema: clusterSchema,
      handler: (input) =>
        execute(clusterSchema, input, (parsed) =>
          client.databasesListByCluster(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes the database with the given name (long running operation).",
      method: "DELETE",
      path: DATABASE_BASE,
      operationId: "Databases_Delete",
      inputSchema: databaseSchema,
      handler: (input) =>
        execute(databaseSchema, input, (parsed) =>
          client.databasesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_get",
      description: "Returns a database.",
      method: "GET",
      path: DATABASE_BASE,
      operationId: "Databases_Get",
      inputSchema: databaseSchema,
      handler: (input) =>
        execute(databaseSchema, input, (parsed) =>
          client.databasesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_update",
      description: "Updates a database (long running operation).",
      method: "PATCH",
      path: DATABASE_BASE,
      operationId: "Databases_Update",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        execute(databaseBodySchema, input, (parsed) =>
          client.databasesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates or updates a database (long running operation).",
      method: "PUT",
      path: DATABASE_BASE,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        execute(databaseBodySchema, input, (parsed) =>
          client.databasesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_add_principals",
      description: "Adds database principals permissions.",
      method: "POST",
      path: `${DATABASE_BASE}/addPrincipals`,
      operationId: "Databases_AddPrincipals",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        execute(databaseBodySchema, input, (parsed) =>
          client.databasesAddPrincipals(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_check_name_availability",
      description: "Checks that a data connection name is valid and is not already in use.",
      method: "POST",
      path: `${DATABASE_BASE}/checkNameAvailability`,
      operationId: "DataConnections_CheckNameAvailability",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        execute(databaseBodySchema, input, (parsed) =>
          client.dataConnectionsCheckNameAvailability(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_data_connection_validation",
      description: "Checks that the data connection parameters are valid.",
      method: "POST",
      path: `${DATABASE_BASE}/dataConnectionValidation`,
      operationId: "DataConnections_dataConnectionValidation",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        execute(databaseBodySchema, input, (parsed) =>
          client.dataConnectionValidation(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_list_by_database",
      description: "Returns the list of data connections of the given Kusto database.",
      method: "GET",
      path: `${DATABASE_BASE}/dataConnections`,
      operationId: "DataConnections_ListByDatabase",
      inputSchema: databaseSchema,
      handler: (input) =>
        execute(databaseSchema, input, (parsed) =>
          client.dataConnectionsListByDatabase(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_delete",
      description: "Deletes the data connection with the given name (long running operation).",
      method: "DELETE",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_Delete",
      inputSchema: dataConnectionSchema,
      handler: (input) =>
        execute(dataConnectionSchema, input, (parsed) =>
          client.dataConnectionsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
              dataConnectionName: parsed.dataConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_get",
      description: "Returns a data connection.",
      method: "GET",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_Get",
      inputSchema: dataConnectionSchema,
      handler: (input) =>
        execute(dataConnectionSchema, input, (parsed) =>
          client.dataConnectionsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
              dataConnectionName: parsed.dataConnectionName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_update",
      description: "Updates a data connection (long running operation).",
      method: "PATCH",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_Update",
      inputSchema: dataConnectionBodySchema,
      handler: (input) =>
        execute(dataConnectionBodySchema, input, (parsed) =>
          client.dataConnectionsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
              dataConnectionName: parsed.dataConnectionName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "data_connections_create_or_update",
      description: "Creates or updates a data connection (long running operation).",
      method: "PUT",
      path: DATA_CONNECTION_BASE,
      operationId: "DataConnections_CreateOrUpdate",
      inputSchema: dataConnectionBodySchema,
      handler: (input) =>
        execute(dataConnectionBodySchema, input, (parsed) =>
          client.dataConnectionsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
              dataConnectionName: parsed.dataConnectionName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_list_principals",
      description: "Returns a list of database principals of the given Kusto cluster and database.",
      method: "POST",
      path: `${DATABASE_BASE}/listPrincipals`,
      operationId: "Databases_ListPrincipals",
      inputSchema: databaseSchema,
      handler: (input) =>
        execute(databaseSchema, input, (parsed) =>
          client.databasesListPrincipals(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "databases_remove_principals",
      description: "Removes database principals permissions.",
      method: "POST",
      path: `${DATABASE_BASE}/removePrincipals`,
      operationId: "Databases_RemovePrincipals",
      inputSchema: databaseBodySchema,
      handler: (input) =>
        execute(databaseBodySchema, input, (parsed) =>
          client.databasesRemovePrincipals(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              databaseName: parsed.databaseName,
            },
            parsed.body as KustoBody,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_list_skus_by_resource",
      description: "Returns the SKUs available for the provided Kusto cluster resource.",
      method: "GET",
      path: `${CLUSTER_BASE}/skus`,
      operationId: "Clusters_ListSkusByResource",
      inputSchema: clusterSchema,
      handler: (input) =>
        execute(clusterSchema, input, (parsed) =>
          client.clustersListSkusByResource(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_start",
      description: "Starts a Kusto cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER_BASE}/start`,
      operationId: "Clusters_Start",
      inputSchema: clusterSchema,
      handler: (input) =>
        execute(clusterSchema, input, (parsed) =>
          client.clustersStart(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_stop",
      description: "Stops a Kusto cluster (long running operation).",
      method: "POST",
      path: `${CLUSTER_BASE}/stop`,
      operationId: "Clusters_Stop",
      inputSchema: clusterSchema,
      handler: (input) =>
        execute(clusterSchema, input, (parsed) =>
          client.clustersStop(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
