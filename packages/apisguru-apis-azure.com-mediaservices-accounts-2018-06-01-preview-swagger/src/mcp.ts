import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityNameAvailabilityCheckOutput,
  type MediaService,
  type MediaServiceCollection,
  type OperationCollection,
  type SubscriptionMediaService,
  type SubscriptionMediaServiceCollection,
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

/** Semantic MCP server exposing every operation of the Media Services account API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-accounts-2018-06-01-preview-swagger";
const SERVER_VERSION = "2018-06-01-preview";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("The Azure resource group name");
const accountName = z.string().min(1).describe("The Media Services account name");
const locationName = z.string().min(1).describe("The Azure region name, e.g. japaneast");

const storageAccount = z
  .object({
    type: z.enum(["Primary", "Secondary"]).describe("The type of the storage account"),
    id: z.string().optional().describe("The ID of the storage account resource"),
  })
  .strict();

const mediaServiceBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("The Azure Region of the resource"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        mediaServiceId: z.string().optional(),
        storageAccounts: z.array(storageAccount).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkNameAvailabilityInput = z
  .object({
    name: z.string().optional().describe("The account name"),
    type: z.string().optional().describe("The account type, 'MediaServices' for Media Services accounts"),
  })
  .strict();

const syncStorageKeysInput = z
  .object({ id: z.string().optional().describe("The ID of the storage account resource") })
  .strict();

const operationsListSchema = z.object({}).strict();
const checkNameAvailabilitySchema = z
  .object({ subscriptionId, locationName, body: checkNameAvailabilityInput })
  .strict();
const listBySubscriptionSchema = z.object({ subscriptionId }).strict();
const getBySubscriptionSchema = z.object({ subscriptionId, accountName }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const accountPathSchema = z.object({ subscriptionId, resourceGroupName, accountName }).strict();
const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, body: mediaServiceBody })
  .strict();
const updateSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, body: mediaServiceBody })
  .strict();
const syncStorageKeysSchema = z
  .object({ subscriptionId, resourceGroupName, accountName, body: syncStorageKeysInput })
  .strict();

function toMediaService(input: z.infer<typeof mediaServiceBody>): MediaService {
  const out: MediaService = {};
  if (input.id !== undefined) out.id = input.id;
  if (input.name !== undefined) out.name = input.name;
  if (input.type !== undefined) out.type = input.type;
  if (input.location !== undefined) out.location = input.location;
  if (input.tags !== undefined) out.tags = input.tags;
  if (input.properties !== undefined) {
    const properties: MediaService["properties"] = {};
    if (input.properties.mediaServiceId !== undefined) properties.mediaServiceId = input.properties.mediaServiceId;
    if (input.properties.storageAccounts !== undefined) {
      properties.storageAccounts = input.properties.storageAccounts.map((account) => {
        const storage: { type: "Primary" | "Secondary"; id?: string } = { type: account.type };
        if (account.id !== undefined) storage.id = account.id;
        return storage;
      });
    }
    out.properties = properties;
  }
  return out;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      description: "List all Media Services REST API operations from GET /providers/Microsoft.Media/operations.",
      method: "GET",
      path: "/providers/Microsoft.Media/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationCollection> => client.listOperations()),
    },
    {
      name: "locations_check_name_availability",
      description:
        "Check whether a Media Service account name is available in a region via POST on the checkNameAvailability action.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
      operationId: "Locations_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<EntityNameAvailabilityCheckOutput> =>
            client.checkNameAvailability({
              subscriptionId: parsed.subscriptionId,
              locationName: parsed.locationName,
              body: parsed.body,
            })
        ),
    },
    {
      name: "mediaservices_list_by_subscription",
      description: "List the Media Services accounts of a subscription from GET /subscriptions/{subscriptionId}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
      operationId: "Mediaservices_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(
          listBySubscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionMediaServiceCollection> =>
            client.listMediaServicesBySubscription({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "mediaservices_get_by_subscription",
      description: "Get the details of one Media Services account of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_GetBySubscription",
      inputSchema: getBySubscriptionSchema,
      handler: (input) =>
        run(
          getBySubscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionMediaService> =>
            client.getMediaServiceBySubscription(parsed.accountName, parsed.subscriptionId)
        ),
    },
    {
      name: "mediaservices_list",
      description: "List the Media Services accounts of a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      operationId: "Mediaservices_List",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<MediaServiceCollection> =>
            client.listMediaServicesByResourceGroup({
              resourceGroupName: parsed.resourceGroupName,
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "mediaservices_delete",
      description: "Delete a Media Services account from a resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Delete",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(accountPathSchema, input, async (parsed): Promise<void> => {
          await client.deleteMediaService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
          });
        }),
    },
    {
      name: "mediaservices_get",
      description: "Get the details of a Media Services account in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Get",
      inputSchema: accountPathSchema,
      handler: (input) =>
        run(
          accountPathSchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.getMediaService({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            })
        ),
    },
    {
      name: "mediaservices_update",
      description: "Update an existing Media Services account with a PATCH request.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.updateMediaService(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
              },
              toMediaService(parsed.body)
            )
        ),
    },
    {
      name: "mediaservices_create_or_update",
      description: "Create or update a Media Services account with a PUT request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.createOrUpdateMediaService(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                accountName: parsed.accountName,
              },
              toMediaService(parsed.body)
            )
        ),
    },
    {
      name: "mediaservices_sync_storage_keys",
      description: "Synchronize the storage account keys of a storage account attached to a Media Services account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
      operationId: "Mediaservices_SyncStorageKeys",
      inputSchema: syncStorageKeysSchema,
      handler: (input) =>
        run(syncStorageKeysSchema, input, async (parsed): Promise<void> => {
          await client.syncStorageKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              accountName: parsed.accountName,
            },
            parsed.body
          );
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
