import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the Datastore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-datastore-2019-09-30-swagger";
const SERVER_VERSION = "0.0.1";

const WORKSPACE_PATH =
  "/datastore/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const DATASTORES_PATH = `${WORKSPACE_PATH}/datastores`;
const DATASTORE_PATH = `${WORKSPACE_PATH}/datastores/{name}`;
const DEFAULT_PATH = `${WORKSPACE_PATH}/default`;
const DEFAULT_NAME_PATH = `${WORKSPACE_PATH}/default/{name}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure Subscription ID (UUID)");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group in which the workspace is located");
const workspaceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the machine learning workspace");
const nameSchema = z.string().min(1).describe("The datastore name");

const clientCredentialsSchema = z
  .object({
    authorityUrl: z.string().optional(),
    certificate: z.string().optional(),
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    isCertAuth: z.boolean().optional(),
    resourceGroup: z.string().optional(),
    resourceUri: z.string().optional(),
    subscriptionId: z.string().optional(),
    tenantId: z.string().optional(),
    thumbprint: z.string().optional(),
  })
  .strict();

const azureStorageSchema = z
  .object({
    accountKey: z.string().optional(),
    accountName: z.string().optional(),
    areWorkspaceManagedIdentitiesAllowed: z.boolean().optional(),
    blobCacheTimeout: z.number().int().optional(),
    clientCredentials: clientCredentialsSchema.optional(),
    containerName: z.string().optional(),
    credential: z.string().optional(),
    credentialType: z.enum(["None", "Sas", "AccountKey", "ClientCredentials"]).optional(),
    endpoint: z.string().optional(),
    isSas: z.boolean().optional(),
    protocol: z.string().optional(),
    resourceGroup: z.string().optional(),
    sasToken: z.string().optional(),
    subscriptionId: z.string().optional(),
  })
  .strict();

const azureDataLakeSchema = z
  .object({
    authorityUrl: z.string().optional(),
    certificate: z.string().optional(),
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    isCertAuth: z.boolean().optional(),
    resourceGroup: z.string().optional(),
    resourceUri: z.string().optional(),
    storeName: z.string().optional(),
    subscriptionId: z.string().optional(),
    tenantId: z.string().optional(),
    thumbprint: z.string().optional(),
  })
  .strict();

const azureSqlDatabaseSchema = z
  .object({
    authorityUrl: z.string().optional(),
    certificate: z.string().optional(),
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    databaseName: z.string().optional(),
    endpoint: z.string().optional(),
    isCertAuth: z.boolean().optional(),
    resourceGroup: z.string().optional(),
    resourceUri: z.string().optional(),
    serverName: z.string().optional(),
    subscriptionId: z.string().optional(),
    tenantId: z.string().optional(),
    thumbprint: z.string().optional(),
  })
  .strict();

const azurePostgreSqlSchema = z
  .object({
    databaseName: z.string().optional(),
    endpoint: z.string().optional(),
    portNumber: z.string().optional(),
    resourceGroup: z.string().optional(),
    serverName: z.string().optional(),
    subscriptionId: z.string().optional(),
    userId: z.string().optional(),
    userPassword: z.string().optional(),
  })
  .strict();

const glusterFsSchema = z
  .object({
    serverAddress: z.string().optional(),
    volumeName: z.string().optional(),
  })
  .strict();

const dataStoreSchema = z
  .object({
    azureDataLakeSection: azureDataLakeSchema.optional(),
    azurePostgreSqlSection: azurePostgreSqlSchema.optional(),
    azureSqlDatabaseSection: azureSqlDatabaseSchema.optional(),
    azureStorageSection: azureStorageSchema.optional(),
    dataStoreType: z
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
      .optional(),
    glusterFsSection: glusterFsSchema.optional(),
    hasBeenValidated: z.boolean().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const workspaceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  workspaceName: workspaceNameSchema,
};

const workspaceSchema = z.object(workspaceFields).strict();

const deleteAllSchema = workspaceSchema;

const listSchema = z
  .object({
    ...workspaceFields,
    dataStoreNames: z.array(z.string()).optional().describe("List of Datastore names."),
    continuationToken: z.string().optional().describe("The Continuation Token."),
    count: z.number().int().optional().describe("Count of Datastores to be returned."),
    includeSecret: z
      .boolean()
      .optional()
      .describe("Whether to include the datastore secret in the response."),
  })
  .strict();

const createSchema = z
  .object({
    ...workspaceFields,
    createIfNotExists: z.boolean().optional(),
    skipValidation: z.boolean().optional(),
    datastore: dataStoreSchema.describe("The Datastore details."),
  })
  .strict();

const updateSchema = z
  .object({
    ...workspaceFields,
    name: nameSchema,
    createIfNotExists: z.boolean().optional(),
    skipValidation: z.boolean().optional(),
    datastore: dataStoreSchema.describe("The Datastore details."),
  })
  .strict();

const namedSchema = z.object({ ...workspaceFields, name: nameSchema }).strict();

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
      name: "datastores_delete_all",
      description: `Delete all Datastores in the workspace from DELETE ${DATASTORES_PATH}.`,
      method: "DELETE",
      path: DATASTORES_PATH,
      operationId: "DataStores_DeleteAll",
      inputSchema: deleteAllSchema,
      handler: (input) =>
        run(deleteAllSchema, input, async (parsed): Promise<unknown> =>
          client.deleteAllDatastores({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "datastores_list",
      description: `Get the list of Datastores attached to the workspace from GET ${DATASTORES_PATH}.`,
      method: "GET",
      path: DATASTORES_PATH,
      operationId: "DataStores_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PaginatedDataStoreList> =>
          client.listDatastores({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            dataStoreNames: parsed.dataStoreNames,
            continuationToken: parsed.continuationToken,
            count: parsed.count,
            includeSecret: parsed.includeSecret,
          })
        ),
    },
    {
      name: "datastores_create",
      description: `Create or update a Datastore in the given workspace from POST ${DATASTORES_PATH}.`,
      method: "POST",
      path: DATASTORES_PATH,
      operationId: "DataStores_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<unknown> =>
          client.createDatastore(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              createIfNotExists: parsed.createIfNotExists,
              skipValidation: parsed.skipValidation,
            },
            parsed.datastore as DataStore
          )
        ),
    },
    {
      name: "datastores_delete",
      description: `Delete a Datastore with a specific name from DELETE ${DATASTORE_PATH}.`,
      method: "DELETE",
      path: DATASTORE_PATH,
      operationId: "DataStores_Delete",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed): Promise<unknown> =>
          client.deleteDatastore({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            name: parsed.name,
          })
        ),
    },
    {
      name: "datastores_get",
      description: `Get details of a Datastore with a specific name from GET ${DATASTORE_PATH}.`,
      method: "GET",
      path: DATASTORE_PATH,
      operationId: "DataStores_Get",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed): Promise<DataStore> =>
          client.getDatastore({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            name: parsed.name,
          })
        ),
    },
    {
      name: "datastores_update",
      description: `Update or create a Datastore in the given workspace from PUT ${DATASTORE_PATH}.`,
      method: "PUT",
      path: DATASTORE_PATH,
      operationId: "DataStores_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<unknown> =>
          client.updateDatastore(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              name: parsed.name,
              createIfNotExists: parsed.createIfNotExists,
              skipValidation: parsed.skipValidation,
            },
            parsed.datastore as DataStore
          )
        ),
    },
    {
      name: "datastores_get_default",
      description: `Get the default Datastore in the workspace from GET ${DEFAULT_PATH}.`,
      method: "GET",
      path: DEFAULT_PATH,
      operationId: "DataStores_GetDefault",
      inputSchema: workspaceSchema,
      handler: (input) =>
        run(workspaceSchema, input, async (parsed): Promise<DataStore> =>
          client.getDefaultDatastore({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "datastores_set_default",
      description: `Set a default Datastore in the workspace from PUT ${DEFAULT_NAME_PATH}.`,
      method: "PUT",
      path: DEFAULT_NAME_PATH,
      operationId: "DataStores_SetDefault",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed): Promise<unknown> =>
          client.setDefaultDatastore({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            name: parsed.name,
          })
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
