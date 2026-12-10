import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Collection,
  type CreateOrUpdateUserParams,
  type DeleteUserParams,
  type GetSharedAccessTokenParams,
  type GroupContract,
  type ListUserGroupsParams,
  type ListUsersParams,
  type SendConfirmationParams,
  type SubscriptionContract,
  type UpdateUserParams,
  type UserContract,
  type UserIdentityCollection,
  type UserSubscriptionParams,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-11";
const SERVER_VERSION = "2020-06-01-preview";

const USERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER = `${USERS}/{userId}`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const serviceSchema = z.object(serviceFields).strict();

const userSchema = z.object({ ...serviceFields, userId: z.string().min(1).describe("User identifier") }).strict();

const pagedUserSchema = z
  .object({
    ...serviceFields,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("Number of records to return ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
  })
  .strict();

const listUsersSchema = z
  .object({
    ...serviceFields,
    filter: z.string().min(1).optional().describe("OData $filter expression"),
    top: z.number().int().positive().optional().describe("Number of records to return ($top)"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
    expandGroups: z.boolean().optional().describe("Include detailed groups in the response"),
  })
  .strict();

const userCreateSchema = z
  .object({
    email: z.string().min(1).describe("Email address of the user"),
    firstName: z.string().min(1).describe("First name of the user"),
    lastName: z.string().min(1).describe("Last name of the user"),
    password: z.string().min(1).optional().describe("Initial password of the user"),
    state: z.string().min(1).optional().describe("Account state, e.g. active or blocked"),
    note: z.string().optional().describe("Free-form note about the user"),
  })
  .strict();

const createOrUpdateUserSchema = z
  .object({
    ...serviceFields,
    userId: z.string().min(1),
    body: userCreateSchema,
    notify: z.boolean().optional().describe("Send an email notification to the user"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
  })
  .strict();

const updateUserSchema = z
  .object({
    ...serviceFields,
    userId: z.string().min(1),
    ifMatch: z.string().min(1).describe("Required ETag of the current entity (If-Match)"),
    email: z.string().min(1).optional(),
    firstName: z.string().min(1).optional(),
    lastName: z.string().min(1).optional(),
    state: z.string().min(1).optional(),
    note: z.string().optional(),
  })
  .strict();

const deleteUserSchema = z
  .object({
    ...serviceFields,
    userId: z.string().min(1),
    ifMatch: z.string().min(1).describe("Required ETag of the current entity (If-Match)"),
    deleteSubscriptions: z.boolean().optional().describe("Also delete the user's subscriptions"),
    notify: z.boolean().optional().describe("Send an account-closed email to the user"),
    appType: z.string().min(1).optional().describe("App-Type header value"),
  })
  .strict();

const userSubscriptionSchema = z
  .object({ ...serviceFields, userId: z.string().min(1), sid: z.string().min(1).describe("Subscription entity id") })
  .strict();

const sharedAccessTokenSchema = z
  .object({
    ...serviceFields,
    userId: z.string().min(1),
    keyType: z.string().min(1).optional().describe("Key type, e.g. primary or secondary"),
    expiry: z.string().min(1).optional().describe("ISO-8601 expiry timestamp of the token"),
  })
  .strict();

const sendConfirmationSchema = z
  .object({ ...serviceFields, userId: z.string().min(1), appType: z.string().min(1).optional() })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
      name: "user_list_by_service",
      description: "Lists a collection of registered users in the specified API Management service instance.",
      method: "GET",
      path: USERS,
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed): Promise<Collection<UserContract>> =>
          client.listUsers(parsed as ListUsersParams)
        ),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of the user specified by its identifier.",
      method: "HEAD",
      path: USER,
      operationId: "User_GetEntityTag",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.headUser(parsed)),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      method: "GET",
      path: USER,
      operationId: "User_Get",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserContract> => client.getUser(parsed)),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service instance.",
      method: "PUT",
      path: USER,
      operationId: "User_CreateOrUpdate",
      inputSchema: createOrUpdateUserSchema,
      handler: (input) =>
        run(createOrUpdateUserSchema, input, async (parsed): Promise<UserContract> => {
          const params: CreateOrUpdateUserParams = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            body: { properties: parsed.body },
            notify: parsed.notify,
            ifMatch: parsed.ifMatch,
          };
          return client.createOrUpdateUser(params);
        }),
    },
    {
      name: "user_update",
      description: "Updates the details of the user specified by its identifier.",
      method: "PATCH",
      path: USER,
      operationId: "User_Update",
      inputSchema: updateUserSchema,
      handler: (input) =>
        run(updateUserSchema, input, async (parsed): Promise<UserContract> => {
          const params: UpdateUserParams = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            body: {
              properties: {
                email: parsed.email,
                firstName: parsed.firstName,
                lastName: parsed.lastName,
                state: parsed.state,
                note: parsed.note,
              },
            },
          };
          return client.updateUser(params);
        }),
    },
    {
      name: "user_delete",
      description: "Deletes the specific user, optionally removing its subscriptions.",
      method: "DELETE",
      path: USER,
      operationId: "User_Delete",
      inputSchema: deleteUserSchema,
      handler: (input) =>
        run(deleteUserSchema, input, async (parsed): Promise<string> => {
          const params: DeleteUserParams = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            deleteSubscriptions: parsed.deleteSubscriptions,
            notify: parsed.notify,
            appType: parsed.appType,
          };
          await client.deleteUser(params);
          return "deleted";
        }),
    },
    {
      name: "user_generate_sso_url",
      description: "Retrieves a developer portal redirection URL containing an authentication token for the user.",
      method: "POST",
      path: `${USER}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => client.generateSsoUrl(parsed)),
    },
    {
      name: "user_group_list",
      description: "Lists all groups the specified user belongs to.",
      method: "GET",
      path: `${USER}/groups`,
      operationId: "UserGroup_List",
      inputSchema: pagedUserSchema,
      handler: (input) =>
        run(pagedUserSchema, input, async (parsed): Promise<Collection<GroupContract>> =>
          client.listUserGroups(parsed as ListUserGroupsParams)
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      method: "GET",
      path: `${USER}/subscriptions`,
      operationId: "UserSubscription_List",
      inputSchema: pagedUserSchema,
      handler: (input) =>
        run(pagedUserSchema, input, async (parsed): Promise<Collection<SubscriptionContract>> =>
          client.listUserSubscriptions(parsed as ListUserGroupsParams)
        ),
    },
    {
      name: "user_subscription_get",
      description: "Gets the specified subscription entity associated with a particular user.",
      method: "GET",
      path: `${USER}/subscriptions/{sid}`,
      operationId: "UserSubscription_Get",
      inputSchema: userSubscriptionSchema,
      handler: (input) =>
        run(userSubscriptionSchema, input, async (parsed): Promise<SubscriptionContract> =>
          client.getUserSubscription(parsed as UserSubscriptionParams)
        ),
    },
    {
      name: "user_identities_list",
      description: "Lists all identities of the specified user.",
      method: "GET",
      path: `${USER}/identities`,
      operationId: "UserIdentities_List",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserIdentityCollection> =>
          client.listUserIdentities(parsed)
        ),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for the user.",
      method: "POST",
      path: `${USER}/token`,
      operationId: "User_GetSharedAccessToken",
      inputSchema: sharedAccessTokenSchema,
      handler: (input) =>
        run(sharedAccessTokenSchema, input, async (parsed) => {
          const params: GetSharedAccessTokenParams = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            body: { properties: { keyType: parsed.keyType, expiry: parsed.expiry } },
          };
          return client.getSharedAccessToken(params);
        }),
    },
    {
      name: "user_confirmation_password_send",
      description: "Sends a password confirmation notification to the specified user.",
      method: "POST",
      path: `${USER}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      inputSchema: sendConfirmationSchema,
      handler: (input) =>
        run(sendConfirmationSchema, input, async (parsed): Promise<string> => {
          const params: SendConfirmationParams = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            appType: parsed.appType,
          };
          await client.sendUserConfirmationPassword(params);
          return "sent";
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
