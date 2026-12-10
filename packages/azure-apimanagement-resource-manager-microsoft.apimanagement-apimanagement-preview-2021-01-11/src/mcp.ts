import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppType,
  type ClientOptions,
  type GroupContract,
  type JsonBody,
  type Paged,
  type SubscriptionContract,
  type UserContract,
  type UserIdentityCollection,
  type UserTokenResult,
  type GenerateSsoUrlResult,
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

/** Semantic MCP server exposing every operation of the API Management User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-11";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USER_PATH = `${SERVICE_PATH}/users/{userId}`;

const serviceScopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const userScopeSchema = serviceScopeSchema
  .extend({ userId: z.string().min(1).describe("User identifier or email") })
  .strict();

const subscriptionScopeSchema = userScopeSchema
  .extend({ sid: z.string().min(1).describe("Subscription entity id") })
  .strict();

const pageSchema = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().nonnegative().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
};

const listUsersSchema = z
  .object({ scope: serviceScopeSchema, ...pageSchema, expandGroups: z.boolean().optional() })
  .strict();

const listGroupsSchema = z.object({ scope: userScopeSchema, ...pageSchema }).strict();
const listSubscriptionsSchema = z.object({ scope: userScopeSchema, ...pageSchema }).strict();

const userScopeOnlySchema = z.object({ scope: userScopeSchema }).strict();
const subscriptionScopeOnlySchema = z.object({ scope: subscriptionScopeSchema }).strict();

const userCreateSchema = z
  .object({
    email: z.string().min(1).describe("Email address of the user"),
    firstName: z.string().min(1).describe("First name"),
    lastName: z.string().min(1).describe("Last name"),
    password: z.string().min(1).optional().describe("Initial password"),
    note: z.string().optional().describe("Administrative note"),
    identities: z
      .array(z.object({ provider: z.string().min(1), id: z.string().min(1) }).strict())
      .optional()
      .describe("External identities linked to the user"),
    state: z.enum(["active", "blocked", "pending", "deleted"]).optional(),
  })
  .strict();

const createOrUpdateUserSchema = z
  .object({
    scope: userScopeSchema,
    body: userCreateSchema,
    notify: z.boolean().optional().describe("Send an email notification to the user"),
    ifMatch: z.string().min(1).optional().describe("ETag for conditional update"),
  })
  .strict();

const updateUserSchema = z
  .object({
    scope: userScopeSchema,
    body: userCreateSchema.partial(),
    ifMatch: z.string().min(1).describe("ETag of the entity (required by the API)"),
  })
  .strict();

const deleteUserSchema = z
  .object({
    scope: userScopeSchema,
    ifMatch: z.string().min(1).describe("ETag of the entity (required by the API)"),
    deleteSubscriptions: z.boolean().optional(),
    notify: z.boolean().optional(),
    appType: z.enum(["portal", "developerPortal"]).optional(),
  })
  .strict();

const tokenSchema = z
  .object({
    scope: userScopeSchema,
    body: z
      .object({
        keyType: z.enum(["primary", "secondary"]).describe("Which signing key to use"),
        expiry: z.string().min(1).describe("ISO-8601 expiry timestamp"),
      })
      .strict(),
  })
  .strict();

const sendConfirmationSchema = z
  .object({
    scope: userScopeSchema,
    appType: z.enum(["portal", "developerPortal"]).optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  execute: (input: z.output<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

function asBody(value: object): JsonBody {
  return value as Record<string, unknown>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    defineTool({
      name: "user_list_by_service",
      description: "Lists a collection of registered users in the specified service instance.",
      method: "GET",
      path: `${SERVICE_PATH}/users`,
      operationId: "User_ListByService",
      schema: listUsersSchema,
      execute: (input): Promise<Paged<UserContract>> =>
        client.listUsers(input.scope, {
          filter: input.filter,
          top: input.top,
          skip: input.skip,
          expandGroups: input.expandGroups,
        }),
    }),
    defineTool({
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of the user specified by its identifier.",
      method: "HEAD",
      path: USER_PATH,
      operationId: "User_GetEntityTag",
      schema: userScopeOnlySchema,
      execute: (input): Promise<string | null> => client.getUserEntityTag(input.scope),
    }),
    defineTool({
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      method: "GET",
      path: USER_PATH,
      operationId: "User_Get",
      schema: userScopeOnlySchema,
      execute: (input): Promise<UserContract> => client.getUser(input.scope),
    }),
    defineTool({
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service.",
      method: "PUT",
      path: USER_PATH,
      operationId: "User_CreateOrUpdate",
      schema: createOrUpdateUserSchema,
      execute: (input): Promise<UserContract> =>
        client.createOrUpdateUser(
          input.scope,
          asBody(input.body),
          { notify: input.notify },
          { ifMatch: input.ifMatch }
        ),
    }),
    defineTool({
      name: "user_update",
      description: "Updates the details of the user specified by its identifier.",
      method: "PATCH",
      path: USER_PATH,
      operationId: "User_Update",
      schema: updateUserSchema,
      execute: (input): Promise<UserContract> =>
        client.updateUser(input.scope, asBody(input.body), input.ifMatch),
    }),
    defineTool({
      name: "user_delete",
      description: "Deletes the specified user from the API Management service.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "User_Delete",
      schema: deleteUserSchema,
      execute: (input): Promise<void> =>
        client.deleteUser(input.scope, {
          ifMatch: input.ifMatch,
          deleteSubscriptions: input.deleteSubscriptions,
          notify: input.notify,
          appType: input.appType as AppType | undefined,
        }),
    }),
    defineTool({
      name: "user_generate_sso_url",
      description: "Retrieves a redirection URL containing an authentication token for a user.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      schema: userScopeOnlySchema,
      execute: (input): Promise<GenerateSsoUrlResult> => client.generateSsoUrl(input.scope),
    }),
    defineTool({
      name: "user_group_list",
      description: "Lists all groups of the specified user.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroup_List",
      schema: listGroupsSchema,
      execute: (input): Promise<Paged<GroupContract>> =>
        client.listUserGroups(input.scope, {
          filter: input.filter,
          top: input.top,
          skip: input.skip,
        }),
    }),
    defineTool({
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscription_List",
      schema: listSubscriptionsSchema,
      execute: (input): Promise<Paged<SubscriptionContract>> =>
        client.listUserSubscriptions(input.scope, {
          filter: input.filter,
          top: input.top,
          skip: input.skip,
        }),
    }),
    defineTool({
      name: "user_subscription_get",
      description: "Gets the specified subscription entity associated with a particular user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions/{sid}`,
      operationId: "UserSubscription_Get",
      schema: subscriptionScopeOnlySchema,
      execute: (input): Promise<SubscriptionContract> => client.getUserSubscription(input.scope),
    }),
    defineTool({
      name: "user_identities_list",
      description: "Lists all identities of the specified user.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_List",
      schema: userScopeOnlySchema,
      execute: (input): Promise<UserIdentityCollection> => client.listUserIdentities(input.scope),
    }),
    defineTool({
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for the user.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "User_GetSharedAccessToken",
      schema: tokenSchema,
      execute: (input): Promise<UserTokenResult> =>
        client.getSharedAccessToken(input.scope, asBody(input.body)),
    }),
    defineTool({
      name: "user_confirmation_password_send",
      description: "Sends a password confirmation to the specified user.",
      method: "POST",
      path: `${USER_PATH}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      schema: sendConfirmationSchema,
      execute: (input): Promise<void> =>
        client.sendUserConfirmationPassword(input.scope, input.appType as AppType | undefined),
    }),
  ];
  return tools;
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
