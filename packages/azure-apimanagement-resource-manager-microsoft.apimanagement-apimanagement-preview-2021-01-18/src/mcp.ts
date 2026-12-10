import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type SubscriptionCollection,
  type SubscriptionContract,
  type SubscriptionKeysContract,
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

/** Semantic MCP server exposing every operation of the Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-18";
const SERVER_VERSION = "0.0.1";

const servicePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";
const subscriptionsPath = `${servicePath}/subscriptions`;
const subscriptionPath = `${subscriptionsPath}/{sid}`;

const scopeFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group of the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const subscriptionFields = {
  ...scopeFields,
  sid: z.string().min(1).describe("Subscription entity identifier"),
};

const scopeSchema = z.object(scopeFields).strict();

const subscriptionSchema = z.object(subscriptionFields).strict();

const listSchema = z
  .object({
    ...scopeFields,
    filter: z
      .string()
      .optional()
      .describe("OData $filter on name, displayName, stateComment, ownerId, scope, userId, productId, state"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...subscriptionFields,
    ownerId: z.string().min(1).describe("User id owning the subscription"),
    scope: z.string().min(1).describe("Scope, e.g. /products/{productId} or /apis/{apiId}"),
    displayName: z.string().optional().describe("Display name of the subscription"),
    primaryKey: z.string().optional().describe("Primary subscription key"),
    secondaryKey: z.string().optional().describe("Secondary subscription key"),
    stateComment: z.string().optional().describe("Comment about the subscription state"),
    allowTracing: z.boolean().optional().describe("Allow tracing on the subscription"),
    notify: z.boolean().optional().describe("Send the state change notification e-mail"),
    appType: z.string().optional().describe("Portal application type"),
    ifMatch: z.string().optional().describe("ETag for an optimistic-concurrency update"),
  })
  .strict();

const updateSchema = z
  .object({
    ...subscriptionFields,
    ownerId: z.string().min(1).optional().describe("New owner user id"),
    scope: z.string().min(1).optional().describe("New scope"),
    displayName: z.string().optional().describe("New display name"),
    primaryKey: z.string().optional().describe("New primary key"),
    secondaryKey: z.string().optional().describe("New secondary key"),
    stateComment: z.string().optional().describe("Comment about the subscription state"),
    allowTracing: z.boolean().optional().describe("Allow tracing on the subscription"),
    expirationDate: z.string().optional().describe("Expiration date (ISO-8601)"),
    notify: z.boolean().optional().describe("Send the state change notification e-mail"),
    appType: z.string().optional().describe("Portal application type"),
    ifMatch: z.string().min(1).describe("ETag of the entity being updated"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...subscriptionFields,
    ifMatch: z.string().min(1).describe("ETag of the entity being deleted"),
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
      description: `List every Subscription entity of an API Management service instance (GET ${subscriptionsPath}).`,
      method: "GET",
      path: subscriptionsPath,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<SubscriptionCollection> =>
          client.listSubscriptions({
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
      description: `Get the entity state (ETag) of one Subscription (HEAD ${subscriptionPath}).`,
      method: "HEAD",
      path: subscriptionPath,
      operationId: "Subscription_GetEntityTag",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<string | undefined> =>
          client.getSubscriptionEntityTag(parsed)
        ),
    },
    {
      name: "subscription_get",
      description: `Get the specified Subscription entity (GET ${subscriptionPath}).`,
      method: "GET",
      path: subscriptionPath,
      operationId: "Subscription_Get",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          (await client.getSubscription(parsed)).data
        ),
    },
    {
      name: "subscription_create_or_update",
      description: `Create or update a Subscription of a user to a product (PUT ${subscriptionPath}).`,
      method: "PUT",
      path: subscriptionPath,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SubscriptionContract> => {
          const result = await client.createOrUpdateSubscription(
            parsed,
            {
              properties: {
                ownerId: parsed.ownerId,
                scope: parsed.scope,
                displayName: parsed.displayName,
                primaryKey: parsed.primaryKey,
                secondaryKey: parsed.secondaryKey,
                stateComment: parsed.stateComment,
                allowTracing: parsed.allowTracing,
              },
            },
            { notify: parsed.notify, appType: parsed.appType, ifMatch: parsed.ifMatch }
          );
          return result.data;
        }),
    },
    {
      name: "subscription_update",
      description: `Update the details of a Subscription (PATCH ${subscriptionPath}).`,
      method: "PATCH",
      path: subscriptionPath,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<SubscriptionContract> => {
          const result = await client.updateSubscription(
            parsed,
            {
              properties: {
                ownerId: parsed.ownerId,
                scope: parsed.scope,
                displayName: parsed.displayName,
                primaryKey: parsed.primaryKey,
                secondaryKey: parsed.secondaryKey,
                stateComment: parsed.stateComment,
                allowTracing: parsed.allowTracing,
                expirationDate: parsed.expirationDate,
              },
            },
            { notify: parsed.notify, appType: parsed.appType, ifMatch: parsed.ifMatch }
          );
          return result.data;
        }),
    },
    {
      name: "subscription_delete",
      description: `Delete the specified Subscription (DELETE ${subscriptionPath}).`,
      method: "DELETE",
      path: subscriptionPath,
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          const result = await client.deleteSubscription(parsed, { ifMatch: parsed.ifMatch });
          return `deleted (HTTP ${result.status})`;
        }),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: `Regenerate the primary key of a Subscription (POST ${subscriptionPath}/regeneratePrimaryKey).`,
      method: "POST",
      path: `${subscriptionPath}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<string> => {
          const result = await client.regeneratePrimaryKey(parsed);
          return `primary key regenerated (HTTP ${result.status})`;
        }),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: `Regenerate the secondary key of a Subscription (POST ${subscriptionPath}/regenerateSecondaryKey).`,
      method: "POST",
      path: `${subscriptionPath}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<string> => {
          const result = await client.regenerateSecondaryKey(parsed);
          return `secondary key regenerated (HTTP ${result.status})`;
        }),
    },
    {
      name: "subscription_list_secrets",
      description: `Get the keys of a Subscription (POST ${subscriptionPath}/listSecrets).`,
      method: "POST",
      path: `${subscriptionPath}/listSecrets`,
      operationId: "Subscription_ListSecrets",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SubscriptionKeysContract> =>
          (await client.listSubscriptionSecrets(parsed)).data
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
