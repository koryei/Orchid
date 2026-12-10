import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Asset,
  type AssetCollection,
  type AssetContainerPermission,
  type AssetContainerSas,
  type AssetStorageEncryptionKey,
  type ClientOptions,
  type ListContainerSasInput,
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

/** Semantic MCP server exposing every operation of the Media Services Assets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-assets-2018-03-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ASSETS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";
const ASSET_PATH = `${ASSETS_PATH}/{assetName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-03-30-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription");

const accountNameSchema = z.string().min(1).describe("The Media Services account name");

const assetNameSchema = z.string().min(1).describe("The Asset name");

const accountShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const assetShape = { ...accountShape, assetName: assetNameSchema };

const assetPropertiesSchema = z
  .object({
    alternateId: z.string().optional().describe("The alternate ID of the Asset"),
    assetId: z.string().optional().describe("The Asset ID"),
    container: z.string().optional().describe("The name of the asset blob container"),
    created: z.string().optional().describe("The creation date of the Asset"),
    description: z.string().optional().describe("The Asset description"),
    lastModified: z.string().optional().describe("The last modified date of the Asset"),
    storageAccountName: z.string().optional().describe("The name of the storage account"),
    storageEncryptionFormat: z
      .enum(["None", "MediaStorageClientEncryption"])
      .optional()
      .describe("The Asset encryption format"),
  })
  .strict();

const assetSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource"),
    name: z.string().optional().describe("The name of the resource"),
    type: z.string().optional().describe("The type of the resource"),
    properties: assetPropertiesSchema.optional().describe("The Asset properties"),
  })
  .strict()
  .describe("An Asset");

const listContainerSasInputSchema = z
  .object({
    expiryTime: z
      .string()
      .optional()
      .describe("The SAS URL expiration time, less than 24 hours from now"),
    permissions: z
      .enum(["Read", "ReadWrite", "ReadWriteDelete"])
      .optional()
      .describe("The permissions to set on the SAS URL"),
  })
  .strict();

const assetsListSchema = z
  .object({
    ...accountShape,
    filter: z.string().optional().describe("Restricts the set of items returned"),
    top: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Limits the number of items returned from a collection"),
    orderby: z.string().optional().describe("Specifies the key by which the result collection should be ordered"),
  })
  .strict();

const assetSchemaInput = z.object(assetShape).strict();

const createOrUpdateSchema = z
  .object({ ...assetShape, body: assetSchema })
  .strict();

const updateSchema = z.object({ ...assetShape, body: assetSchema }).strict();

const listContainerSasToolSchema = z
  .object({ ...assetShape, body: listContainerSasInputSchema })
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
      name: "assets_list",
      description:
        "Lists Assets in the Media Services account with optional filtering and ordering from GET " +
        `${ASSETS_PATH}.`,
      method: "GET",
      path: ASSETS_PATH,
      operationId: "Assets_List",
      inputSchema: assetsListSchema,
      handler: (input) =>
        run(assetsListSchema, input, async (parsed): Promise<AssetCollection> =>
          client.assetsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            filter: parsed.filter,
            top: parsed.top,
            orderby: parsed.orderby,
          }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "assets_delete",
      description: `Deletes an Asset in the Media Services account from DELETE ${ASSET_PATH}.`,
      method: "DELETE",
      path: ASSET_PATH,
      operationId: "Assets_Delete",
      inputSchema: assetSchemaInput,
      handler: (input) =>
        run(assetSchemaInput, input, async (parsed): Promise<void> =>
          client.assetsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "assets_get",
      description: `Gets the details of an Asset in the Media Services account from GET ${ASSET_PATH}.`,
      method: "GET",
      path: ASSET_PATH,
      operationId: "Assets_Get",
      inputSchema: assetSchemaInput,
      handler: (input) =>
        run(assetSchemaInput, input, async (parsed): Promise<Asset> =>
          client.assetsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "assets_update",
      description: `Updates an existing Asset in the Media Services account from PATCH ${ASSET_PATH}.`,
      method: "PATCH",
      path: ASSET_PATH,
      operationId: "Assets_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<Asset> =>
          client.assetsUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            parsed.body as Asset,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "assets_create_or_update",
      description: `Creates or updates an Asset in the Media Services account from PUT ${ASSET_PATH}.`,
      method: "PUT",
      path: ASSET_PATH,
      operationId: "Assets_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<Asset> =>
          client.assetsCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            parsed.body as Asset,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "assets_get_encryption_key",
      description:
        "Gets the Asset storage encryption keys used to decrypt content created by version 2 of the Media " +
        `Services API from POST ${ASSET_PATH}/getEncryptionKey.`,
      method: "POST",
      path: `${ASSET_PATH}/getEncryptionKey`,
      operationId: "Assets_GetEncryptionKey",
      inputSchema: assetSchemaInput,
      handler: (input) =>
        run(assetSchemaInput, input, async (parsed): Promise<AssetStorageEncryptionKey> =>
          client.assetsGetEncryptionKey(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "assets_list_container_sas",
      description:
        "Lists storage container URLs with shared access signatures (SAS) for uploading and downloading " +
        `Asset content from POST ${ASSET_PATH}/listContainerSas.`,
      method: "POST",
      path: `${ASSET_PATH}/listContainerSas`,
      operationId: "Assets_ListContainerSas",
      inputSchema: listContainerSasToolSchema,
      handler: (input) =>
        run(listContainerSasToolSchema, input, async (parsed): Promise<AssetContainerSas> =>
          client.assetsListContainerSas(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
              assetName: parsed.assetName,
            },
            parsed.body as ListContainerSasInput,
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

export type { ClientOptions, AssetContainerPermission };
