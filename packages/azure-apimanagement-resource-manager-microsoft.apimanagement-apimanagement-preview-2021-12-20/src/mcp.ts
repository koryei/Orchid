import { z } from "zod";
import {
  ApiError,
  SubscriptionClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure API Management Subscription API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-20";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;

const sidSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Subscription entity identifier, unique within the API Management service instance");

const pagingShape = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().min(1).optional().describe("Number of records to return ($top)"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip ($skip)"),
};

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional update (If-Match header)");

const subscriptionStateSchema = z.enum(["suspended", "active", "expired", "submitted", "rejected", "cancelled"]);

const appTypeSchema = z.enum(["developerPortal"]).optional().describe("Application sending the request");

const listSubscriptionsSchema = z.object({ ...pagingShape }).strict();

const sidOnlySchema = z.object({ sid: sidSchema }).strict();

const deleteSubscriptionSchema = z
  .object({
    sid: sidSchema,
    ifMatch: ifMatchSchema,
  })
  .strict();

const createOrUpdateSubscriptionSchema = z
  .object({
    sid: sidSchema,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity when updating an existing subscription"),
    notify: z.boolean().optional().describe("Notify the subscription owner by email"),
    appType: appTypeSchema,
    properties: z
      .object({
        allowTracing: z.boolean().optional().describe("Enable or disable tracing of the subscription"),
        displayName: z.string().min(1).max(300).optional().describe("Subscription name"),
        ownerId: z.string().min(1).describe("User identifier owning the subscription"),
        primaryKey: z.string().min(1).optional().describe("Primary subscription key"),
        scope: z.string().min(1).describe("Scope of the subscription, usually a product resource id"),
        secondaryKey: z.string().min(1).optional().describe("Secondary subscription key"),
        stateComment: z.string().optional().describe("Optional comments describing the state"),
      })
      .strict()
      .describe("Create parameters"),
  })
  .strict();

const updateSubscriptionSchema = z
  .object({
    sid: sidSchema,
    ifMatch: ifMatchSchema,
    notify: z.boolean().optional().describe("Notify the subscription owner by email"),
    appType: appTypeSchema,
    properties: z
      .object({
        allowTracing: z.boolean().optional().describe("Enable or disable tracing of the subscription"),
        displayName: z.string().min(1).max(300).optional().describe("Subscription name"),
        expirationDate: z.string().optional().describe("Subscription expiration date (ISO 8601)"),
        ownerId: z.string().min(1).optional().describe("User identifier owning the subscription"),
        primaryKey: z.string().min(1).optional().describe("Primary subscription key"),
        scope: z.string().min(1).optional().describe("Scope of the subscription, usually a product resource id"),
        secondaryKey: z.string().min(1).optional().describe("Secondary subscription key"),
        state: subscriptionStateSchema.optional().describe("Subscription state"),
        stateComment: z.string().optional().describe("Optional comments describing the state"),
      })
      .strict()
      .optional()
      .describe("Update parameters"),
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
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SubscriptionClient): readonly McpTool[] {
  return [
    {
      name: "subscription_list",
      description: "Lists all subscriptions of the API Management service instance.",
      method: "GET",
      path: SUBSCRIPTIONS_PATH,
      operationId: "Subscription_List",
      inputSchema: listSubscriptionsSchema,
      handler: (input) =>
        run(listSubscriptionsSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.listSubscriptions({ filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "subscription_delete",
      description: "Deletes the specified subscription.",
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Delete",
      inputSchema: deleteSubscriptionSchema,
      handler: (input) =>
        run(deleteSubscriptionSchema, input, async (parsed): Promise<string> => {
          await client.deleteSubscription(parsed.sid, { ifMatch: parsed.ifMatch });
          return `deleted subscription ${parsed.sid}`;
        }),
    },
    {
      name: "subscription_get",
      description: "Gets the specified Subscription entity.",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Get",
      inputSchema: sidOnlySchema,
      handler: (input) =>
        run(sidOnlySchema, input, async (parsed): Promise<SubscriptionContract> => client.getSubscription(parsed.sid)),
    },
    {
      name: "subscription_get_entity_tag",
      description: "Gets the entity state (Etag) version of the subscription specified by its identifier.",
      method: "HEAD",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: sidOnlySchema,
      handler: (input) =>
        run(sidOnlySchema, input, async (parsed): Promise<string> => {
          const result = await client.getSubscriptionEntityTag(parsed.sid);
          return result.etag ?? "";
        }),
    },
    {
      name: "subscription_update",
      description: "Updates the details of a subscription specified by its identifier.",
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSubscriptionSchema,
      handler: (input) =>
        run(updateSubscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.updateSubscription(
            parsed.sid,
            parsed.properties === undefined ? {} : { properties: parsed.properties },
            parsed.ifMatch,
            { notify: parsed.notify, appType: parsed.appType }
          )
        ),
    },
    {
      name: "subscription_create_or_update",
      description: "Creates or updates the subscription of a specified user to the specified product.",
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createOrUpdateSubscriptionSchema,
      handler: (input) =>
        run(createOrUpdateSubscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.createOrUpdateSubscription(
            parsed.sid,
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch, notify: parsed.notify, appType: parsed.appType }
          )
        ),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: "Regenerates the primary key of an existing subscription of the API Management service instance.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: sidOnlySchema,
      handler: (input) =>
        run(sidOnlySchema, input, async (parsed): Promise<string> => {
          await client.regeneratePrimaryKey(parsed.sid);
          return `regenerated primary key for ${parsed.sid}`;
        }),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: "Regenerates the secondary key of an existing subscription of the API Management service instance.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: sidOnlySchema,
      handler: (input) =>
        run(sidOnlySchema, input, async (parsed): Promise<string> => {
          await client.regenerateSecondaryKey(parsed.sid);
          return `regenerated secondary key for ${parsed.sid}`;
        }),
    },
    {
      name: "subscription_list_secrets",
      description: "Gets the specified Subscription keys.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/listSecrets`,
      operationId: "Subscription_ListSecrets",
      inputSchema: sidOnlySchema,
      handler: (input) =>
        run(sidOnlySchema, input, async (parsed): Promise<SubscriptionKeysContract> =>
          client.listSubscriptionSecrets(parsed.sid)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SubscriptionClient): McpServer {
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

const DEFAULT_CLIENT_OPTIONS: ClientOptions = {
  subscriptionId: "subscriptionId",
  resourceGroupName: "resourceGroupName",
  serviceName: "serviceName",
};

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SubscriptionClient(DEFAULT_CLIENT_OPTIONS));

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SubscriptionClient(DEFAULT_CLIENT_OPTIONS));
