import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameResult,
  type ClientOptions,
  type Cluster,
  type ClusterListResult,
  type Database,
  type DatabaseListResult,
  type DatabasePrincipalListResult,
  type EventHubConnection,
  type EventHubConnectionListResult,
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

/** Semantic MCP server exposing every operation of the Kusto management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2017-09-07-privatepreview-swagger";
const SERVER_VERSION = "0.0.1";

const OPS = "/providers/Microsoft.Kusto/operations";
const SUB = "/subscriptions/{subscriptionId}";
const CLUSTERS = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters`;
const CLUSTER = `${CLUSTERS}/{clusterName}`;
const DATABASES = `${CLUSTER}/databases`;
const DATABASE = `${DATABASES}/{databaseName}`;
const EVENT_HUB_CONNECTIONS = `${DATABASE}/eventhubconnections`;
const EVENT_HUB_CONNECTION = `${EVENT_HUB_CONNECTIONS}/{eventHubConnectionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group containing the Kusto cluster");

const clusterNameSchema = z.string().min(1).describe("The name of the Kusto cluster");

const databaseNameSchema = z.string().min(1).describe("The name of the database in the Kusto cluster");

const eventHubConnectionNameSchema = z.string().min(1).describe("The name of the event hub connection");

const clusterPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
  })
  .strict();

const databasePathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
  })
  .strict();

const eventHubConnectionPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    databaseName: databaseNameSchema,
    eventHubConnectionName: eventHubConnectionNameSchema,
  })
  .strict();

const subscriptionPathSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("SKU capacity"),
    name: z
      .enum(["KC8", "KC16", "KS8", "KS16", "D13_v2", "D14_v2", "L8", "L16"])
      .describe("SKU name"),
    tier: z.enum(["Standard"]).describe("SKU tier"),
  })
  .strict()
  .describe("SKU of the Kusto cluster");

const trustedExternalTenantSchema = z
  .object({ value: z.string().optional().describe("GUID representing an external tenant") })
  .strict();

const clusterPropertiesSchema = z
  .object({
    dataIngestionUri: z.string().optional().describe("The cluster data ingestion URI"),
    provisioningState: z
      .enum(["Running", "Creating", "Deleting", "Succeeded", "Failed"])
      .optional()
      .describe("The provisioned state of the resource"),
    state: z
      .enum(["Creating", "Unavailable", "Running", "Deleting", "Deleted", "Stopping", "Stopped", "Starting"])
      .optional()
      .describe("The state of the resource"),
    trustedExternalTenants: z.array(trustedExternalTenantSchema).optional(),
    uri: z.string().optional().describe("The cluster URI"),
  })
  .strict()
  .describe("Properties of the Kusto cluster");

const clusterSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional(),
    properties: clusterPropertiesSchema.optional(),
    sku: skuSchema,
  })
  .strict()
  .describe("Class representing a Kusto cluster");

const clusterUpdateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: clusterPropertiesSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict()
  .describe("Class representing an update to a Kusto cluster");

const databaseStatisticsSchema = z
  .object({ size: z.number().optional().describe("The database size in bytes") })
  .strict();

const databasePropertiesSchema = z
  .object({
    hotCachePeriodInDays: z.number().int().optional().describe("Days of data kept in cache for fast queries"),
    provisioningState: z
      .enum(["Running", "Creating", "Deleting", "Succeeded", "Failed"])
      .optional()
      .describe("The provisioned state of the resource"),
    softDeletePeriodInDays: z
      .number()
      .int()
      .describe("The number of days data should be kept before being inaccessible to queries"),
    statistics: databaseStatisticsSchema.optional(),
  })
  .strict()
  .describe("Properties of the Kusto database");

const databaseSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict()
  .describe("Class representing a Kusto database");

const databaseUpdateSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    properties: databasePropertiesSchema.optional(),
  })
  .strict()
  .describe("Class representing an update to a Kusto database");

const databasePrincipalSchema = z
  .object({
    appId: z.string().optional().describe("Application id - relevant only for application principal type"),
    email: z.string().optional().describe("Database principal email if exists"),
    fqn: z.string().optional().describe("Database principal fully qualified name"),
    name: z.string().describe("Database principal name"),
    role: z
      .enum(["Admin", "Ingestor", "Monitor", "User", "UnrestrictedViewers", "Viewer"])
      .describe("Database principal role"),
    type: z.enum(["App", "Group", "User"]).describe("Database principal type"),
  })
  .strict();

const databasePrincipalListRequestSchema = z
  .object({ value: z.array(databasePrincipalSchema).optional() })
  .strict()
  .describe("The list Kusto database principals operation request");

const eventHubConnectionPropertiesSchema = z
  .object({
    consumerGroup: z.string().min(1).describe("The event hub consumer group"),
    dataFormat: z
      .enum(["MULTIJSON", "JSON", "CSV"])
      .optional()
      .describe("The data format of the message"),
    eventHubResourceId: z
      .string()
      .min(1)
      .describe("The resource ID of the event hub to be used to create a data connection"),
    mappingRuleName: z.string().optional().describe("The mapping rule to be used to ingest the data"),
    tableName: z.string().optional().describe("The table where the data should be ingested"),
  })
  .strict();

const eventHubConnectionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    properties: eventHubConnectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("Class representing an event hub connection");

const eventHubConnectionUpdateSchema = eventHubConnectionSchema
  .describe("Class representing an update to event hub connection");

const eventHubConnectionValidationSchema = z
  .object({
    eventhubConnectionName: z.string().optional().describe("The name of the event hub connection"),
    properties: eventHubConnectionPropertiesSchema.optional(),
  })
  .strict()
  .describe("Class representing an event hub connection validation");

const clusterCheckNameRequestSchema = z
  .object({
    name: z.string().describe("Cluster name"),
    type: z.literal("Microsoft.Kusto/clusters").describe("The type of resource, Microsoft.Kusto/clusters"),
  })
  .strict();

const databaseCheckNameRequestSchema = z
  .object({
    name: z.string().describe("Database name"),
    type: z.literal("Microsoft.Kusto/clusters/databases").describe("The type of resource"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Lists available operations for the Microsoft.Kusto provider from GET ${OPS}.`,
      method: "GET",
      path: OPS,
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        run(z.object({}).strict(), input, async (): Promise<OperationListResult> => client.operationsList()),
    },
    {
      name: "clusters_list",
      description: "Lists all Kusto clusters within a subscription.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Kusto/clusters`,
      operationId: "Clusters_List",
      inputSchema: subscriptionPathSchema,
      handler: (input) =>
        run(subscriptionPathSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersList(parsed.subscriptionId)
        ),
    },
    {
      name: "clusters_check_name_availability",
      description: "Checks that the cluster name is valid and is not already in use.",
      method: "POST",
      path: `${SUB}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability`,
      operationId: "Clusters_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: z.string().min(1).describe("Azure location"),
          body: clusterCheckNameRequestSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: z.string().min(1),
              body: clusterCheckNameRequestSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.clustersCheckNameAvailability(parsed.subscriptionId, parsed.location, parsed.body)
        ),
    },
    {
      name: "clusters_list_skus",
      description: "Lists eligible SKUs for the Kusto resource provider.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Kusto/skus`,
      operationId: "Clusters_ListSkus",
      inputSchema: subscriptionPathSchema,
      handler: (input) =>
        run(subscriptionPathSchema, input, async (parsed): Promise<ListSkusResult> =>
          client.clustersListSkus(parsed.subscriptionId)
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists all Kusto clusters within a resource group.",
      method: "GET",
      path: CLUSTERS,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema }).strict(),
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.clustersListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Kusto cluster.",
      method: "DELETE",
      path: CLUSTER,
      operationId: "Clusters_Delete",
      inputSchema: clusterPathSchema,
      handler: (input) =>
        run(clusterPathSchema, input, async (parsed): Promise<void> => client.clustersDelete(parsed)),
    },
    {
      name: "clusters_get",
      description: "Gets a Kusto cluster.",
      method: "GET",
      path: CLUSTER,
      operationId: "Clusters_Get",
      inputSchema: clusterPathSchema,
      handler: (input) =>
        run(clusterPathSchema, input, async (parsed): Promise<Cluster> => client.clustersGet(parsed)),
    },
    {
      name: "clusters_update",
      description: "Updates a Kusto cluster.",
      method: "PATCH",
      path: CLUSTER,
      operationId: "Clusters_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          body: clusterUpdateSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              body: clusterUpdateSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Kusto cluster.",
      method: "PUT",
      path: CLUSTER,
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          body: clusterSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              body: clusterSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Cluster> =>
            client.clustersCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "databases_check_name_availability",
      description: "Checks that the database name is valid and is not already in use.",
      method: "POST",
      path: `${CLUSTER}/checkNameAvailability`,
      operationId: "Databases_CheckNameAvailability",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          body: databaseCheckNameRequestSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              body: databaseCheckNameRequestSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.databasesCheckNameAvailability(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "databases_list_by_cluster",
      description: "Returns the list of databases of the given Kusto cluster.",
      method: "GET",
      path: DATABASES,
      operationId: "Databases_ListByCluster",
      inputSchema: clusterPathSchema,
      handler: (input) =>
        run(clusterPathSchema, input, async (parsed): Promise<DatabaseListResult> =>
          client.databasesListByCluster(parsed)
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes the database with the given name.",
      method: "DELETE",
      path: DATABASE,
      operationId: "Databases_Delete",
      inputSchema: databasePathSchema,
      handler: (input) =>
        run(databasePathSchema, input, async (parsed): Promise<void> => client.databasesDelete(parsed)),
    },
    {
      name: "databases_get",
      description: "Returns a database.",
      method: "GET",
      path: DATABASE,
      operationId: "Databases_Get",
      inputSchema: databasePathSchema,
      handler: (input) =>
        run(databasePathSchema, input, async (parsed): Promise<Database> => client.databasesGet(parsed)),
    },
    {
      name: "databases_update",
      description: "Updates a database.",
      method: "PATCH",
      path: DATABASE,
      operationId: "Databases_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          body: databaseUpdateSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              body: databaseUpdateSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Database> =>
            client.databasesUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates or updates a database.",
      method: "PUT",
      path: DATABASE,
      operationId: "Databases_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          body: databaseSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              body: databaseSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Database> =>
            client.databasesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "databases_add_principals",
      description: "Add Database principals permissions.",
      method: "POST",
      path: `${DATABASE}/addPrincipals`,
      operationId: "Databases_AddPrincipals",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          body: databasePrincipalListRequestSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              body: databasePrincipalListRequestSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.databasesAddPrincipals(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "event_hub_connections_validation",
      description: "Checks that the Event Hub data connection parameters are valid.",
      method: "POST",
      path: `${DATABASE}/eventhubConnectionValidation`,
      operationId: "EventHubConnections_eventhubConnectionValidation",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          body: eventHubConnectionValidationSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              body: eventHubConnectionValidationSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventHubConnectionValidationListResult> =>
            client.eventHubConnectionsEventhubConnectionValidation(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "event_hub_connections_list_by_database",
      description: "Returns the list of Event Hub connections of the given Kusto database.",
      method: "GET",
      path: EVENT_HUB_CONNECTIONS,
      operationId: "EventHubConnections_ListByDatabase",
      inputSchema: databasePathSchema,
      handler: (input) =>
        run(databasePathSchema, input, async (parsed): Promise<EventHubConnectionListResult> =>
          client.eventHubConnectionsListByDatabase(parsed)
        ),
    },
    {
      name: "event_hub_connections_delete",
      description: "Deletes the Event Hub connection with the given name.",
      method: "DELETE",
      path: EVENT_HUB_CONNECTION,
      operationId: "EventHubConnections_Delete",
      inputSchema: eventHubConnectionPathSchema,
      handler: (input) =>
        run(eventHubConnectionPathSchema, input, async (parsed): Promise<void> =>
          client.eventHubConnectionsDelete(parsed)
        ),
    },
    {
      name: "event_hub_connections_get",
      description: "Returns an Event Hub connection.",
      method: "GET",
      path: EVENT_HUB_CONNECTION,
      operationId: "EventHubConnections_Get",
      inputSchema: eventHubConnectionPathSchema,
      handler: (input) =>
        run(eventHubConnectionPathSchema, input, async (parsed): Promise<EventHubConnection> =>
          client.eventHubConnectionsGet(parsed)
        ),
    },
    {
      name: "event_hub_connections_update",
      description: "Updates an Event Hub connection.",
      method: "PATCH",
      path: EVENT_HUB_CONNECTION,
      operationId: "EventHubConnections_Update",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          eventHubConnectionName: eventHubConnectionNameSchema,
          body: eventHubConnectionUpdateSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              eventHubConnectionName: eventHubConnectionNameSchema,
              body: eventHubConnectionUpdateSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventHubConnection> =>
            client.eventHubConnectionsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
                eventHubConnectionName: parsed.eventHubConnectionName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "event_hub_connections_create_or_update",
      description: "Creates or updates an Event Hub connection.",
      method: "PUT",
      path: EVENT_HUB_CONNECTION,
      operationId: "EventHubConnections_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          eventHubConnectionName: eventHubConnectionNameSchema,
          body: eventHubConnectionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              eventHubConnectionName: eventHubConnectionNameSchema,
              body: eventHubConnectionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventHubConnection> =>
            client.eventHubConnectionsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
                eventHubConnectionName: parsed.eventHubConnectionName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "databases_list_principals",
      description: "Returns a list of database principals of the given Kusto cluster and database.",
      method: "POST",
      path: `${DATABASE}/listPrincipals`,
      operationId: "Databases_ListPrincipals",
      inputSchema: databasePathSchema,
      handler: (input) =>
        run(databasePathSchema, input, async (parsed): Promise<DatabasePrincipalListResult> =>
          client.databasesListPrincipals(parsed)
        ),
    },
    {
      name: "databases_remove_principals",
      description: "Remove Database principals permissions.",
      method: "POST",
      path: `${DATABASE}/removePrincipals`,
      operationId: "Databases_RemovePrincipals",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          clusterName: clusterNameSchema,
          databaseName: databaseNameSchema,
          body: databasePrincipalListRequestSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              clusterName: clusterNameSchema,
              databaseName: databaseNameSchema,
              body: databasePrincipalListRequestSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.databasesRemovePrincipals(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                clusterName: parsed.clusterName,
                databaseName: parsed.databaseName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "clusters_list_skus_by_resource",
      description: "Returns the SKUs available for the provided resource.",
      method: "GET",
      path: `${CLUSTER}/skus`,
      operationId: "Clusters_ListSkusByResource",
      inputSchema: clusterPathSchema,
      handler: (input) =>
        run(clusterPathSchema, input, async (parsed): Promise<ListResourceSkusResult> =>
          client.clustersListSkusByResource(parsed)
        ),
    },
    {
      name: "clusters_start",
      description: "Starts a Kusto cluster.",
      method: "POST",
      path: `${CLUSTER}/start`,
      operationId: "Clusters_Start",
      inputSchema: clusterPathSchema,
      handler: (input) =>
        run(clusterPathSchema, input, async (parsed): Promise<void> => client.clustersStart(parsed)),
    },
    {
      name: "clusters_stop",
      description: "Stops a Kusto cluster.",
      method: "POST",
      path: `${CLUSTER}/stop`,
      operationId: "Clusters_Stop",
      inputSchema: clusterPathSchema,
      handler: (input) =>
        run(clusterPathSchema, input, async (parsed): Promise<void> => client.clustersStop(parsed)),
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
