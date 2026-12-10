import { z } from "zod";
import {
  MediaServicesAssetsClient,
  ApiError,
  type Asset,
  type AssetCollection,
  type AssetContainerSas,
  type AssetStorageEncryptionKey,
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

/** One listed tool definition. */
export interface McpToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Media Services Assets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDefinition[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-assets-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The unique identifier for a Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription.");
const accountNameSchema = z.string().min(1).describe("The Media Services account name.");
const assetNameSchema = z.string().min(1).describe("The Asset name.");

const accountScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
};

const assetScopeShape = {
  ...accountScopeShape,
  assetName: assetNameSchema,
};

const assetPropertiesSchema: z.ZodType<NonNullable<Asset["properties"]>> = z
  .object({
    alternateId: z.string().optional().describe("The alternate ID of the Asset."),
    assetId: z.string().optional().describe("The Asset ID."),
    container: z.string().optional().describe("The name of the asset blob container."),
    created: z.string().optional().describe("The creation date of the Asset."),
    description: z.string().optional().describe("The Asset description."),
    lastModified: z.string().optional().describe("The last modified date of the Asset."),
    storageAccountName: z.string().optional().describe("The name of the storage account."),
    storageEncryptionFormat: z
      .enum(["None", "MediaStorageClientEncryption"])
      .optional()
      .describe("The Asset encryption format."),
  })
  .strict();

const assetSchema: z.ZodType<Asset> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: assetPropertiesSchema.optional().describe("The Asset properties."),
  })
  .strict();

const listContainerSasInputSchema = z
  .object({
    expiryTime: z.string().optional().describe("The SAS URL expiration time."),
    permissions: z
      .enum(["Read", "ReadWrite", "ReadWriteDelete"])
      .optional()
      .describe("The permissions to set on the SAS URL."),
  })
  .strict();

const listAssetsSchema = z
  .object({
    ...accountScopeShape,
    filter: z.string().optional().describe("Restricts the set of items returned."),
    top: z.number().int().nonnegative().optional().describe("Limits the number of items returned."),
    orderBy: z.string().optional().describe("Specifies the key by which the result collection should be ordered."),
  })
  .strict();

const getAssetSchema = z.object({ ...assetScopeShape }).strict();

const createOrUpdateAssetSchema = z
  .object({
    ...assetScopeShape,
    body: assetSchema.describe("The request parameters."),
  })
  .strict();

const updateAssetSchema = z
  .object({
    ...assetScopeShape,
    body: assetSchema.describe("The request parameters."),
  })
  .strict();

const deleteAssetSchema = z.object({ ...assetScopeShape }).strict();

const getEncryptionKeySchema = z.object({ ...assetScopeShape }).strict();

const listContainerSasSchema = z
  .object({
    ...assetScopeShape,
    body: listContainerSasInputSchema.describe("The request parameters."),
  })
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
export function createMcpTools(client: MediaServicesAssetsClient): readonly McpTool[] {
  return [
    {
      name: "assets_list",
      description: "List Assets in the Media Services account with optional filtering and ordering.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets",
      operationId: "Assets_List",
      inputSchema: listAssetsSchema,
      handler: (input) =>
        run(listAssetsSchema, input, async (parsed): Promise<AssetCollection> =>
          client.listAssets(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            { filter: parsed.filter, top: parsed.top, orderBy: parsed.orderBy }
          )
        ),
    },
    {
      name: "assets_delete",
      description: "Deletes an Asset in the Media Services account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
      operationId: "Assets_Delete",
      inputSchema: deleteAssetSchema,
      handler: (input) =>
        run(deleteAssetSchema, input, async (parsed): Promise<null> => {
          await client.deleteAsset(parsed);
          return null;
        }),
    },
    {
      name: "assets_get",
      description: "Get the details of an Asset in the Media Services account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
      operationId: "Assets_Get",
      inputSchema: getAssetSchema,
      handler: (input) =>
        run(getAssetSchema, input, async (parsed): Promise<Asset> => client.getAsset(parsed)),
    },
    {
      name: "assets_update",
      description: "Updates an existing Asset in the Media Services account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
      operationId: "Assets_Update",
      inputSchema: updateAssetSchema,
      handler: (input) =>
        run(updateAssetSchema, input, async (parsed): Promise<Asset> =>
          client.updateAsset(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "assets_create_or_update",
      description: "Creates or updates an Asset in the Media Services account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}",
      operationId: "Assets_CreateOrUpdate",
      inputSchema: createOrUpdateAssetSchema,
      handler: (input) =>
        run(createOrUpdateAssetSchema, input, async (parsed): Promise<Asset> =>
          client.createOrUpdateAsset(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            parsed.body
          )
        ),
    },
    {
      name: "assets_get_encryption_key",
      description: "Gets the Asset storage encryption key used to decrypt content created by Media Services v2.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}/getEncryptionKey",
      operationId: "Assets_GetEncryptionKey",
      inputSchema: getEncryptionKeySchema,
      handler: (input) =>
        run(getEncryptionKeySchema, input, async (parsed): Promise<AssetStorageEncryptionKey> =>
          client.getEncryptionKey(parsed)
        ),
    },
    {
      name: "assets_list_container_sas",
      description:
        "Lists storage container URLs with shared access signatures (SAS) for uploading and downloading Asset content.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets/{assetName}/listContainerSas",
      operationId: "Assets_ListContainerSas",
      inputSchema: listContainerSasSchema,
      handler: (input) =>
        run(listContainerSasSchema, input, async (parsed): Promise<AssetContainerSas> =>
          client.listContainerSas(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MediaServicesAssetsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MediaServicesAssetsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MediaServicesAssetsClient());
