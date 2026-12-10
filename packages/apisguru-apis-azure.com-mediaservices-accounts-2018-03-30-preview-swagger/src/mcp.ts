import { z } from "zod";
import {
  ApiError,
  MediaServicesClient,
  type CheckNameAvailabilityInput,
  type EntityNameAvailabilityCheckOutput,
  type MediaService,
  type MediaServiceCollection,
  type OperationCollection,
  type SubscriptionMediaService,
  type SubscriptionMediaServiceCollection,
  type SyncStorageKeysInput,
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

/** Semantic MCP server exposing every operation of the Azure Media Services Accounts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-accounts-2018-03-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription.");
const accountNameSchema = z.string().min(1).describe("The Media Services account name.");
const locationNameSchema = z.string().min(1).describe("The Azure region name, for example `japaneast`.");

const storageAccountEntrySchema = z
  .object({
    id: z.string().optional().describe("The ID of the storage account resource."),
    type: z.enum(["Primary", "Secondary"]).describe("The type of the storage account."),
  })
  .strict();

const mediaServicePropertiesSchema = z
  .object({
    mediaServiceId: z.string().optional().describe("The Media Services account ID."),
    storageAccounts: z
      .array(storageAccountEntrySchema)
      .optional()
      .describe("The storage accounts for this resource."),
  })
  .strict();

const mediaServiceSchema: z.ZodType<MediaService> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    location: z.string().optional().describe("The Azure Region of the resource."),
    name: z.string().optional().describe("The name of the resource."),
    properties: mediaServicePropertiesSchema
      .optional()
      .describe("The Media Services account properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const checkNameAvailabilityInputSchema: z.ZodType<CheckNameAvailabilityInput> = z
  .object({
    name: z.string().optional().describe("The account name."),
    type: z
      .string()
      .optional()
      .describe("The account type. For a Media Services account, this should be 'MediaServices'."),
  })
  .strict();

const syncStorageKeysInputSchema: z.ZodType<SyncStorageKeysInput> = z
  .object({
    id: z.string().optional().describe("The ID of the storage account resource."),
  })
  .strict();

const emptyInputSchema = z.object({}).strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    body: checkNameAvailabilityInputSchema.describe("The request parameters."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const subscriptionAccountSchema = z
  .object({ subscriptionId: subscriptionIdSchema, accountName: accountNameSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const accountKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
  })
  .strict();

const accountBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: mediaServiceSchema.describe("The request parameters."),
  })
  .strict();

const syncStorageKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    body: syncStorageKeysInputSchema.describe("The request parameters."),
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
export function createMcpTools(client: MediaServicesClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all the Media Services operations.",
      method: "GET",
      path: "/providers/Microsoft.Media/operations",
      operationId: "Operations_List",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<OperationCollection> => client.listOperations()),
    },
    {
      name: "locations_check_name_availability",
      description: "Checks whether the Media Service resource name is available.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
      operationId: "Locations_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<EntityNameAvailabilityCheckOutput> =>
            client.checkNameAvailability(parsed.subscriptionId, parsed.locationName, parsed.body)
        ),
    },
    {
      name: "mediaservices_list_by_subscription",
      description: "List Media Services accounts in the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
      operationId: "Mediaservices_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<SubscriptionMediaServiceCollection> =>
            client.listBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "mediaservices_get_by_subscription",
      description: "Get the details of a Media Services account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_GetBySubscription",
      inputSchema: subscriptionAccountSchema,
      handler: (input) =>
        run(
          subscriptionAccountSchema,
          input,
          async (parsed): Promise<SubscriptionMediaService> =>
            client.getBySubscription(parsed.subscriptionId, parsed.accountName)
        ),
    },
    {
      name: "mediaservices_list",
      description: "List Media Services accounts in the resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      operationId: "Mediaservices_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<MediaServiceCollection> =>
            client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "mediaservices_delete",
      description: "Deletes a Media Services account.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Delete",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(accountKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAccount(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName
          );
          return null;
        }),
    },
    {
      name: "mediaservices_get",
      description: "Get the details of a Media Services account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Get",
      inputSchema: accountKeySchema,
      handler: (input) =>
        run(
          accountKeySchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.accountName)
        ),
    },
    {
      name: "mediaservices_update",
      description: "Updates an existing Media Services account.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Update",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(
          accountBodySchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "mediaservices_create_or_update",
      description: "Creates or updates a Media Services account.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_CreateOrUpdate",
      inputSchema: accountBodySchema,
      handler: (input) =>
        run(
          accountBodySchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.body
            )
        ),
    },
    {
      name: "mediaservices_sync_storage_keys",
      description:
        "Synchronizes storage account keys for a storage account associated with the Media Service account.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
      operationId: "Mediaservices_SyncStorageKeys",
      inputSchema: syncStorageKeysSchema,
      handler: (input) =>
        run(syncStorageKeysSchema, input, async (parsed): Promise<null> => {
          await client.syncStorageKeys(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.body
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MediaServicesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MediaServicesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MediaServicesClient());
