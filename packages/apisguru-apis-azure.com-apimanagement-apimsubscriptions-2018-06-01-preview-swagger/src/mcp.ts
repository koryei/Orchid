import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  REGENERATE_PRIMARY_KEY_PATH,
  REGENERATE_SECONDARY_KEY_PATH,
  SUBSCRIPTIONS_PATH,
  SUBSCRIPTION_PATH,
  type ClientOptions,
  type EntityTag,
  type SubscriptionContract,
  type SubscriptionList,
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

/** Semantic MCP server exposing every operation of the Subscriptions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimsubscriptions-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionStateSchema = z
  .enum(["suspended", "active", "expired", "submitted", "rejected", "cancelled"])
  .describe("Subscription state");

const baseFields = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/, "Must match ^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$")
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request"),
};

const sidFields = {
  ...baseFields,
  sid: z
    .string()
    .min(1)
    .max(256)
    .regex(/^[^*#&+:<>?]+$/, "Must match ^[^*#&+:<>?]+$")
    .describe("Subscription entity identifier, e.g. testsub"),
};

const listSchema = z
  .object({
    ...baseFields,
    filter: z
      .string()
      .optional()
      .describe("OData filter, e.g. \"name eq 'testsub'\" - supports name, displayName, state, ownerId, scope, userId, productId"),
    top: z.number().int().min(1).optional().describe("Number of records to return"),
    skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  })
  .strict();

const getSchema = z.object({ ...sidFields }).strict();

const getEntityTagSchema = z.object({ ...sidFields }).strict();

const deleteSchema = z
  .object({
    ...sidFields,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or '*' for an unconditional delete"),
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    allowTracing: z.boolean().optional().describe("Determines whether tracing can be enabled"),
    displayName: z.string().optional().describe("Subscription name"),
    expirationDate: z.string().optional().describe("Subscription expiration date (ISO 8601)"),
    ownerId: z.string().optional().describe("User identifier path: /users/{userId}"),
    primaryKey: z.string().min(1).max(256).optional().describe("Primary subscription key"),
    scope: z.string().optional().describe("Scope like /products/{productId} or /apis"),
    secondaryKey: z.string().min(1).max(256).optional().describe("Secondary subscription key"),
    state: subscriptionStateSchema.optional(),
    stateComment: z.string().optional().describe("Comments describing the state change"),
  })
  .strict();

const updateSchema = z
  .object({
    ...sidFields,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity, or '*' for an unconditional update"),
    notify: z
      .boolean()
      .optional()
      .describe("Notify the subscription owner by email when the state changes"),
    body: z
      .object({ properties: updatePropertiesSchema.optional() })
      .strict()
      .describe("Update parameters"),
  })
  .strict();

const createPropertiesSchema = z
  .object({
    allowTracing: z.boolean().optional().describe("Determines whether tracing can be enabled"),
    displayName: z.string().min(1).max(100).describe("Subscription name"),
    ownerId: z.string().optional().describe("User (user id path) for whom the subscription is created"),
    primaryKey: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Primary subscription key, generated automatically when omitted"),
    scope: z.string().min(1).describe("Scope like /products/{productId} or /apis"),
    secondaryKey: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("Secondary subscription key, generated automatically when omitted"),
    state: subscriptionStateSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...sidFields,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity, not required when creating an entity"),
    notify: z
      .boolean()
      .optional()
      .describe("Notify the subscription owner by email when the state changes"),
    body: z
      .object({ properties: createPropertiesSchema.optional() })
      .strict()
      .describe("Create parameters"),
  })
  .strict();

const regenerateKeySchema = z.object({ ...sidFields }).strict();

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
      description:
        "Lists all subscriptions of the Azure API Management service instance (GET .../subscriptions).",
      method: "GET",
      path: SUBSCRIPTIONS_PATH,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<SubscriptionList> =>
          client.subscriptionsList({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscription_delete",
      description:
        "Deletes the specified subscription (DELETE .../subscriptions/{sid}).",
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ sid: string; deleted: true }> => {
          await client.subscriptionsDelete({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            ifMatch: parsed.ifMatch,
            apiVersion: parsed.apiVersion,
          });
          return { sid: parsed.sid, deleted: true };
        }),
    },
    {
      name: "subscription_get",
      description:
        "Gets the specified subscription entity (GET .../subscriptions/{sid}).",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.subscriptionsGet({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description:
        "Gets the entity state (ETag) version of the specified subscription (HEAD .../subscriptions/{sid}).",
      method: "HEAD",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed): Promise<EntityTag> =>
          client.subscriptionsGetEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscription_update",
      description:
        "Updates the details of the specified subscription (PATCH .../subscriptions/{sid}).",
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<{ sid: string; updated: true }> => {
          await client.subscriptionsUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            ifMatch: parsed.ifMatch,
            notify: parsed.notify,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          });
          return { sid: parsed.sid, updated: true };
        }),
    },
    {
      name: "subscription_create_or_update",
      description:
        "Creates or updates the subscription of the specified user to the specified product (PUT .../subscriptions/{sid}).",
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.subscriptionsCreateOrUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
            ifMatch: parsed.ifMatch,
            notify: parsed.notify,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "subscription_regenerate_primary_key",
      description:
        "Regenerates the primary key of an existing subscription (POST .../subscriptions/{sid}/regeneratePrimaryKey).",
      method: "POST",
      path: REGENERATE_PRIMARY_KEY_PATH,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(
          regenerateKeySchema,
          input,
          async (parsed): Promise<{ sid: string; primaryKeyRegenerated: true }> => {
            await client.subscriptionsRegeneratePrimaryKey({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              apiVersion: parsed.apiVersion,
            });
            return { sid: parsed.sid, primaryKeyRegenerated: true };
          }
        ),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description:
        "Regenerates the secondary key of an existing subscription (POST .../subscriptions/{sid}/regenerateSecondaryKey).",
      method: "POST",
      path: REGENERATE_SECONDARY_KEY_PATH,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: regenerateKeySchema,
      handler: (input) =>
        run(
          regenerateKeySchema,
          input,
          async (parsed): Promise<{ sid: string; secondaryKeyRegenerated: true }> => {
            await client.subscriptionsRegenerateSecondaryKey({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
              apiVersion: parsed.apiVersion,
            });
            return { sid: parsed.sid, secondaryKeyRegenerated: true };
          }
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

export type { ClientOptions };
