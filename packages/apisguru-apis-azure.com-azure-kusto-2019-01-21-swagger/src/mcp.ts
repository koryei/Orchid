import { z } from "zod";
import {
  ApiError,
  KustoClient,
  type CheckNameResult,
  type Cluster,
  type ClusterListResult,
  type DataConnection,
  type DataConnectionListResult,
  type DataConnectionValidationListResult,
  type Database,
  type DatabaseListResult,
  type DatabasePrincipalListResult,
  type ListResourceSkusResult,
  type ListSkusResult,
  type OperationListResult,
} from "./client";
import { assertBoundedInput, isBoundedRecord } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Kusto API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azure-kusto-2019-01-21-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_IDENTIFIER_LENGTH = 512;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
const FORBIDDEN_TEXT_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;

type TextSchema = z.ZodType<string, z.ZodTypeDef, string>;

/**
 * An Azure resource identifier: bounded length, no path separators, no
 * traversal spellings, no control characters and no prototype keys.
 */
function identifier(description: string): TextSchema {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "control characters are not allowed" })
    .refine((value) => !value.includes("/") && !value.includes("\\"), { message: "path separators are not allowed" })
    .refine((value) => !value.includes(".."), { message: "path traversal is not allowed" })
    .refine((value) => IDENTIFIER_PATTERN.test(value), { message: "invalid identifier characters" })
    .describe(description);
}

function boundedText(maxLength: number): TextSchema {
  return z
    .string()
    .max(maxLength)
    .refine((value) => !FORBIDDEN_TEXT_CHARS.test(value), { message: "control characters are not allowed" });
}

const boundedTags = z
  .record(z.string().max(128), z.string().max(256))
  .refine((value) => isBoundedRecord(value), { message: "too many tags" })
  .describe("Resource tags.");

const boundedProperties = z
  .record(z.unknown())
  .refine((value) => isBoundedRecord(value), { message: "too many properties" })
  .describe("Kind specific data connection properties.");

const subscriptionIdSchema = identifier("The ID of the target subscription.");
const resourceGroupNameSchema = identifier("The name of the resource group containing the cluster.");
const clusterNameSchema = identifier("The name of the Kusto cluster.");
const databaseNameSchema = identifier("The name of the database in the Kusto cluster.");
const dataConnectionNameSchema = identifier("The name of the data connection.");
const locationSchema = identifier("Azure location, for example westus.");

const clusterScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const clusterKeySchema = clusterScopeSchema.extend({ clusterName: clusterNameSchema }).strict();

const databaseKeySchema = clusterKeySchema.extend({ databaseName: databaseNameSchema }).strict();

const dataConnectionKeySchema = databaseKeySchema.extend({ dataConnectionName: dataConnectionNameSchema }).strict();

const skuSchema = z
  .object({
    name: boundedText(128).describe("SKU name."),
    tier: boundedText(128).describe("SKU tier."),
    capacity: z.number().int().optional().describe("The number of instances of the cluster."),
  })
  .strict();

const clusterPropertiesSchema = z
  .object({
    state: boundedText(128).optional(),
    provisioningState: boundedText(128).optional(),
    uri: boundedText(512).optional(),
    dataIngestionUri: boundedText(512).optional(),
    trustedExternalTenants: z
      .array(z.object({ value: boundedText(256).optional() }).strict())
      .max(64)
      .optional()
      .describe("The cluster's external tenants."),
  })
  .strict();

const clusterSchema = z
  .object({
    id: boundedText(512).optional(),
    name: boundedText(256).optional(),
    type: boundedText(256).optional(),
    location: boundedText(128).describe("The geo-location where the resource lives."),
    tags: boundedTags.optional(),
    sku: skuSchema.describe("The SKU of the cluster."),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const clusterUpdateSchema = z
  .object({
    id: boundedText(512).optional(),
    name: boundedText(256).optional(),
    type: boundedText(256).optional(),
    location: boundedText(128).optional(),
    tags: boundedTags.optional(),
    sku: skuSchema.optional(),
    properties: clusterPropertiesSchema.optional(),
  })
  .strict();

const databasePropertiesSchema = z
  .object({
    softDeletePeriod: boundedText(64).optional().describe("TimeSpan the data is kept before it is inaccessible."),
    hotCachePeriod: boundedText(64).optional().describe("TimeSpan the data is kept in cache for fast queries."),
    statistics: z.object({ size: z.number().optional() }).strict().optional(),
    provisioningState: boundedText(128).optional(),
  })
  .strict();

const databaseSchema = z
  .object({
    id: boundedText(512).optional(),
    name: boundedText(256).optional(),
    type: boundedText(256).optional(),
    location: boundedText(128).optional(),
    properties: databasePropertiesSchema.optional(),
  })
  .strict();

const databaseUpdateSchema = databaseSchema;

const databasePrincipalSchema = z
  .object({
    name: boundedText(256).describe("Database principal name."),
    role: boundedText(128).describe("Database principal role."),
    type: boundedText(128).describe("Database principal type."),
    fqn: boundedText(512).optional().describe("Database principal fully qualified name."),
    email: boundedText(320).optional().describe("Database principal email if it exists."),
    appId: boundedText(128).optional().describe("Application id, relevant only for the application principal type."),
  })
  .strict();

const databasePrincipalListRequestSchema = z
  .object({
    value: z.array(databasePrincipalSchema).max(256).optional().describe("The list of database principals."),
  })
  .strict();

const dataConnectionSchema = z
  .object({
    id: boundedText(512).optional(),
    name: boundedText(256).optional(),
    type: boundedText(256).optional(),
    location: boundedText(128).optional(),
    kind: boundedText(128).describe("Kind of the endpoint for the data connection."),
    properties: boundedProperties.optional(),
  })
  .strict();

const dataConnectionValidationSchema = z
  .object({
    dataConnectionName: boundedText(256).optional().describe("The name of the data connection."),
    properties: dataConnectionSchema.optional(),
  })
  .strict();

const clusterCheckNameSchema = clusterScopeSchema
  .extend({
    location: locationSchema,
    body: z
      .object({
        name: boundedText(256).describe("Cluster name."),
        type: boundedText(256).describe("The type of resource, Microsoft.Kusto/clusters."),
      })
      .strict(),
  })
  .strict();

const databaseCheckNameSchema = clusterKeySchema
  .extend({
    body: z
      .object({
        name: boundedText(256).describe("Database name."),
        type: boundedText(256).describe("The type of resource, Microsoft.Kusto/clusters/databases."),
      })
      .strict(),
  })
  .strict();

const dataConnectionCheckNameSchema = databaseKeySchema
  .extend({
    body: z
      .object({
        name: boundedText(256).describe("Data Connection name."),
        type: boundedText(256).describe("The type of resource, Microsoft.Kusto/clusters/databases/dataConnections."),
      })
      .strict(),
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertBoundedInput(input);
  } catch (error) {
    return errorResult(error);
  }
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
export function createMcpTools(client: KustoClient): readonly McpTool[] {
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
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema }).strict(),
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
      inputSchema: clusterCheckNameSchema,
      handler: (input) =>
        run(
          clusterCheckNameSchema,
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.checkClusterNameAvailability(parsed.subscriptionId, parsed.location, parsed.body)
        ),
    },
    {
      name: "clusters_list_skus",
      description: "Lists eligible SKUs for the Kusto resource provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
      operationId: "Clusters_ListSkus",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionIdSchema }).strict(),
          input,
          async (parsed): Promise<ListSkusResult> => client.listSkus(parsed.subscriptionId)
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Lists all Kusto clusters within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters",
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<ClusterListResult> =>
            client.listClustersByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Kusto cluster.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      operationId: "Clusters_Delete",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(clusterKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
    {
      name: "clusters_get",
      description: "Gets a Kusto cluster.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      operationId: "Clusters_Get",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<Cluster> =>
            client.getCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "clusters_update",
      description: "Updates a Kusto cluster.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      operationId: "Clusters_Update",
      inputSchema: clusterKeySchema.extend({ body: clusterUpdateSchema }).strict(),
      handler: (input) =>
        run(
          clusterKeySchema.extend({ body: clusterUpdateSchema }).strict(),
          input,
          async (parsed): Promise<Cluster> =>
            client.updateCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName, parsed.body)
        ),
    },
    {
      name: "clusters_create_or_update",
      description: "Creates or updates a Kusto cluster.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      operationId: "Clusters_CreateOrUpdate",
      inputSchema: clusterKeySchema.extend({ body: clusterSchema }).strict(),
      handler: (input) =>
        run(
          clusterKeySchema.extend({ body: clusterSchema }).strict(),
          input,
          async (parsed): Promise<Cluster> =>
            client.createOrUpdateCluster(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_check_name_availability",
      description: "Checks that the database name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability",
      operationId: "Databases_CheckNameAvailability",
      inputSchema: databaseCheckNameSchema,
      handler: (input) =>
        run(
          databaseCheckNameSchema,
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.checkDatabaseNameAvailability(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_list_by_cluster",
      description: "Returns the list of databases of the given Kusto cluster.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases",
      operationId: "Databases_ListByCluster",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<DatabaseListResult> =>
            client.listDatabases(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "databases_delete",
      description: "Deletes the database with the given name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      operationId: "Databases_Delete",
      inputSchema: databaseKeySchema,
      handler: (input) =>
        run(databaseKeySchema, input, async (parsed): Promise<null> => {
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      operationId: "Databases_Get",
      inputSchema: databaseKeySchema,
      handler: (input) =>
        run(
          databaseKeySchema,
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
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      operationId: "Databases_Update",
      inputSchema: databaseKeySchema.extend({ body: databaseUpdateSchema }).strict(),
      handler: (input) =>
        run(
          databaseKeySchema.extend({ body: databaseUpdateSchema }).strict(),
          input,
          async (parsed): Promise<Database> =>
            client.updateDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_create_or_update",
      description: "Creates or updates a database.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      operationId: "Databases_CreateOrUpdate",
      inputSchema: databaseKeySchema.extend({ body: databaseSchema }).strict(),
      handler: (input) =>
        run(
          databaseKeySchema.extend({ body: databaseSchema }).strict(),
          input,
          async (parsed): Promise<Database> =>
            client.createOrUpdateDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_add_principals",
      description: "Adds database principals permissions.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals",
      operationId: "Databases_AddPrincipals",
      inputSchema: databaseKeySchema.extend({ body: databasePrincipalListRequestSchema }).strict(),
      handler: (input) =>
        run(
          databaseKeySchema.extend({ body: databasePrincipalListRequestSchema }).strict(),
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.addDatabasePrincipals(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "data_connections_check_name_availability",
      description: "Checks that the data connection name is valid and is not already in use.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/checkNameAvailability",
      operationId: "DataConnections_CheckNameAvailability",
      inputSchema: dataConnectionCheckNameSchema,
      handler: (input) =>
        run(
          dataConnectionCheckNameSchema,
          input,
          async (parsed): Promise<CheckNameResult> =>
            client.checkDataConnectionNameAvailability(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "data_connections_validate",
      description: "Checks that the data connection parameters are valid.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnectionValidation",
      operationId: "DataConnections_dataConnectionValidation",
      inputSchema: databaseKeySchema.extend({ body: dataConnectionValidationSchema }).strict(),
      handler: (input) =>
        run(
          databaseKeySchema.extend({ body: dataConnectionValidationSchema }).strict(),
          input,
          async (parsed): Promise<DataConnectionValidationListResult> =>
            client.validateDataConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "data_connections_list_by_database",
      description: "Returns the list of data connections of the given Kusto database.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections",
      operationId: "DataConnections_ListByDatabase",
      inputSchema: databaseKeySchema,
      handler: (input) =>
        run(
          databaseKeySchema,
          input,
          async (parsed): Promise<DataConnectionListResult> =>
            client.listDataConnections(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "data_connections_delete",
      description: "Deletes the data connection with the given name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
      operationId: "DataConnections_Delete",
      inputSchema: dataConnectionKeySchema,
      handler: (input) =>
        run(dataConnectionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteDataConnection(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.databaseName,
            parsed.dataConnectionName
          );
          return null;
        }),
    },
    {
      name: "data_connections_get",
      description: "Returns a data connection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
      operationId: "DataConnections_Get",
      inputSchema: dataConnectionKeySchema,
      handler: (input) =>
        run(
          dataConnectionKeySchema,
          input,
          async (parsed): Promise<DataConnection> =>
            client.getDataConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.dataConnectionName
            )
        ),
    },
    {
      name: "data_connections_update",
      description: "Updates a data connection.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
      operationId: "DataConnections_Update",
      inputSchema: dataConnectionKeySchema.extend({ body: dataConnectionSchema }).strict(),
      handler: (input) =>
        run(
          dataConnectionKeySchema.extend({ body: dataConnectionSchema }).strict(),
          input,
          async (parsed): Promise<DataConnection> =>
            client.updateDataConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.dataConnectionName,
              parsed.body
            )
        ),
    },
    {
      name: "data_connections_create_or_update",
      description: "Creates or updates a data connection.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnections/{dataConnectionName}",
      operationId: "DataConnections_CreateOrUpdate",
      inputSchema: dataConnectionKeySchema.extend({ body: dataConnectionSchema }).strict(),
      handler: (input) =>
        run(
          dataConnectionKeySchema.extend({ body: dataConnectionSchema }).strict(),
          input,
          async (parsed): Promise<DataConnection> =>
            client.createOrUpdateDataConnection(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.dataConnectionName,
              parsed.body
            )
        ),
    },
    {
      name: "databases_list_principals",
      description: "Returns a list of database principals of the given Kusto cluster and database.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/listPrincipals",
      operationId: "Databases_ListPrincipals",
      inputSchema: databaseKeySchema,
      handler: (input) =>
        run(
          databaseKeySchema,
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.listDatabasePrincipals(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "databases_remove_principals",
      description: "Removes database principals permissions.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/removePrincipals",
      operationId: "Databases_RemovePrincipals",
      inputSchema: databaseKeySchema.extend({ body: databasePrincipalListRequestSchema }).strict(),
      handler: (input) =>
        run(
          databaseKeySchema.extend({ body: databasePrincipalListRequestSchema }).strict(),
          input,
          async (parsed): Promise<DatabasePrincipalListResult> =>
            client.removeDatabasePrincipals(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.databaseName,
              parsed.body
            )
        ),
    },
    {
      name: "clusters_list_skus_by_resource",
      description: "Returns the SKUs available for the provided resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/skus",
      operationId: "Clusters_ListSkusByResource",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<ListResourceSkusResult> =>
            client.listSkusByResource(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "clusters_start",
      description: "Starts a Kusto cluster.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start",
      operationId: "Clusters_Start",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(clusterKeySchema, input, async (parsed): Promise<null> => {
          await client.startCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
    {
      name: "clusters_stop",
      description: "Stops a Kusto cluster.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop",
      operationId: "Clusters_Stop",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(clusterKeySchema, input, async (parsed): Promise<null> => {
          await client.stopCluster(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KustoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KustoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KustoClient());
