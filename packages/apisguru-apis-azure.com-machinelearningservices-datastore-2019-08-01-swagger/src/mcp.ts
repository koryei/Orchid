import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataStore,
  type PaginatedDataStoreList,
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

/** Semantic MCP server exposing every operation of the datastore management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-datastore-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const WORKSPACE_BASE =
  "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const DATASTORES_BASE = `${WORKSPACE_BASE}/datastores`;
const DATASTORE_BASE = `${DATASTORES_BASE}/{name}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure Subscription ID (uuid format)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The Name of the resource group in which the workspace is located");

const workspaceNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the workspace");

const dataStoreNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[-\w.()]+$/)
  .describe("The Datastore name");

const dataStoreTypeSchema = z
  .enum([
    "AzureBlob",
    "AzureFile",
    "AzureDataLake",
    "AzureSqlDatabase",
    "AzurePostgreSql",
    "DBFS",
    "AzureDataLakeGen2",
    "GlusterFs",
  ])
  .describe("The Azure storage service this datastore points to");

const tagsSchema = z.record(z.string()).describe("Tags to datastore");

const clientCredentialsFields = {
  authorityUrl: z.string().min(1).optional().describe("The authority URL used for authentication"),
  certificate: z.string().min(1).optional().describe("The content of the certificate used for authentication"),
  clientId: z.string().min(1).optional().describe("The Client ID/Application ID"),
  clientSecret: z.string().min(1).optional().describe("The client secret"),
  isCertAuth: z
    .boolean()
    .optional()
    .describe("Is it using certificate to authenticate. If false then use client secret"),
  resourceGroup: z.string().min(1).optional().describe("Resource Group Name"),
  resourceUri: z.string().min(1).optional().describe("The resource the service principal/app has access to"),
  subscriptionId: z.string().min(1).optional().describe("Subscription Id"),
  tenantId: z.string().min(1).optional().describe("The ID of the tenant the service principal/app belongs to"),
  thumbprint: z.string().min(1).optional().describe("The thumbprint of the certificate above"),
};

const clientCredentialsSchema = z.object(clientCredentialsFields).strict();

const azureDataLakeSectionSchema = z
  .object({
    ...clientCredentialsFields,
    storeName: z.string().min(1).optional().describe("The Azure Data Lake store name"),
  })
  .strict();

const azurePostgreSqlSectionSchema = z
  .object({
    databaseName: z.string().min(1).optional().describe("The Azure PostgreSQL database name"),
    endpoint: z.string().min(1).optional().describe("The Azure PostgreSQL server host endpoint"),
    portNumber: z.string().min(1).optional().describe("The Azure PostgreSQL port number"),
    resourceGroup: z.string().min(1).optional().describe("Resource Group Name"),
    serverName: z.string().min(1).optional().describe("The Azure PostgreSQL server name"),
    subscriptionId: z.string().min(1).optional().describe("Subscription Id"),
    userId: z.string().min(1).optional().describe("The Azure PostgreSQL user id"),
    userPassword: z.string().min(1).optional().describe("The Azure PostgreSQL user password"),
  })
  .strict();

const azureSqlDatabaseSectionSchema = z
  .object({
    ...clientCredentialsFields,
    databaseName: z.string().min(1).optional().describe("The Azure SQL database name"),
    endpoint: z.string().min(1).optional().describe("The server host endpoint"),
    serverName: z.string().min(1).optional().describe("The Azure SQL server name"),
  })
  .strict();

const azureStorageSectionSchema = z
  .object({
    accountKey: z.string().min(1).optional().describe("Storage Account Key (Deprecated)"),
    accountName: z.string().min(1).optional().describe("Storage Account Name"),
    areWorkspaceManagedIdentitiesAllowed: z
      .boolean()
      .optional()
      .describe("Indicate if we are using Workspace ManagedIdentities/MSI token"),
    blobCacheTimeout: z
      .number()
      .int()
      .optional()
      .describe("The length of time (in seconds) to cache files locally after they are accessed"),
    clientCredentials: clientCredentialsSchema.optional(),
    containerName: z.string().min(1).optional().describe("The storage container name"),
    credential: z.string().min(1).optional().describe("The credential"),
    credentialType: z
      .enum(["None", "Sas", "AccountKey", "ClientCredentials"])
      .optional()
      .describe("The credential type"),
    endpoint: z.string().min(1).optional().describe("The host of the container"),
    isSas: z.boolean().optional().describe("Indicate if we are using SAS token or Account Key (Deprecated)"),
    protocol: z.string().min(1).optional().describe("The protocol to use. Defaults to https"),
    resourceGroup: z.string().min(1).optional().describe("Resource Group Name"),
    sasToken: z.string().min(1).optional().describe("SAS Token for the container (Deprecated)"),
    subscriptionId: z.string().min(1).optional().describe("Subscription Id"),
  })
  .strict();

const glusterFsSectionSchema = z
  .object({
    serverAddress: z
      .string()
      .min(1)
      .optional()
      .describe("The server address of one of the servers that hosts the GlusterFS"),
    volumeName: z.string().min(1).optional().describe("The name of the created GlusterFS volume"),
  })
  .strict();

const dataStoreSchema = z
  .object({
    azureDataLakeSection: azureDataLakeSectionSchema.optional(),
    azurePostgreSqlSection: azurePostgreSqlSectionSchema.optional(),
    azureSqlDatabaseSection: azureSqlDatabaseSectionSchema.optional(),
    azureStorageSection: azureStorageSectionSchema.optional(),
    dataStoreType: dataStoreTypeSchema.optional(),
    glusterFsSection: glusterFsSectionSchema.optional(),
    hasBeenValidated: z
      .boolean()
      .optional()
      .describe("A read only property that denotes whether the datastore has been validated with credentials"),
    name: z.string().min(1).optional().describe("Name of the datastore"),
    tags: tagsSchema.optional(),
  })
  .strict();

const workspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
  })
  .strict();

const dataStoreParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    name: dataStoreNameSchema,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    dataStoreNames: z.array(dataStoreNameSchema).optional().describe("List of Datastore names"),
    continuationToken: z.string().min(1).optional().describe("The Continuation Token"),
    count: z.number().int().min(1).optional().describe("Count of Datastores to be returned"),
    includeSecret: z.boolean().optional().describe("Whether to include the datastore secret in the response"),
  })
  .strict();

const upsertSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    dataStore: dataStoreSchema.describe("The Datastore details"),
    createIfNotExists: z
      .boolean()
      .optional()
      .describe("If set to true, the call will create a Datastore if it does not exist"),
    skipValidation: z.boolean().optional().describe("If set to true, the call will skip Datastore validation"),
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    name: dataStoreNameSchema,
    dataStore: dataStoreSchema.describe("The Datastore details"),
    createIfNotExists: z
      .boolean()
      .optional()
      .describe("If set to true, the call will create a Datastore if it does not exist"),
    skipValidation: z.boolean().optional().describe("If set to true, the call will skip Datastore validation"),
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
      name: "datastore_delete_all",
      description: "Delete all Datastores in the workspace.",
      method: "DELETE",
      path: DATASTORES_BASE,
      operationId: "DeleteAll",
      inputSchema: workspaceSchema,
      handler: (input) =>
        run(workspaceSchema, input, async (parsed): Promise<null> => {
          await client.deleteAll(parsed);
          return null;
        }),
    },
    {
      name: "datastore_list",
      description: "Get the list of Datastores attached to the workspace.",
      method: "GET",
      path: DATASTORES_BASE,
      operationId: "List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PaginatedDataStoreList> =>
          client.list(parsed, {
            dataStoreNames: parsed.dataStoreNames,
            continuationToken: parsed.continuationToken,
            count: parsed.count,
            includeSecret: parsed.includeSecret,
          })
        ),
    },
    {
      name: "datastore_create",
      description: "Create or update a Datastore in the given workspace.",
      method: "POST",
      path: DATASTORES_BASE,
      operationId: "Create",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<unknown> => {
          const body: DataStore = parsed.dataStore;
          return client.create(parsed, body, {
            createIfNotExists: parsed.createIfNotExists,
            skipValidation: parsed.skipValidation,
          });
        }),
    },
    {
      name: "datastore_delete",
      description: "Delete a Datastore with a specific name.",
      method: "DELETE",
      path: DATASTORE_BASE,
      operationId: "Delete",
      inputSchema: dataStoreParamsSchema,
      handler: (input) =>
        run(dataStoreParamsSchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed);
          return null;
        }),
    },
    {
      name: "datastore_get",
      description: "Get details of a Datastore with a specific name.",
      method: "GET",
      path: DATASTORE_BASE,
      operationId: "Get",
      inputSchema: dataStoreParamsSchema,
      handler: (input) =>
        run(dataStoreParamsSchema, input, async (parsed): Promise<DataStore> => client.get(parsed)),
    },
    {
      name: "datastore_update",
      description: "Update or create a Datastore in the given workspace.",
      method: "PUT",
      path: DATASTORE_BASE,
      operationId: "Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<unknown> => {
          const body: DataStore = parsed.dataStore;
          return client.update(parsed, body, {
            createIfNotExists: parsed.createIfNotExists,
            skipValidation: parsed.skipValidation,
          });
        }),
    },
    {
      name: "datastore_get_default",
      description: "Get the default Datastore in the workspace.",
      method: "GET",
      path: `${WORKSPACE_BASE}/default`,
      operationId: "GetDefault",
      inputSchema: workspaceSchema,
      handler: (input) =>
        run(workspaceSchema, input, async (parsed): Promise<DataStore> => client.getDefault(parsed)),
    },
    {
      name: "datastore_set_default",
      description: "Set a default Datastore in the workspace.",
      method: "PUT",
      path: `${WORKSPACE_BASE}/default/{name}`,
      operationId: "SetDefault",
      inputSchema: dataStoreParamsSchema,
      handler: (input) =>
        run(dataStoreParamsSchema, input, async (parsed): Promise<null> => {
          await client.setDefault(parsed);
          return null;
        }),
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

export type { ClientOptions };
