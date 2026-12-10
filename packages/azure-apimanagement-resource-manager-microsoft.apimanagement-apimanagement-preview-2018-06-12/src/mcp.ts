import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GenerateSsoUrlResult,
  type GroupCollection,
  type SubscriptionCollection,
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

/** Semantic MCP server exposing every operation of the Azure API Management User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-12";
const SERVER_VERSION = "2018-06-01-preview";

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_PATH = `${USERS_PATH}/{userId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default when omitted");
const resourceGroupNameSchema = z.string().min(1).describe("Azure resource group name");
const serviceNameSchema = z.string().min(1).describe("API Management service instance name");
const userIdSchema = z.string().min(1).describe("User identifier (name or id)");
const filterSchema = z.string().min(1).optional().describe("OData $filter expression");
const topSchema = z.number().int().positive().optional().describe("Maximum number of items to return");
const skipSchema = z.number().int().nonnegative().optional().describe("Number of items to skip");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
};

const userScopeShape = {
  ...scopeShape,
  userId: userIdSchema,
};

const listUsersSchema = z
  .object({
    ...scopeShape,
    filter: filterSchema,
    top: topSchema,
    skip: skipSchema,
    expandGroups: z.boolean().optional().describe("Include group memberships of each user"),
  })
  .strict();

const userSchema = z.object(userScopeShape).strict();

const createOrUpdateUserSchema = z
  .object({
    ...userScopeShape,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    properties: z.record(z.unknown()).describe("User resource properties"),
  })
  .strict();

const updateUserSchema = z
  .object({
    ...userScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (required If-Match)"),
    properties: z.record(z.unknown()).describe("User resource properties to update"),
  })
  .strict();

const deleteUserSchema = z
  .object({
    ...userScopeShape,
    ifMatch: z.string().min(1).describe("ETag of the current entity (required If-Match)"),
    deleteSubscriptions: z.boolean().optional().describe("Delete the user's subscriptions as well"),
    notify: z.boolean().optional().describe("Send an account-closed email notification"),
  })
  .strict();

const listUserChildrenSchema = z
  .object({ ...userScopeShape, filter: filterSchema, top: topSchema, skip: skipSchema })
  .strict();

const tokenSchema = z
  .object({
    ...userScopeShape,
    keyType: z.enum(["primary", "secondary"]).describe("Key type used to sign the token"),
    expiry: z.string().min(1).describe("ISO-8601 expiry timestamp of the token"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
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
      description: "Lists registered users of an API Management service instance.",
      method: "GET",
      path: USERS_PATH,
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed): Promise<UserCollection> =>
          client.listUsers({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
            expandGroups: parsed.expandGroups,
          })
        ),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of a user.",
      method: "HEAD",
      path: USER_PATH,
      operationId: "User_GetEntityTag",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<string | null> =>
          client.getUserEntityTag({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_get",
      description: "Gets the details of a user specified by its identifier.",
      method: "GET",
      path: USER_PATH,
      operationId: "User_Get",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserContract> =>
          client.getUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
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
      inputSchema: createOrUpdateUserSchema,
      handler: (input) =>
        run(createOrUpdateUserSchema, input, async (parsed): Promise<UserContract> =>
          client.createOrUpdateUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            body: { properties: parsed.properties },
          })
        ),
    },
    {
      name: "user_update",
      description: "Updates the details of a user specified by its identifier.",
      method: "PATCH",
      path: USER_PATH,
      operationId: "User_Update",
      inputSchema: updateUserSchema,
      handler: (input) =>
        run(updateUserSchema, input, async (parsed): Promise<string> => {
          await client.updateUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            body: { properties: parsed.properties },
          });
          return "updated";
        }),
    },
    {
      name: "user_delete",
      description: "Deletes a specific user.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "User_Delete",
      inputSchema: deleteUserSchema,
      handler: (input) =>
        run(deleteUserSchema, input, async (parsed): Promise<string> => {
          await client.deleteUser({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            ifMatch: parsed.ifMatch,
            deleteSubscriptions: parsed.deleteSubscriptions,
            notify: parsed.notify,
          });
          return "deleted";
        }),
    },
    {
      name: "user_generate_sso_url",
      description: "Retrieves a redirection URL containing an authentication token for the developer portal.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<GenerateSsoUrlResult> =>
          client.generateSsoUrl({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_group_list",
      description: "Lists all groups of a user.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroup_List",
      inputSchema: listUserChildrenSchema,
      handler: (input) =>
        run(listUserChildrenSchema, input, async (parsed): Promise<GroupCollection> =>
          client.listUserGroups({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of a user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscription_List",
      inputSchema: listUserChildrenSchema,
      handler: (input) =>
        run(listUserChildrenSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.listUserSubscriptions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            filter: parsed.filter,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "user_identities_list",
      description: "Lists all identities of a user.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_List",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserIdentityCollection> =>
          client.listUserIdentities({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
          })
        ),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for a user.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "User_GetSharedAccessToken",
      inputSchema: tokenSchema,
      handler: (input) =>
        run(tokenSchema, input, async (parsed): Promise<UserTokenResult> =>
          client.getSharedAccessToken({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
            body: { properties: { keyType: parsed.keyType, expiry: parsed.expiry } },
          })
        ),
    },
    {
      name: "user_confirmation_password_send",
      description: "Sends the password confirmation notification for a user.",
      method: "POST",
      path: `${USER_PATH}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<string> => {
          await client.sendPasswordConfirmation({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            userId: parsed.userId,
          });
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
