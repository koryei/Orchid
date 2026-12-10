import { z } from "zod";
import { ApiError, ApiManagementClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-26";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SUBSCRIPTIONS_PATH = `${SERVICE_PATH}/subscriptions`;
const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;

const scopeSchema = {
  subscriptionId: z.string().min(1).describe("Azure subscription id owning the API Management service"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const subscriptionScopeSchema = {
  ...scopeSchema,
  sid: z.string().min(1).describe("Subscription entity identifier"),
};

const createPropertiesSchema = z
  .object({
    ownerId: z.string().min(1).describe("User identifier owning the subscription"),
    scope: z.string().min(1).describe("Scope of the subscription, e.g. a product resource id"),
    displayName: z.string().min(1).describe("Friendly subscription name"),
    primaryKey: z.string().min(1).optional().describe("Optional primary key"),
    secondaryKey: z.string().min(1).optional().describe("Optional secondary key"),
    stateComment: z.string().optional().describe("Optional comment about the subscription state"),
    allowTracing: z.boolean().optional().describe("Whether tracing is enabled for the subscription"),
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    displayName: z.string().min(1).optional().describe("Friendly subscription name"),
    primaryKey: z.string().min(1).optional().describe("Optional primary key"),
    secondaryKey: z.string().min(1).optional().describe("Optional secondary key"),
    stateComment: z.string().optional().describe("Optional comment about the subscription state"),
    allowTracing: z.boolean().optional().describe("Whether tracing is enabled for the subscription"),
  })
  .strict();

const listSchema = z
  .object({
    ...scopeSchema,
    filter: z.string().optional().describe("OData filter, e.g. name eq 'my-sub'"),
    top: z.number().int().positive().optional().describe("Maximum number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const entityTagSchema = z.object({ ...subscriptionScopeSchema }).strict();

const getSchema = z.object({ ...subscriptionScopeSchema }).strict();

const createSchema = z
  .object({
    ...subscriptionScopeSchema,
    properties: createPropertiesSchema,
    notify: z.boolean().optional().describe("Send a state-change notification email"),
    appType: z.string().optional().describe("Application type distinguishing the subscription kind"),
    ifMatch: z.string().min(1).optional().describe("Entity tag for optimistic concurrency"),
  })
  .strict();

const updateSchema = z
  .object({
    ...subscriptionScopeSchema,
    properties: updatePropertiesSchema,
    ifMatch: z.string().min(1).describe("Entity tag of the current entity state"),
    notify: z.boolean().optional().describe("Send a state-change notification email"),
    appType: z.string().optional().describe("Application type distinguishing the subscription kind"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...subscriptionScopeSchema,
    ifMatch: z.string().min(1).describe("Entity tag of the current entity state"),
  })
  .strict();

const regenerateSchema = z.object({ ...subscriptionScopeSchema }).strict();

const secretsSchema = z.object({ ...subscriptionScopeSchema }).strict();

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
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return [
    {
      name: "subscription_list",
      description: `Lists all subscriptions of the API Management service instance (GET ${SUBSCRIPTIONS_PATH}).`,
      method: "GET",
      path: SUBSCRIPTIONS_PATH,
      operationId: "Subscription_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listSubscriptions(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
            },
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip }
          )
        ),
    },
    {
      name: "subscription_get_entity_tag",
      description: `Gets the entity state (Etag) version of a subscription (HEAD ${SUBSCRIPTION_PATH}).`,
      method: "HEAD",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_GetEntityTag",
      inputSchema: entityTagSchema,
      handler: (input) =>
        run(entityTagSchema, input, async (parsed) =>
          client.getSubscriptionEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "subscription_get",
      description: `Gets the specified Subscription entity (GET ${SUBSCRIPTION_PATH}).`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getSubscription({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "subscription_create_or_update",
      description: `Creates or updates the subscription of a user to a product (PUT ${SUBSCRIPTION_PATH}).`,
      method: "PUT",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createOrUpdateSubscription(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { properties: parsed.properties },
            { notify: parsed.notify, appType: parsed.appType, ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "subscription_update",
      description: `Updates the details of a subscription (PATCH ${SUBSCRIPTION_PATH}).`,
      method: "PATCH",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateSubscription(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            { properties: parsed.properties },
            { ifMatch: parsed.ifMatch, notify: parsed.notify, appType: parsed.appType }
          )
        ),
    },
    {
      name: "subscription_delete",
      description: `Deletes the specified subscription (DELETE ${SUBSCRIPTION_PATH}).`,
      method: "DELETE",
      path: SUBSCRIPTION_PATH,
      operationId: "Subscription_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.deleteSubscription(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              sid: parsed.sid,
            },
            parsed.ifMatch
          );
          return { deleted: true, sid: parsed.sid };
        }),
    },
    {
      name: "subscription_regenerate_primary_key",
      description: `Regenerates the primary key of a subscription (POST ${SUBSCRIPTION_PATH}/regeneratePrimaryKey).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
      operationId: "Subscription_RegeneratePrimaryKey",
      inputSchema: regenerateSchema,
      handler: (input) =>
        run(regenerateSchema, input, async (parsed) => {
          await client.regeneratePrimaryKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          });
          return { regenerated: "primary", sid: parsed.sid };
        }),
    },
    {
      name: "subscription_regenerate_secondary_key",
      description: `Regenerates the secondary key of a subscription (POST ${SUBSCRIPTION_PATH}/regenerateSecondaryKey).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
      operationId: "Subscription_RegenerateSecondaryKey",
      inputSchema: regenerateSchema,
      handler: (input) =>
        run(regenerateSchema, input, async (parsed) => {
          await client.regenerateSecondaryKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            sid: parsed.sid,
          });
          return { regenerated: "secondary", sid: parsed.sid };
        }),
    },
    {
      name: "subscription_list_secrets",
      description: `Gets the specified Subscription keys (POST ${SUBSCRIPTION_PATH}/listSecrets).`,
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/listSecrets`,
      operationId: "Subscription_ListSecrets",
      inputSchema: secretsSchema,
      handler: (input) =>
        run(secretsSchema, input, async (parsed) =>
          client.listSubscriptionSecrets({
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
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
