import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SubscriptionCollection,
  type SubscriptionContract,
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

/** Semantic MCP server exposing every operation of the Azure API Management Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-15";
const SERVER_VERSION = "2018-06-01-preview";

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const ITEM_PATH = `${BASE_PATH}/{sid}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier (GUID)"),
  resourceGroupName: z.string().min(1).describe("Resource group that holds the API Management service"),
  serviceName: z.string().min(1).describe("Name of the API Management service instance"),
};

const entityShape = {
  ...scopeShape,
  sid: z.string().min(1).describe("Subscription entity identifier inside the service"),
};

const listSchema = z
  .object({
    ...scopeShape,
    $filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. \"startswith(displayName,'dev')\""),
    $top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    $skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const entitySchema = z.object(entityShape).strict();

const createSchema = z
  .object({
    ...entityShape,
    ifMatch: z.string().min(1).optional().describe("ETag for the optimistic concurrency check"),
    notify: z.boolean().optional().describe("Notify the subscription owner of the state change"),
    properties: z
      .object({
        ownerId: z.string().min(1).describe("User resource identifier of the subscription owner"),
        scope: z.string().min(1).describe("Scope such as /products/{productId} or /apis/{apiId}"),
        displayName: z.string().min(1).optional().describe("Human readable subscription name"),
        primaryKey: z.string().min(1).optional().describe("Primary subscription key"),
        secondaryKey: z.string().min(1).optional().describe("Secondary subscription key"),
        state: z.enum(["active", "suspended", "submitted", "rejected", "cancelled", "expired"]).optional(),
        stateComment: z.string().optional().describe("Free-form comment describing the state"),
        allowTracing: z.boolean().optional().describe("Allow tracing requests made with this key"),
      })
      .strict(),
  })
  .strict();

const updateSchema = z
  .object({
    ...entityShape,
    ifMatch: z.string().min(1).optional().describe("ETag; defaults to * for an unconditional update"),
    notify: z.boolean().optional().describe("Notify the subscription owner of the state change"),
    properties: z
      .object({
        ownerId: z.string().min(1).optional(),
        scope: z.string().min(1).optional(),
        displayName: z.string().min(1).optional(),
        primaryKey: z.string().min(1).optional(),
        secondaryKey: z.string().min(1).optional(),
        state: z.enum(["active", "suspended", "submitted", "rejected", "cancelled", "expired"]).optional(),
        stateComment: z.string().optional(),
        allowTracing: z.boolean().optional(),
        expirationDate: z.string().datetime({ offset: true }).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "subscription_list",
      description: "List every subscription of an API Management service instance (GET .../subscriptions).",
      method: "GET",
      path: BASE_PATH,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.subscriptionList(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { $filter: parsed.$filter, $top: parsed.$top, $skip: parsed.$skip }
          )
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description: "Read the ETag of one subscription entity (HEAD .../subscriptions/{sid}).",
      method: "HEAD",
      path: ITEM_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<{ etag: string | null }> => {
          const etag = await client.subscriptionGetEntityTag(parsed);
          return { etag };
        }),
    },
    {
      name: "subscription_get",
      description: "Get one subscription entity by identifier (GET .../subscriptions/{sid}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "Subscription_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<SubscriptionContract> => client.subscriptionGet(parsed)),
    },
    {
      name: "subscription_create_or_update",
      description: "Create or update the subscription of a user to a product (PUT .../subscriptions/{sid}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.subscriptionCreateOrUpdate(
            parsed,
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch, notify: parsed.notify }
          )
        ),
    },
    {
      name: "subscription_update",
      description: "Update the details of a subscription (PATCH .../subscriptions/{sid}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ updated: boolean }> => {
          await client.subscriptionUpdate(
            parsed,
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch, notify: parsed.notify }
          );
          return { updated: true };
        }),
    },
    {
      name: "subscription_delete",
      description: "Delete a subscription permanently (DELETE .../subscriptions/{sid}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "Subscription_Delete",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.subscriptionDelete(parsed);
          return { deleted: true };
        }),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: "Regenerate the primary key of a subscription (POST .../regeneratePrimaryKey).",
      method: "POST",
      path: `${ITEM_PATH}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.subscriptionRegeneratePrimaryKey(parsed);
          return { regenerated: "primary" };
        }),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: "Regenerate the secondary key of a subscription (POST .../regenerateSecondaryKey).",
      method: "POST",
      path: `${ITEM_PATH}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.subscriptionRegenerateSecondaryKey(parsed);
          return { regenerated: "secondary" };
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
