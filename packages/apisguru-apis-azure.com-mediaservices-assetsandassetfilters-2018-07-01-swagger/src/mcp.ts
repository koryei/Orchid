import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Asset,
  type AssetCollection,
  type AssetContainerSas,
  type AssetFilter,
  type AssetFilterCollection,
  type ListStreamingLocatorsResponse,
  type StorageEncryptedAssetDecryptionData,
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

/** Semantic MCP server exposing every operation of the Assets API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-assetsandassetfilters-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const ASSETS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/assets";
const ASSET = `${ASSETS}/{assetName}`;
const FILTERS = `${ASSET}/assetFilters`;
const FILTER = `${FILTERS}/{filterName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The Version of the API to be used with the client request, e.g. 2018-07-01");

const accountFields = {
  subscriptionId: z.string().min(1).describe("The unique identifier for a Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group within the Azure subscription."),
  accountName: z.string().min(1).describe("The Media Services account name."),
  apiVersion: apiVersionSchema,
};

const accountSchema = z.object(accountFields).strict();

const assetFields = {
  ...accountFields,
  assetName: z.string().min(1).describe("The Asset name."),
};

const assetSchema = z.object(assetFields).strict();

const filterFields = {
  ...assetFields,
  filterName: z.string().min(1).describe("The Asset Filter name."),
};

const filterSchema = z.object(filterFields).strict();

const assetsListSchema = z
  .object({
    ...accountFields,
    filter: z
      .string()
      .optional()
      .describe(
        'Restricts the set of items returned, e.g. "properties/created gt 2012-06-01 and properties/created lt 2013-07-01".'
      ),
    top: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Specifies a non-negative integer n that limits the number of items returned from a collection."),
    orderby: z.string().optional().describe("Specifies the key by which the result collection should be ordered."),
  })
  .strict();

const assetBodySchema = z
  .object({
    properties: z
      .object({
        alternateId: z.string().optional().describe("The alternate ID of the Asset."),
        container: z.string().optional().describe("The name of the asset blob container."),
        description: z.string().optional().describe("The Asset description."),
        storageAccountName: z.string().optional().describe("The name of the storage account."),
      })
      .strict()
      .optional()
      .describe("The Asset properties."),
  })
  .strict();

const trackConditionSchema = z
  .object({
    operation: z.enum(["Equal", "NotEqual"]).describe("The track property condition operation."),
    property: z
      .enum(["Unknown", "Type", "Name", "Language", "FourCC", "Bitrate"])
      .describe("The track property type."),
    value: z.string().describe("The track property value."),
  })
  .strict();

const filterBodySchema = z
  .object({
    properties: z
      .object({
        firstQuality: z
          .object({ bitrate: z.number().int().describe("The first quality bitrate.") })
          .strict()
          .optional()
          .describe("Filter first quality."),
        presentationTimeRange: z
          .object({
            endTimestamp: z.number().int().optional(),
            forceEndTimestamp: z.boolean().optional(),
            liveBackoffDuration: z.number().int().optional(),
            presentationWindowDuration: z.number().int().optional(),
            startTimestamp: z.number().int().optional(),
            timescale: z.number().int().optional(),
          })
          .strict()
          .optional()
          .describe("The presentation time range."),
        tracks: z
          .array(
            z
              .object({ trackSelections: z.array(trackConditionSchema) })
              .strict()
              .describe("A list of track property conditions combined with a logical AND.")
          )
          .optional()
          .describe("The tracks selection conditions."),
      })
      .strict()
      .optional()
      .describe("The Media Filter properties."),
  })
  .strict();

const listContainerSasSchema = z
  .object({
    ...assetFields,
    body: z
      .object({
        expiryTime: z
          .string()
          .optional()
          .describe("The SAS URL expiration time, less than 24 hours from the current time (date-time)."),
        permissions: z
          .enum(["Read", "ReadWrite", "ReadWriteDelete"])
          .optional()
          .describe("The permissions to set on the SAS URL."),
      })
      .strict()
      .describe("The request parameters."),
  })
  .strict();

const assetWithBodySchema = z.object({ ...assetFields, body: assetBodySchema }).strict();
const filterWithBodySchema = z.object({ ...filterFields, body: filterBodySchema }).strict();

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
      description: "List Assets in the Media Services account with optional filtering and ordering.",
      method: "GET",
      path: ASSETS,
      operationId: "Assets_List",
      inputSchema: assetsListSchema,
      handler: (input) =>
        run(assetsListSchema, input, async (p): Promise<AssetCollection> =>
          client.assetsList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            orderby: p.orderby,
          })
        ),
    },
    {
      name: "assets_get",
      description: "Get the details of an Asset in the Media Services account.",
      method: "GET",
      path: ASSET,
      operationId: "Assets_Get",
      inputSchema: assetSchema,
      handler: (input) =>
        run(assetSchema, input, async (p): Promise<Asset> =>
          client.assetsGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "assets_create_or_update",
      description: "Creates or updates an Asset in the Media Services account.",
      method: "PUT",
      path: ASSET,
      operationId: "Assets_CreateOrUpdate",
      inputSchema: assetWithBodySchema,
      handler: (input) =>
        run(assetWithBodySchema, input, async (p): Promise<Asset> =>
          client.assetsCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
            body: p.body,
          })
        ),
    },
    {
      name: "assets_update",
      description: "Updates an existing Asset in the Media Services account.",
      method: "PATCH",
      path: ASSET,
      operationId: "Assets_Update",
      inputSchema: assetWithBodySchema,
      handler: (input) =>
        run(assetWithBodySchema, input, async (p): Promise<Asset> =>
          client.assetsUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
            body: p.body,
          })
        ),
    },
    {
      name: "assets_delete",
      description: "Deletes an Asset in the Media Services account.",
      method: "DELETE",
      path: ASSET,
      operationId: "Assets_Delete",
      inputSchema: assetSchema,
      handler: (input) =>
        run(assetSchema, input, async (p): Promise<undefined> =>
          client.assetsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "assets_get_encryption_key",
      description: "Gets the Asset storage encryption keys used to decrypt content created by Media Services API v2.",
      method: "POST",
      path: `${ASSET}/getEncryptionKey`,
      operationId: "Assets_GetEncryptionKey",
      inputSchema: assetSchema,
      handler: (input) =>
        run(assetSchema, input, async (p): Promise<StorageEncryptedAssetDecryptionData> =>
          client.assetsGetEncryptionKey({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "assets_list_container_sas",
      description:
        "Lists storage container URLs with shared access signatures (SAS) for uploading and downloading Asset content.",
      method: "POST",
      path: `${ASSET}/listContainerSas`,
      operationId: "Assets_ListContainerSas",
      inputSchema: listContainerSasSchema,
      handler: (input) =>
        run(listContainerSasSchema, input, async (p): Promise<AssetContainerSas> =>
          client.assetsListContainerSas({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
            body: p.body,
          })
        ),
    },
    {
      name: "assets_list_streaming_locators",
      description: "Lists Streaming Locators which are associated with this Asset.",
      method: "POST",
      path: `${ASSET}/listStreamingLocators`,
      operationId: "Assets_ListStreamingLocators",
      inputSchema: assetSchema,
      handler: (input) =>
        run(assetSchema, input, async (p): Promise<ListStreamingLocatorsResponse> =>
          client.assetsListStreamingLocators({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "asset_filters_list",
      description: "List Asset Filters associated with the specified Asset.",
      method: "GET",
      path: FILTERS,
      operationId: "AssetFilters_List",
      inputSchema: assetSchema,
      handler: (input) =>
        run(assetSchema, input, async (p): Promise<AssetFilterCollection> =>
          client.assetFiltersList({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "asset_filters_get",
      description: "Get the details of an Asset Filter associated with the specified Asset.",
      method: "GET",
      path: FILTER,
      operationId: "AssetFilters_Get",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (p): Promise<AssetFilter> =>
          client.assetFiltersGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            filterName: p.filterName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "asset_filters_create_or_update",
      description: "Creates or updates an Asset Filter associated with the specified Asset.",
      method: "PUT",
      path: FILTER,
      operationId: "AssetFilters_CreateOrUpdate",
      inputSchema: filterWithBodySchema,
      handler: (input) =>
        run(filterWithBodySchema, input, async (p): Promise<AssetFilter> =>
          client.assetFiltersCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            filterName: p.filterName,
            apiVersion: p.apiVersion,
            body: p.body,
          })
        ),
    },
    {
      name: "asset_filters_update",
      description: "Updates an existing Asset Filter associated with the specified Asset.",
      method: "PATCH",
      path: FILTER,
      operationId: "AssetFilters_Update",
      inputSchema: filterWithBodySchema,
      handler: (input) =>
        run(filterWithBodySchema, input, async (p): Promise<AssetFilter> =>
          client.assetFiltersUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            filterName: p.filterName,
            apiVersion: p.apiVersion,
            body: p.body,
          })
        ),
    },
    {
      name: "asset_filters_delete",
      description: "Deletes an Asset Filter associated with the specified Asset.",
      method: "DELETE",
      path: FILTER,
      operationId: "AssetFilters_Delete",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (p): Promise<undefined> =>
          client.assetFiltersDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            accountName: p.accountName,
            assetName: p.assetName,
            filterName: p.filterName,
            apiVersion: p.apiVersion,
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
