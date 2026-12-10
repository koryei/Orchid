import { z } from "zod";
import {
  ApiError,
  KustoManagementClient,
  type CheckNameResult,
  type Cluster,
  type ClusterCheckNameRequest,
  type ClusterListResult,
  type ClusterUpdate,
  type Database,
  type DatabaseCheckNameRequest,
  type DatabaseListResult,
  type DatabasePrincipalListRequest,
  type DatabasePrincipalListResult,
  type DatabaseUpdate,
  type EventHubConnection,
  type EventHubConnectionListResult,
  type EventHubConnectionUpdate,
  type EventHubConnectionValidation,
  type EventHubConnectionValidationListResult,
  type ListResourceSkusResult,
  type ListSkusResult,
  type OperationListResult,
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

/** Semantic MCP server exposing every operation of the Azure Kusto management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2018-09-07-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTERS_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters";
const DATABASE_BASE = `${CLUSTERS_BASE}/{clusterName}/databases/{databaseName}`;
const EVENT_HUB_BASE = `${DATABASE_BASE}/eventhubconnections/{eventHubConnectionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group containing the Kusto cluster.");
const clusterNameSchema = z.string().min(1).describe("The name of the Kusto cluster.");
const databaseNameSchema = z.string().min(1).describe("The name of the database in the Kusto cluster.");
const eventHubConnectionNameSchema = z.string().min(1).describe("The name of the event hub connection.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");
const skuSchema = z
  .object({
    name: z.enum(["KC8", "KC16", "KS8", "KS16", "D13_v2", "D14_v2", "L8", "L16"]).optional(),
    tier: z.enum(["Standard"]).optional(),
    capacity: z.number().int().optional(),
  })
  .strict();
const trustedExternalTenantSchema = z.object({ value: z.string().optional() }).strict();
const clusterPropertiesSchema = z
  .object({
    state: z
      .enum(["Creating", "Unavailable", "Running", "Deleting", "Deleted", "Stopping", "Stopped", "Starting"])
      .optional(),
    provisioningState: z.enum(["Running", "Creating", "Deleting", "Succeeded", "Failed"]).optional(),
    uri: z.string().optional(),
    dataIngestionUri: z.string().optional(),
    trustedExternalTenants: z.array(trustedExternalTenantSchema).optional(),
  })
  .strict();
const databaseStatisticsSchema = z.object({ size: z.number().optional() }).strict();
const databasePropertiesSchema = z
  .object({
    softDeletePeriodInDays: z.number().int().optional(),
    hotCachePeriodInDays: z.number().int().optional(),
    provisioningState: z.enum(["Running", "Creating", "Deleting", "Succeeded", "Failed"]).optional(),
    statistics: databaseStatisticsSchema.optional(),
  })
  .strict();
const eventHubConnectionPropertiesSchema = z
  .object({
    eventHubResourceId: z.string().optional(),
    consumerGroup: z.string().optional(),
    tableName: z.string().optional(),
    mappingRuleName: z.string().optional(),
    dataFormat: z.enum(["MULTIJSON", "JSON", "CSV"]).optional(),
  })
  .strict();

const clusterSchema: z.ZodType<Cluster> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().describe("The geo-location where the resource lives"),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    sku: skuSchema.describe("The SKU of the cluster."),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const clusterUpdateSchema: z.ZodType<ClusterUpdate> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    sku: skuSchema.optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const databaseSchema: z.ZodType<Database> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().describe("The geo-location where the resource lives"),
    tags: tagsSchema.optional(),
    etag: z.string().optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const databaseUpdateSchema: z.ZodType<DatabaseUpdate> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    etag: z.string().optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const eventHubConnectionSchema: z.ZodType<EventHubConnection> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    properties: eventHubConnectionPropertiesSchema.optional(),
  })
  .strict();

const eventHubConnectionUpdateSchema: z.ZodType<EventHubConnectionUpdate> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    properties: eventHubConnectionPropertiesSchema.optional(),
  })
  .strict();

const databasePrincipalSchema = z
  .object({
    name: z.string().optional(),
    role: z.enum(["Admin", "Ingestor", "Monitor", "User", "UnrestrictedViewers", "Viewer"]).optional(),
    type: z.enum(["App", "Group", "User"]).optional(),
    fqn: z.string().optional(),
    email: z.string().optional(),
    appId: z.string().optional(),
  })
  .strict();

const databasePrincipalListRequestSchema: z.ZodType<DatabasePrincipalListRequest> = z
  .object({ value: z.array(databasePrincipalSchema).optional() })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const clusterScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
  })
  .strict();
const databaseScopeSchema = clusterScopeSchema.extend({ databaseName: databaseNameSchema }).strict();
const eventHubScopeSchema = databaseScopeSchema
  .extend({ eventHubConnectionName: eventHubConnectionNameSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KustoManagementClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists available operations for the Microsoft.Kusto provider.",
      method: "GET",
      path: "/providers/Microsoft.Kusto/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "clusters_list",
      description: "Lists all Kusto clusters within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters",
      operationId: "Clusters_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ClusterListResult> => client.listClusters(parsed.subscriptionId)
        ),
    },
    {
      name: "clusters_check_name_availability",
      description: "Checks that the cluster name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
      operationId: "Clusters_CheckNameAvailability",
      inputSchema: subscriptionScopeSchema.extend({
        location: z.string().min(1).describe("Azure location."),
        body: z
          .object({ name: z.string(), type: z.enum(["Microsoft.Kusto/clusters"]) })
          .strict()
          .describe("The name of the cluster."),
      }),
      handler: (input) => {
        const schema = subscriptionScopeSchema.extend({
          location: z.string().min(1),
          body: z.object({ name: z.string(), type: z.enum(["Microsoft.Kusto/clusters"]) }).strict(),
        });
        return run(
          schema,
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.checkClusterNameAvailability(
              parsed.subscriptionId,
              parsed.location,
              parsed.body as ClusterCheckNameRequest
            )
        );
      },
    },
    {
      name: "clusters_list_skus",
      description: "Lists eligible SKUs for the Kusto resource provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
      operationId: "Clusters_ListSkus",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<ListSkusResult> => client.listSkus(parsed.subscriptionId)
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists all Kusto clusters within a resource group.",
      method: "GET",
      path: CLUSTERS_BASE,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
          .strict();
        return run(
          schema,
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.listClustersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        );
      },
    },
    {
      name: "clusters_delete",
      description: "Deletes a Kusto cluster.",
      method: "DELETE",
      path: `${CLUSTERS_BASE}/{clusterName}`,
      operationId: "Clusters_Delete",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(clusterScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
    {
      name: "clusters_get",
      description: "Gets a Kusto cluster.",
      method: "GET",
      path: `${CLUSTERS_BASE}/{clusterName}`,
      operationId: "Clusters_Get",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.getCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "clusters_update",
      description: "Updates a Kusto cluster.",
      method: "PATCH",
      path: `${CLUSTERS_BASE}/{clusterName}`,
      operationId: "Clusters_Update",
      inputSchema: clusterScopeSchema.extend({
        body: clusterUpdateSchema.describe("The Kusto cluster parameters supplied to the Update operation."),
      }),
      handler: (input) => {
        const schema = clusterScopeSchema.extend({ body: clusterUpdateSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<Cluster> =>
            client.updateCluster(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        );
      },
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Kusto cluster.",
      method: "PUT",
      path: `${CLUSTERS_BASE}/{clusterName}`,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: clusterScopeSchema.extend({
        body: clusterSchema.describe(
          "The Kusto cluster parameters supplied to the CreateOrUpdate operation."
        ),
      }),
      handler: (input) => {
        const schema = clusterScopeSchema.extend({ body: clusterSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<Cluster> =>
            client.createOrUpdateCluster(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        );
      },
    },
    {
      name: "databases_check_name_availability",
      description: "Checks that the database name is valid and is not already in use.",
      method: "POST",
      path: `${CLUSTERS_BASE}/{clusterName}/checkNameAvailability`,
      operationId: "Databases_CheckNameAvailability",
      inputSchema: clusterScopeSchema.extend({
        body: z
          .object({ name: z.string(), type: z.enum(["Microsoft.Kusto/clusters/databases"]) })
          .strict()
          .describe("The name of the database."),
      }),
      handler: (input) => {
        const schema = clusterScopeSchema.extend({
          body: z.object({ name: z.string(), type: z.enum(["Microsoft.Kusto/clusters/databases"]) }).strict(),
        });
        return run(
          schema,
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.checkDatabaseNameAvailability(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body as DatabaseCheckNameRequest
            )
        );
      },
    },
    {
      name: "databases_list_by_cluster",
      description: "Returns the list of databases of the given Kusto cluster.",
      method: "GET",
      path: `${CLUSTERS_BASE}/{clusterName}/databases`,
      operationId: "Databases_ListByCluster",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<DatabaseListResult> =>
            client.listDatabases(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes the database with the given name.",
      method: "DELETE",
      path: DATABASE_BASE,
      operationId: "Databases_Delete",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(databaseScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteDatabase(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName
          );
          return null;
        }),
    },
    {
      name: "databases_get",
      description: "Returns a database.",
      method: "GET",
      path: DATABASE_BASE,
      operationId: "Databases_Get",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<Database> =>
            client.getDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "databases_update",
      description: "Updates a database.",
      method: "PATCH",
      path: DATABASE_BASE,
      operationId: "Databases_Update",
      inputSchema: databaseScopeSchema.extend({
        body: databaseUpdateSchema.describe(
          "The database parameters supplied to the Update operation."
        ),
      }),
      handler: (input) => {
        const schema = databaseScopeSchema.extend({ body: databaseUpdateSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<Database> =>
            client.updateDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        );
      },
    },
    {
      name: "databases_create_or_update",
      description: "Creates or updates a database.",
      method: "PUT",
      path: DATABASE_BASE,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: databaseScopeSchema.extend({
        body: databaseSchema.describe(
          "The database parameters supplied to the CreateOrUpdate operation."
        ),
      }),
      handler: (input) => {
        const schema = databaseScopeSchema.extend({ body: databaseSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<Database> =>
            client.createOrUpdateDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        );
      },
    },
    {
      name: "databases_add_principals",
      description: "Add database principals permissions.",
      method: "POST",
      path: `${DATABASE_BASE}/addPrincipals`,
      operationId: "Databases_AddPrincipals",
      inputSchema: databaseScopeSchema.extend({
        body: databasePrincipalListRequestSchema.describe("List of database principals to add."),
      }),
      handler: (input) => {
        const schema = databaseScopeSchema.extend({ body: databasePrincipalListRequestSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.addPrincipals(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        );
      },
    },
    {
      name: "event_hub_connections_validation",
      description: "Checks that the Event Hub data connection parameters are valid.",
      method: "POST",
      path: `${DATABASE_BASE}/eventhubConnectionValidation`,
      operationId: "EventHubConnections_eventhubConnectionValidation",
      inputSchema: databaseScopeSchema.extend({
        body: z
          .object({
            eventhubConnectionName: z.string().optional(),
            properties: eventHubConnectionPropertiesSchema.optional(),
          })
          .strict()
          .describe("The Event Hub connection parameters supplied to the validation operation."),
      }),
      handler: (input) => {
        const schema = databaseScopeSchema.extend({
          body: z
            .object({
              eventhubConnectionName: z.string().optional(),
              properties: eventHubConnectionPropertiesSchema.optional(),
            })
            .strict(),
        });
        return run(
          schema,
          input,
          async (parsed): Promise<EventHubConnectionValidationListResult> =>
            client.validateEventHubConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body as EventHubConnectionValidation
            )
        );
      },
    },
    {
      name: "event_hub_connections_list_by_database",
      description: "Returns the list of Event Hub connections of the given Kusto database.",
      method: "GET",
      path: `${DATABASE_BASE}/eventhubconnections`,
      operationId: "EventHubConnections_ListByDatabase",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<EventHubConnectionListResult> =>
            client.listEventHubConnections(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "event_hub_connections_delete",
      description: "Deletes the Event Hub connection with the given name.",
      method: "DELETE",
      path: EVENT_HUB_BASE,
      operationId: "EventHubConnections_Delete",
      inputSchema: eventHubScopeSchema,
      handler: (input) =>
        run(eventHubScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteEventHubConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName,
            parsed.eventHubConnectionName
          );
          return null;
        }),
    },
    {
      name: "event_hub_connections_get",
      description: "Returns an Event Hub connection.",
      method: "GET",
      path: EVENT_HUB_BASE,
      operationId: "EventHubConnections_Get",
      inputSchema: eventHubScopeSchema,
      handler: (input) =>
        run(
          eventHubScopeSchema,
          input,
          async (parsed): Promise<EventHubConnection> =>
            client.getEventHubConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.eventHubConnectionName
            )
        ),
    },
    {
      name: "event_hub_connections_update",
      description: "Updates an Event Hub connection.",
      method: "PATCH",
      path: EVENT_HUB_BASE,
      operationId: "EventHubConnections_Update",
      inputSchema: eventHubScopeSchema.extend({
        body: eventHubConnectionUpdateSchema.describe(
          "The Event Hub connection parameters supplied to the Update operation."
        ),
      }),
      handler: (input) => {
        const schema = eventHubScopeSchema.extend({ body: eventHubConnectionUpdateSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<EventHubConnection> =>
            client.updateEventHubConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.eventHubConnectionName,
              parsed.body
            )
        );
      },
    },
    {
      name: "event_hub_connections_create_or_update",
      description: "Creates or updates an Event Hub connection.",
      method: "PUT",
      path: EVENT_HUB_BASE,
      operationId: "EventHubConnections_CreateOrUpdate",
      inputSchema: eventHubScopeSchema.extend({
        body: eventHubConnectionSchema.describe(
          "The Event Hub connection parameters supplied to the CreateOrUpdate operation."
        ),
      }),
      handler: (input) => {
        const schema = eventHubScopeSchema.extend({ body: eventHubConnectionSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<EventHubConnection> =>
            client.createOrUpdateEventHubConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.eventHubConnectionName,
              parsed.body
            )
        );
      },
    },
    {
      name: "databases_list_principals",
      description: "Returns a list of database principals of the given Kusto cluster and database.",
      method: "POST",
      path: `${DATABASE_BASE}/listPrincipals`,
      operationId: "Databases_ListPrincipals",
      inputSchema: databaseScopeSchema,
      handler: (input) =>
        run(
          databaseScopeSchema,
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.listPrincipals(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "databases_remove_principals",
      description: "Remove database principals permissions.",
      method: "POST",
      path: `${DATABASE_BASE}/removePrincipals`,
      operationId: "Databases_RemovePrincipals",
      inputSchema: databaseScopeSchema.extend({
        body: databasePrincipalListRequestSchema.describe("List of database principals to remove."),
      }),
      handler: (input) => {
        const schema = databaseScopeSchema.extend({ body: databasePrincipalListRequestSchema });
        return run(
          schema,
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.removePrincipals(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        );
      },
    },
    {
      name: "clusters_list_skus_by_resource",
      description: "Returns the SKUs available for the provided resource.",
      method: "GET",
      path: `${CLUSTERS_BASE}/{clusterName}/skus`,
      operationId: "Clusters_ListSkusByResource",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<ListResourceSkusResult> =>
            client.listSkusByResource(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName
            )
        ),
    },
    {
      name: "clusters_start",
      description: "Starts a Kusto cluster.",
      method: "POST",
      path: `${CLUSTERS_BASE}/{clusterName}/start`,
      operationId: "Clusters_Start",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(clusterScopeSchema, input, async (parsed): Promise<null> => {
          await client.startCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
    {
      name: "clusters_stop",
      description: "Stops a Kusto cluster.",
      method: "POST",
      path: `${CLUSTERS_BASE}/{clusterName}/stop`,
      operationId: "Clusters_Stop",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(clusterScopeSchema, input, async (parsed): Promise<null> => {
          await client.stopCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KustoManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KustoManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KustoManagementClient());
