import { z } from "zod";
import {
  ApiError,
  MediaServicesClient,
  type CheckNameAvailabilityInput,
  type ClientOptions,
  type EntityNameAvailabilityCheckOutput,
  type MediaService,
  type OperationCollection,
  type SubscriptionMediaService,
  type SubscriptionMediaServiceCollection,
  type MediaServiceCollection,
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

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-accounts-2018-07-01-swagger";
const SERVER_VERSION = "2018-07-01";

/** Azure subscription identifier path parameter. */
const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "subscriptionId must be a plain identifier")
  .describe("The unique identifier for a Microsoft Azure subscription");

/** Resource group name path parameter. */
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "resourceGroupName must be a plain identifier")
  .describe("The name of the resource group within the Azure subscription");

/** Media Services account name path parameter. */
const accountNameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "accountName must be a plain identifier")
  .describe("The Media Services account name");

/** Azure location name path parameter. */
const locationNameSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "locationName must be a plain identifier")
  .describe("The name of the location, for example japaneast");

const emptySchema = z.object({}).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const accountBySubscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, accountName: accountNameSchema })
  .strict();

const checkNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    locationName: locationNameSchema,
    name: z.string().min(1).max(200).describe("The account name to check"),
    type: z
      .string()
      .min(1)
      .max(100)
      .describe("The account type; 'MediaServices' for a Media Services account"),
  })
  .strict();

const resourceGroupListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const accountSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
  })
  .strict();

const storageAccountSchema = z
  .object({
    id: z.string().max(2048).optional().describe("The ID of the storage account resource"),
    type: z.enum(["Primary", "Secondary"]).describe("The type of the storage account"),
  })
  .strict();

const mediaServiceBodySchema = z
  .object({
    location: z.string().max(200).optional().describe("The Azure Region of the resource"),
    tags: z
      .record(z.string(), z.string())
      .optional()
      .describe("Resource tags as a flat string map"),
    properties: z
      .object({
        storageAccounts: z.array(storageAccountSchema).max(50).optional(),
      })
      .strict()
      .optional()
      .describe("Properties of the Media Services account"),
  })
  .strict();

const syncStorageKeysSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
    id: z.string().max(2048).optional().describe("The ID of the storage account resource"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
export function createMcpTools(client: MediaServicesClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "List all the Media Services operations exposed by the resource provider (GET /providers/Microsoft.Media/operations).",
      method: "GET",
      path: "/providers/Microsoft.Media/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationCollection> => client.operationsList()),
    },
    {
      name: "locations_check_name_availability",
      description:
        "Check whether a Media Services account name is available in a location (POST /subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/locations/{locationName}/checkNameAvailability",
      operationId: "Locations_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<EntityNameAvailabilityCheckOutput> => {
            const body: CheckNameAvailabilityInput = { name: parsed.name, type: parsed.type };
            return client.locationsCheckNameAvailability(
              parsed.subscriptionId,
              parsed.locationName,
              body
            );
          }
        ),
    },
    {
      name: "mediaservices_list_by_subscription",
      description:
        "List the Media Services accounts of a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices",
      operationId: "Mediaservices_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionMediaServiceCollection> =>
            client.mediaservicesListBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "mediaservices_get_by_subscription",
      description:
        "Get the details of a Media Services account by subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_GetBySubscription",
      inputSchema: accountBySubscriptionSchema,
      handler: (input) =>
        run(
          accountBySubscriptionSchema,
          input,
          async (parsed): Promise<SubscriptionMediaService> =>
            client.mediaservicesGetBySubscription(parsed.subscriptionId, parsed.accountName)
        ),
    },
    {
      name: "mediaservices_list",
      description:
        "List the Media Services accounts of a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices",
      operationId: "Mediaservices_List",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(
          resourceGroupListSchema,
          input,
          async (parsed): Promise<MediaServiceCollection> =>
            client.mediaservicesList(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "mediaservices_delete",
      description:
        "Delete a Media Services account (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Delete",
      inputSchema: accountSchema,
      handler: (input) =>
        run(accountSchema, input, async (parsed) => {
          await client.mediaservicesDelete(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.subscriptionId
          );
          return { deleted: parsed.accountName };
        }),
    },
    {
      name: "mediaservices_get",
      description:
        "Get the details of a Media Services account in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Get",
      inputSchema: accountSchema,
      handler: (input) =>
        run(
          accountSchema,
          input,
          async (parsed): Promise<MediaService> =>
            client.mediaservicesGet(
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.subscriptionId
            )
        ),
    },
    {
      name: "mediaservices_update",
      description:
        "Update an existing Media Services account (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_Update",
      inputSchema: accountSchema.extend({ body: mediaServiceBodySchema }).strict(),
      handler: (input) =>
        run(
          accountSchema.extend({ body: mediaServiceBodySchema }).strict(),
          input,
          async (parsed): Promise<MediaService> =>
            client.mediaservicesUpdate(
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.subscriptionId,
              parsed.body as MediaService
            )
        ),
    },
    {
      name: "mediaservices_create_or_update",
      description:
        "Create or update a Media Services account (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}",
      operationId: "Mediaservices_CreateOrUpdate",
      inputSchema: accountSchema.extend({ body: mediaServiceBodySchema }).strict(),
      handler: (input) =>
        run(
          accountSchema.extend({ body: mediaServiceBodySchema }).strict(),
          input,
          async (parsed): Promise<MediaService> =>
            client.mediaservicesCreateOrUpdate(
              parsed.resourceGroupName,
              parsed.accountName,
              parsed.subscriptionId,
              parsed.body as MediaService
            )
        ),
    },
    {
      name: "mediaservices_sync_storage_keys",
      description:
        "Synchronize storage account keys for a storage account attached to a Media Services account (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/syncStorageKeys",
      operationId: "Mediaservices_SyncStorageKeys",
      inputSchema: syncStorageKeysSchema,
      handler: (input) =>
        run(syncStorageKeysSchema, input, async (parsed) => {
          const body: SyncStorageKeysInput = parsed.id === undefined ? {} : { id: parsed.id };
          await client.mediaservicesSyncStorageKeys(
            parsed.resourceGroupName,
            parsed.accountName,
            parsed.subscriptionId,
            body
          );
          return { synchronized: parsed.accountName };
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

export type { ClientOptions };
