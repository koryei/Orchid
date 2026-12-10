import { z } from "zod";
import { ApiError, OrchidClient, type ApiResponse, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-13";
const SERVER_VERSION = "0.0.1";

/** Path parameters shared by every subscription operation. */
const serviceSchema = z.object({
  subscriptionId: z.string().min(1).describe("Azure subscription identifier (GUID)."),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service."),
  serviceName: z.string().min(1).describe("Name of the API Management service instance."),
});

/** Path parameters identifying a single subscription. */
const subscriptionSchema = serviceSchema.extend({
  sid: z.string().min(1).describe("Subscription entity identifier."),
});

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("JSON request body.");

const listSchema = serviceSchema
  .extend({
    filter: z.string().min(1).optional().describe("OData $filter expression over subscription fields."),
    top: z.number().int().nonnegative().optional().describe("Maximum number of records to return ($top)."),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)."),
  })
  .strict();

const entityTagSchema = subscriptionSchema.strict();

const getSchema = subscriptionSchema.strict();

const createOrUpdateSchema = subscriptionSchema
  .extend({
    body: jsonObjectSchema,
    notify: z.boolean().optional().describe("Notify the subscribed user about the change."),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)."),
  })
  .strict();

const updateSchema = subscriptionSchema
  .extend({
    body: jsonObjectSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity to update (required If-Match)."),
    notify: z.boolean().optional().describe("Notify the subscribed user about the change."),
  })
  .strict();

const deleteSchema = subscriptionSchema
  .extend({
    ifMatch: z.string().min(1).describe("ETag of the entity to delete (required If-Match)."),
  })
  .strict();

const keySchema = subscriptionSchema.strict();

const SUBSCRIPTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";

const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;

/** Reduce an SDK envelope to the semantic payload an MCP client consumes. */
function payload<T>(response: ApiResponse<T>): unknown {
  if (response.data === undefined) {
    return { status: response.status, etag: response.etag };
  }
  return response.data;
}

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
      name: "subscription_list",
      description: "List all subscriptions of the API Management service instance (GET subscriptions).",
      method: "GET",
      path: SUBSCRIPTIONS_PATH,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          payload(
            await client.listSubscriptions({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
            })
          )
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description: "Read the entity state (ETag) version of a subscription (HEAD subscriptions/{sid}).",
      method: "HEAD",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed) =>
          payload(
            await client.getSubscriptionEntityTag({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            })
          )
        ),
    },
    {
      name: "subscription_get",
      description: "Get the specified subscription entity (GET subscriptions/{sid}).",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          payload(
            await client.getSubscription({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            })
          )
        ),
    },
    {
      name: "subscription_create_or_update",
      description: "Create or update the subscription of a user to a product (PUT subscriptions/{sid}).",
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          payload(
            await client.createOrUpdateSubscription({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              body: parsed.body as JsonObject,
              notify: parsed.notify,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "subscription_update",
      description: "Update the details of an existing subscription (PATCH subscriptions/{sid}).",
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          payload(
            await client.updateSubscription({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              body: parsed.body as JsonObject,
              ifMatch: parsed.ifMatch,
              notify: parsed.notify,
            })
          )
        ),
    },
    {
      name: "subscription_delete",
      description: "Delete the specified subscription (DELETE subscriptions/{sid}).",
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          payload(
            await client.deleteSubscription({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              ifMatch: parsed.ifMatch,
            })
          )
        ),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: "Regenerate the primary key of an existing subscription (POST regeneratePrimaryKey).",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed) =>
          payload(
            await client.regeneratePrimaryKey({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            })
          )
        ),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: "Regenerate the secondary key of an existing subscription (POST regenerateSecondaryKey).",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed) =>
          payload(
            await client.regenerateSecondaryKey({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            })
          )
        ),
    },
    {
      name: "subscription_list_secrets",
      description: "Get the primary and secondary keys of a subscription (POST listSecrets).",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/listSecrets`,
      operationId: "Subscription_ListSecrets",
      inputSchema: keySchema,
      handler: (input) =>
        run(keySchema, input, async (parsed) =>
          payload(
            await client.listSecrets({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            })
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
