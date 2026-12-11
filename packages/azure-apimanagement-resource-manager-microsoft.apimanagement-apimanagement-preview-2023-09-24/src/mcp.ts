import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-24";
const SERVER_VERSION = "0.0.1";

const SCOPE = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const sidField = z.string().min(1).describe("Subscription entity identifier");

const listSchema = z
  .object({
    ...SCOPE,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const entitySchema = z.object({ ...SCOPE, sid: sidField }).strict();

const createSchema = z
  .object({
    ...SCOPE,
    sid: sidField,
    notify: z.boolean().optional().describe("Notify the subscription owner by email"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    appType: z.string().min(1).optional().describe("Application type, e.g. developerPortal"),
    body: z.record(z.unknown()).describe("SubscriptionCreateParameters payload"),
  })
  .strict();

const updateSchema = z
  .object({
    ...SCOPE,
    sid: sidField,
    notify: z.boolean().optional().describe("Notify the subscription owner by email"),
    ifMatch: z.string().min(1).describe("ETag of the entity to update (required)"),
    appType: z.string().min(1).optional().describe("Application type, e.g. developerPortal"),
    body: z.record(z.unknown()).describe("SubscriptionUpdateParameters payload"),
  })
  .strict();

const deleteSchema = z
  .object({ ...SCOPE, sid: sidField, ifMatch: z.string().min(1).describe("ETag of the entity to delete") })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const base =
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
  return [
    {
      name: "subscription_list",
      description: "List every subscription of the API Management service instance (GET .../subscriptions).",
      method: "GET",
      path: base,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.subscriptionList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description: "Read the ETag of one subscription without its body (HEAD .../subscriptions/{sid}).",
      method: "HEAD",
      path: `${base}/{sid}`,
      operationId: "Subscription_GetEntityTag",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) =>
          client.subscriptionGetEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "subscription_get",
      description: "Get the details of one subscription entity (GET .../subscriptions/{sid}).",
      method: "GET",
      path: `${base}/{sid}`,
      operationId: "Subscription_Get",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) =>
          client.subscriptionGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "subscription_create_or_update",
      description: "Create or update the subscription of a user to a product (PUT .../subscriptions/{sid}).",
      method: "PUT",
      path: `${base}/{sid}`,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.subscriptionCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            notify: parsed.notify,
            ifMatch: parsed.ifMatch,
            appType: parsed.appType,
            body: parsed.body,
          })
        ),
    },
    {
      name: "subscription_update",
      description: "Update the details of a subscription (PATCH .../subscriptions/{sid}).",
      method: "PATCH",
      path: `${base}/{sid}`,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.subscriptionUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            notify: parsed.notify,
            ifMatch: parsed.ifMatch,
            appType: parsed.appType,
            body: parsed.body,
          })
        ),
    },
    {
      name: "subscription_delete",
      description: "Delete the specified subscription (DELETE .../subscriptions/{sid}).",
      method: "DELETE",
      path: `${base}/{sid}`,
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.subscriptionDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            ifMatch: parsed.ifMatch,
          })
        ),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: "Regenerate the primary key of a subscription (POST .../regeneratePrimaryKey).",
      method: "POST",
      path: `${base}/{sid}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) =>
          client.subscriptionRegeneratePrimaryKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: "Regenerate the secondary key of a subscription (POST .../regenerateSecondaryKey).",
      method: "POST",
      path: `${base}/{sid}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) =>
          client.subscriptionRegenerateSecondaryKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "subscription_list_secrets",
      description: "Get the primary and secondary keys of a subscription (POST .../listSecrets).",
      method: "POST",
      path: `${base}/{sid}/listSecrets`,
      operationId: "Subscription_ListSecrets",
      inputSchema: entitySchema,
      handler: (input) =>
        run(entitySchema, input, async (parsed) =>
          client.subscriptionListSecrets({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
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
