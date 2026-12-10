import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityOutput,
  type MediaService,
  type MediaServiceCollection,
  type OperationListResult,
  type RegenerateKeyOutput,
  type ServiceKeys,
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

/** Semantic MCP server exposing every operation of the Media Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-media-2015-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The unique identifier for a Microsoft Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group within the Azure subscription.");
const mediaServiceName = z
  .string()
  .min(3)
  .max(24)
  .regex(/^[a-z0-9]{3,24}$/)
  .describe("Name of the Media Service (3-24 lowercase alphanumeric characters).");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to use; defaults to 2015-10-01.");
const storageAccount = z
  .object({
    id: z.string().min(1).describe("The id of the storage account resource."),
    isPrimary: z.boolean().describe("Whether this is the primary storage account."),
  })
  .strict();
const mediaServiceProperties = z
  .object({
    storageAccounts: z.array(storageAccount).optional().describe("The storage accounts for this resource."),
  })
  .strict();
const mediaServiceBody = z
  .object({
    location: z.string().min(1).optional().describe("The geographic location of the resource."),
    tags: z.record(z.string()).optional().describe("Tags to categorize the resource."),
    properties: mediaServiceProperties.optional().describe("The additional properties of the resource."),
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

const operationsListSchema = z.object({ apiVersion }).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId,
    name: z
      .string()
      .min(3)
      .max(24)
      .regex(/^[a-z0-9]{3,24}$/)
      .describe("The Media Service resource name to check; must be globally unique."),
    type: z.literal("mediaservices").describe("Type of MediaService resource."),
    apiVersion,
  })
  .strict();

const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const mediaServiceTargetSchema = z
  .object({ subscriptionId, resourceGroupName, mediaServiceName, apiVersion })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    mediaServiceName,
    mediaService: mediaServiceBody.describe("Media Service properties for the request."),
    apiVersion,
  })
  .strict();

const regenerateKeySchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    mediaServiceName,
    keyType: z.enum(["Primary", "Secondary"]).describe("Which key to regenerate."),
    apiVersion,
  })
  .strict();

const syncStorageKeysSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    mediaServiceName,
    storageAccountId: z.string().min(1).describe("The id of the storage account resource."),
    apiVersion,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "List all of the available Media Services REST API operations from GET /providers/Microsoft.Media/operations.",
      method: "GET",
      path: "/providers/Microsoft.Media/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (p): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: p.apiVersion })
        ),
    },
    {
      name: "media_service_check_name_availability",
      description:
        "Check whether a globally unique Media Service resource name is available (POST .../CheckNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/CheckNameAvailability",
      operationId: "MediaService_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (p): Promise<CheckNameAvailabilityOutput> =>
          client.checkNameAvailability(
            p.subscriptionId,
            { name: p.name, type: p.type },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "media_service_list_by_resource_group",
      description: "List all of the Media Services in a resource group (GET .../mediaservices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      operationId: "MediaService_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (p): Promise<MediaServiceCollection> =>
          client.listMediaServices(p.subscriptionId, p.resourceGroupName, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "media_service_get",
      description: "Get a Media Service by name (GET .../mediaservices/{mediaServiceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      operationId: "MediaService_Get",
      inputSchema: mediaServiceTargetSchema,
      handler: (input) =>
        run(mediaServiceTargetSchema, input, async (p): Promise<MediaService> =>
          client.getMediaService(p.subscriptionId, p.resourceGroupName, p.mediaServiceName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "media_service_create",
      description: "Create a Media Service (PUT .../mediaservices/{mediaServiceName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      operationId: "MediaService_Create",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (p): Promise<MediaService> =>
          client.createMediaService(
            p.subscriptionId,
            p.resourceGroupName,
            p.mediaServiceName,
            p.mediaService,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "media_service_update",
      description: "Update a Media Service (PATCH .../mediaservices/{mediaServiceName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      operationId: "MediaService_Update",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (p): Promise<MediaService> =>
          client.updateMediaService(
            p.subscriptionId,
            p.resourceGroupName,
            p.mediaServiceName,
            p.mediaService,
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "media_service_delete",
      description: "Delete a Media Service (DELETE .../mediaservices/{mediaServiceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}",
      operationId: "MediaService_Delete",
      inputSchema: mediaServiceTargetSchema,
      handler: (input) =>
        run(mediaServiceTargetSchema, input, async (p): Promise<{ deleted: boolean }> => {
          await client.deleteMediaService(p.subscriptionId, p.resourceGroupName, p.mediaServiceName, {
            apiVersion: p.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "media_service_list_keys",
      description: "List the keys for a Media Service (POST .../mediaservices/{mediaServiceName}/listKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/listKeys",
      operationId: "MediaService_ListKeys",
      inputSchema: mediaServiceTargetSchema,
      handler: (input) =>
        run(mediaServiceTargetSchema, input, async (p): Promise<ServiceKeys> =>
          client.listKeys(p.subscriptionId, p.resourceGroupName, p.mediaServiceName, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "media_service_regenerate_key",
      description:
        "Regenerate the primary or secondary key for a Media Service (POST .../mediaservices/{mediaServiceName}/regenerateKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/regenerateKey",
      operationId: "MediaService_RegenerateKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(regenerateKeySchema, input, async (p): Promise<RegenerateKeyOutput> =>
          client.regenerateKey(
            p.subscriptionId,
            p.resourceGroupName,
            p.mediaServiceName,
            { keyType: p.keyType },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "media_service_sync_storage_keys",
      description:
        "Synchronize storage account keys for a storage account of a Media Service (POST .../mediaservices/{mediaServiceName}/syncStorageKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{mediaServiceName}/syncStorageKeys",
      operationId: "MediaService_SyncStorageKeys",
      inputSchema: syncStorageKeysSchema,
      handler: (input) =>
        run(syncStorageKeysSchema, input, async (p): Promise<{ synced: boolean }> => {
          await client.syncStorageKeys(
            p.subscriptionId,
            p.resourceGroupName,
            p.mediaServiceName,
            { id: p.storageAccountId },
            { apiVersion: p.apiVersion }
          );
          return { synced: true };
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
