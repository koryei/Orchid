import { z } from "zod";
import {
  ApiError,
  UserClient,
  type ClientOptions,
  type GenerateSsoUrlResponse,
  type GroupCollection,
  type SubscriptionCollection,
  type SubscriptionContract,
  type UserCollection,
  type UserContract,
  type UserIdentityCollection,
  type UserTokenResponse,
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

/** Semantic MCP server exposing every operation of the Azure API Management User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-16";
const SERVER_VERSION = "0.0.1";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS_PATH = `${SERVICE_ROOT}/users`;
const USER_PATH = `${USERS_PATH}/{userId}`;

const userIdSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("User identifier, unique within the API Management service instance");

const sidSchema = z.string().min(1).max(80).describe("Subscription entity identifier");

const pagingShape = {
  filter: z.string().min(1).optional().describe("OData $filter expression"),
  top: z.number().int().min(1).optional().describe("Number of records to return ($top)"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip ($skip)"),
};

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity, or * for an unconditional request (If-Match header)");

const userStateSchema = z.enum(["active", "blocked", "pending", "deleted"]);
const identitySchema = z.object({ id: z.string(), provider: z.string() }).strict();

const userBaseShape = {
  identities: z.array(identitySchema).optional().describe("Collection of user identities"),
  note: z.string().optional().describe("Optional note about the user set by the administrator"),
  state: userStateSchema.optional().describe("Account state of the user"),
};

const listUsersSchema = z
  .object({
    ...pagingShape,
    expandGroups: z.boolean().optional().describe("Include detailed group information in the response"),
  })
  .strict();

const userOnlySchema = z.object({ userId: userIdSchema }).strict();

const createOrUpdateUserSchema = z
  .object({
    userId: userIdSchema,
    ifMatch: z.string().min(1).optional().describe("ETag of the entity when updating an existing user"),
    notify: z.boolean().optional().describe("Send an Email notification to the user"),
    properties: z
      .object({
        ...userBaseShape,
        appType: z.enum(["developerPortal"]).optional().describe("Application sending the create request"),
        confirmation: z.enum(["signup", "invite"]).optional().describe("Type of confirmation e-mail to send"),
        email: z.string().min(1).max(254).describe("Email address, unique within the instance"),
        firstName: z.string().min(1).max(100).describe("First name"),
        lastName: z.string().min(1).max(100).describe("Last name"),
        password: z.string().optional().describe("User password, generated when omitted"),
      })
      .strict()
      .describe("Parameters supplied to the Create User operation"),
  })
  .strict();

const updateUserSchema = z
  .object({
    userId: userIdSchema,
    ifMatch: ifMatchSchema,
    properties: z
      .object({
        ...userBaseShape,
        email: z.string().min(1).max(254).optional().describe("Email address, unique within the instance"),
        firstName: z.string().min(1).max(100).optional().describe("First name"),
        lastName: z.string().min(1).max(100).optional().describe("Last name"),
        password: z.string().optional().describe("User password"),
      })
      .strict()
      .optional()
      .describe("Parameters supplied to the Update User operation"),
  })
  .strict();

const deleteUserSchema = z
  .object({
    userId: userIdSchema,
    ifMatch: ifMatchSchema,
    deleteSubscriptions: z.boolean().optional().describe("Whether to delete the user's subscriptions"),
    notify: z.boolean().optional().describe("Send an Account Closed Email notification to the user"),
  })
  .strict();

const listUserGroupsSchema = z.object({ userId: userIdSchema, ...pagingShape }).strict();

const listUserSubscriptionsSchema = z.object({ userId: userIdSchema, ...pagingShape }).strict();

const getUserSubscriptionSchema = z.object({ userId: userIdSchema, sid: sidSchema }).strict();

const sharedAccessTokenSchema = z
  .object({
    userId: userIdSchema,
    expiry: z.string().min(1).describe("Expiry time of the token (maximum 30 days)"),
    keyType: z.enum(["primary", "secondary"]).describe("Key used to generate the token"),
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
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: UserClient): readonly McpTool[] {
  return [
    {
      name: "user_list_by_service",
      description: "Lists a collection of registered users in the specified API Management service instance.",
      method: "GET",
      path: USERS_PATH,
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed): Promise<UserCollection> =>
          client.listUsers({
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            expandGroups: parsed.expandGroups,
          })
        ),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of the user specified by its identifier.",
      method: "HEAD",
      path: USER_PATH,
      operationId: "User_GetEntityTag",
      inputSchema: userOnlySchema,
      handler: (input) =>
        run(userOnlySchema, input, async (parsed): Promise<string> => {
          const result = await client.getUserEntityTag(parsed.userId);
          return result.etag ?? "";
        }),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      method: "GET",
      path: USER_PATH,
      operationId: "User_Get",
      inputSchema: userOnlySchema,
      handler: (input) =>
        run(userOnlySchema, input, async (parsed): Promise<UserContract> => client.getUser(parsed.userId)),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service instance.",
      method: "PUT",
      path: USER_PATH,
      operationId: "User_CreateOrUpdate",
      inputSchema: createOrUpdateUserSchema,
      handler: (input) =>
        run(createOrUpdateUserSchema, input, async (parsed): Promise<UserContract> =>
          client.createOrUpdateUser(parsed.userId, { properties: parsed.properties }, { ifMatch: parsed.ifMatch })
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
        run(updateUserSchema, input, async (parsed): Promise<string> => {
          await client.updateUser(
            parsed.userId,
            parsed.properties === undefined ? {} : { properties: parsed.properties },
            parsed.ifMatch
          );
          return `updated user ${parsed.userId}`;
        }),
    },
    {
      name: "user_delete",
      description: "Deletes a specific user, optionally removing subscriptions and notifying the user.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "User_Delete",
      inputSchema: deleteUserSchema,
      handler: (input) =>
        run(deleteUserSchema, input, async (parsed): Promise<string> => {
          await client.deleteUser(parsed.userId, {
            ifMatch: parsed.ifMatch,
            deleteSubscriptions: parsed.deleteSubscriptions,
            notify: parsed.notify,
          });
          return `deleted user ${parsed.userId}`;
        }),
    },
    {
      name: "user_generate_sso_url",
      description:
        "Retrieves a redirection URL containing an authentication token for signing the user into the developer portal.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      inputSchema: userOnlySchema,
      handler: (input) =>
        run(userOnlySchema, input, async (parsed): Promise<GenerateSsoUrlResponse> =>
          client.generateSsoUrl(parsed.userId)
        ),
    },
    {
      name: "user_group_list",
      description: "Lists all groups the given user belongs to.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroup_List",
      inputSchema: listUserGroupsSchema,
      handler: (input) =>
        run(listUserGroupsSchema, input, async (parsed): Promise<GroupCollection> =>
          client.listUserGroups(parsed.userId, { filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscription_List",
      inputSchema: listUserSubscriptionsSchema,
      handler: (input) =>
        run(listUserSubscriptionsSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.listUserSubscriptions(parsed.userId, { filter: parsed.filter, top: parsed.top, skip: parsed.skip })
        ),
    },
    {
      name: "user_subscription_get",
      description: "Gets the specified subscription entity associated with a particular user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions/{sid}`,
      operationId: "UserSubscription_Get",
      inputSchema: getUserSubscriptionSchema,
      handler: (input) =>
        run(getUserSubscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.getUserSubscription(parsed.userId, parsed.sid)
        ),
    },
    {
      name: "user_identities_list",
      description: "Lists all identities of the given user.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_List",
      inputSchema: userOnlySchema,
      handler: (input) =>
        run(userOnlySchema, input, async (parsed): Promise<UserIdentityCollection> =>
          client.listUserIdentities(parsed.userId)
        ),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for the user.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "User_GetSharedAccessToken",
      inputSchema: sharedAccessTokenSchema,
      handler: (input) =>
        run(sharedAccessTokenSchema, input, async (parsed): Promise<UserTokenResponse> =>
          client.getSharedAccessToken(parsed.userId, {
            properties: { expiry: parsed.expiry, keyType: parsed.keyType },
          })
        ),
    },
    {
      name: "user_confirmation_password_send",
      description: "Sends a password confirmation notification to the user.",
      method: "POST",
      path: `${USER_PATH}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      inputSchema: userOnlySchema,
      handler: (input) =>
        run(userOnlySchema, input, async (parsed): Promise<string> => {
          await client.sendUserConfirmationPassword(parsed.userId);
          return `confirmation sent to ${parsed.userId}`;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: UserClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new UserClient(DEFAULT_CLIENT_OPTIONS));

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new UserClient(DEFAULT_CLIENT_OPTIONS));
