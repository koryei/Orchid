import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTag,
  type GenerateSsoUrlResult,
  type GroupCollection,
  type SubscriptionCollection,
  type SubscriptionContract,
  type UserCollection,
  type UserContract,
  type UserIdentityCollection,
  type UserTokenResult,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-17";
const SERVER_VERSION = "0.0.1";

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_PATH = `${USERS_PATH}/{userId}`;

const scopeFields = {
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id, defaults to the client value"),
};

const userFields = {
  ...scopeFields,
  userId: z.string().min(1).describe("User identifier, unique within the service instance"),
};

const listFields = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().positive().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
};

const userCreateSchema = z
  .object({
    email: z.string().min(1).describe("Email address of the user"),
    firstName: z.string().min(1).describe("First name"),
    lastName: z.string().min(1).describe("Last name"),
    password: z.string().min(1).optional().describe("Initial password"),
    state: z.string().min(1).optional().describe("Account state, active or blocked"),
    note: z.string().optional().describe("Free-form note"),
  })
  .strict();

const userUpdateSchema = z
  .object({
    email: z.string().min(1).optional().describe("Email address of the user"),
    firstName: z.string().min(1).optional().describe("First name"),
    lastName: z.string().min(1).optional().describe("Last name"),
    password: z.string().min(1).optional().describe("New password"),
    state: z.string().min(1).optional().describe("Account state, active or blocked"),
    note: z.string().optional().describe("Free-form note"),
  })
  .strict();

const listUsersSchema = z.object({ ...scopeFields, ...listFields, expandGroups: z.boolean().optional() }).strict();
const userScopeSchema = z.object(userFields).strict();
const createUserSchema = z
  .object({
    ...userFields,
    notify: z.boolean().optional().describe("Send an email notification to the user"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
    body: userCreateSchema,
  })
  .strict();
const updateUserSchema = z
  .object({ ...userFields, ifMatch: z.string().min(1).describe("Required ETag of the user"), body: userUpdateSchema })
  .strict();
const deleteUserSchema = z
  .object({
    ...userFields,
    ifMatch: z.string().min(1).describe("Required ETag of the user"),
    deleteSubscriptions: z.boolean().optional().describe("Also delete the user subscriptions"),
    notify: z.boolean().optional().describe("Send an account-closed email"),
    appType: z.string().min(1).optional().describe("appType header value"),
  })
  .strict();
const listGroupsSchema = z.object({ ...userFields, ...listFields }).strict();
const listSubscriptionsSchema = z.object({ ...userFields, ...listFields }).strict();
const userSubscriptionSchema = z
  .object({ ...userFields, sid: z.string().min(1).describe("Subscription entity id") })
  .strict();
const tokenSchema = z
  .object({
    ...userFields,
    body: z
      .object({
        keyType: z.string().min(1).describe("Key type, primary or secondary"),
        expiry: z.string().min(1).optional().describe("Expiry timestamp"),
      })
      .strict(),
  })
  .strict();
const sendPasswordSchema = z
  .object({ ...userFields, appType: z.string().min(1).optional().describe("appType header value") })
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
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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
      name: "user_list_by_service",
      description: "Lists a collection of registered users in the specified service instance.",
      method: "GET",
      path: USERS_PATH,
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed): Promise<UserCollection> =>
          client.listUsers({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            expandGroups: parsed.expandGroups,
          })
        ),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (Etag) version of the user specified by its identifier.",
      method: "HEAD",
      path: USER_PATH,
      operationId: "User_GetEntityTag",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (parsed): Promise<EntityTag> =>
          client.getUserEntityTag({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      method: "GET",
      path: USER_PATH,
      operationId: "User_Get",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (parsed): Promise<UserContract> =>
          client.getUser({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user.",
      method: "PUT",
      path: USER_PATH,
      operationId: "User_CreateOrUpdate",
      inputSchema: createUserSchema,
      handler: (input) =>
        run(createUserSchema, input, async (parsed): Promise<UserContract> =>
          client.createOrUpdateUser({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            notify: parsed.notify,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "user_update",
      description: "Updates the details of the user specified by its identifier.",
      method: "PATCH",
      path: USER_PATH,
      operationId: "User_Update",
      inputSchema: updateUserSchema,
      handler: (input) =>
        run(updateUserSchema, input, async (parsed): Promise<UserContract> =>
          client.updateUser({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "user_delete",
      description: "Deletes a specific user.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "User_Delete",
      inputSchema: deleteUserSchema,
      handler: (input) =>
        run(deleteUserSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteUser({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            deleteSubscriptions: parsed.deleteSubscriptions,
            notify: parsed.notify,
            appType: parsed.appType,
          });
          return { deleted: true };
        }),
    },
    {
      name: "user_generate_sso_url",
      description:
        "Retrieves a redirection URL containing an authentication token for signing a user into the developer portal.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (parsed): Promise<GenerateSsoUrlResult> =>
          client.generateSsoUrl({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_group_list",
      description: "Lists all user groups.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroup_List",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(listGroupsSchema, input, async (parsed): Promise<GroupCollection> =>
          client.listUserGroups({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscription_List",
      inputSchema: listSubscriptionsSchema,
      handler: (input) =>
        run(listSubscriptionsSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.listUserSubscriptions({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "user_subscription_get",
      description: "Gets the specified subscription entity associated with a particular user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions/{sid}`,
      operationId: "UserSubscription_Get",
      inputSchema: userSubscriptionSchema,
      handler: (input) =>
        run(userSubscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.getUserSubscription({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            sid: parsed.sid,
          })
        ),
    },
    {
      name: "user_identities_list",
      description: "List of all user identities.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_List",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (parsed): Promise<UserIdentityCollection> =>
          client.listUserIdentities({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for the user.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "User_GetSharedAccessToken",
      inputSchema: tokenSchema,
      handler: (input) =>
        run(tokenSchema, input, async (parsed): Promise<UserTokenResult> =>
          client.getSharedAccessToken({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            body: parsed.body,
          })
        ),
    },
    {
      name: "user_confirmation_password_send",
      description: "Sends a password confirmation for the user.",
      method: "POST",
      path: `${USER_PATH}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      inputSchema: sendPasswordSchema,
      handler: (input) =>
        run(sendPasswordSchema, input, async (parsed): Promise<{ sent: boolean }> => {
          await client.sendPasswordConfirmation({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            subscriptionId: parsed.subscriptionId,
            userId: parsed.userId,
            appType: parsed.appType,
          });
          return { sent: true };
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
