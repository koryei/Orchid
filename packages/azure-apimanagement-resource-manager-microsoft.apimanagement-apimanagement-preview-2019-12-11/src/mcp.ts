import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Collection,
  type GenerateSsoUrlResult,
  type GroupContract,
  type SubscriptionContract,
  type UserContract,
  type UserIdentityContract,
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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-11";
const SERVER_VERSION = "0.0.1";

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";

const USER_PATH = `${USERS_PATH}/{userId}`;

const scopeFields = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client scope)"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name (defaults to the client scope)"),
  serviceName: z.string().min(1).optional().describe("API Management service name (defaults to the client scope)"),
};

const userScopeFields = {
  ...scopeFields,
  userId: z.string().min(1).describe("User identifier, unique within the service instance"),
};

const scopeSchema = z.object(scopeFields).strict();
const userScopeSchema = z.object(userScopeFields).strict();

const listUsersSchema = z
  .object({
    ...scopeFields,
    filter: z.string().optional().describe("OData filter, e.g. \"state eq 'active'\""),
    top: z.number().int().positive().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
    expandGroups: z.boolean().optional().describe("Include the user's groups in the response"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...userScopeFields,
    firstName: z.string().optional().describe("First name of the user"),
    lastName: z.string().optional().describe("Last name of the user"),
    email: z.string().email().optional().describe("Email address of the user"),
    password: z.string().optional().describe("Initial password of the user"),
    state: z.string().optional().describe("Account state, e.g. active or blocked"),
    note: z.string().optional().describe("Free-form note about the user"),
    etag: z.string().optional().describe("Optional If-Match entity tag"),
  })
  .strict();

const updateSchema = z
  .object({
    ...userScopeFields,
    etag: z.string().min(1).describe("If-Match entity tag of the user being updated"),
    firstName: z.string().optional().describe("First name of the user"),
    lastName: z.string().optional().describe("Last name of the user"),
    email: z.string().email().optional().describe("Email address of the user"),
    password: z.string().optional().describe("New password of the user"),
    state: z.string().optional().describe("Account state, e.g. active or blocked"),
    note: z.string().optional().describe("Free-form note about the user"),
  })
  .strict();

const deleteSchema = z
  .object({
    ...userScopeFields,
    deleteSubscriptions: z.boolean().optional().describe("Delete the user's subscriptions as well"),
    notify: z.boolean().optional().describe("Send an account-closed email notification"),
    etag: z.string().min(1).describe("If-Match entity tag of the user being deleted"),
  })
  .strict();

const pagedUserScopeSchema = z
  .object({
    ...userScopeFields,
    filter: z.string().optional().describe("OData filter expression"),
    top: z.number().int().positive().optional().describe("Number of records to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  })
  .strict();

const tokenSchema = z
  .object({
    ...userScopeFields,
    keyType: z.enum(["primary", "secondary"]).describe("Which access key to use for the token"),
    expiry: z.string().min(1).describe("ISO-8601 expiry timestamp of the token"),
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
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
      path: USERS_PATH,
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (p): Promise<Collection<UserContract>> =>
          client.userListByService(p)
        ),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of the user specified by its identifier.",
      method: "HEAD",
      path: USER_PATH,
      operationId: "User_GetEntityTag",
      inputSchema: userScopeSchema,
      handler: (input) => run(userScopeSchema, input, async (p) => ({ etag: await client.userGetEntityTag(p) })),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      method: "GET",
      path: USER_PATH,
      operationId: "User_Get",
      inputSchema: userScopeSchema,
      handler: (input) => run(userScopeSchema, input, async (p): Promise<UserContract> => client.userGet(p)),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service instance.",
      method: "PUT",
      path: USER_PATH,
      operationId: "User_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (p): Promise<UserContract> =>
          client.userCreateOrUpdate(
            p,
            {
              properties: {
                firstName: p.firstName,
                lastName: p.lastName,
                email: p.email,
                state: p.state,
                note: p.note,
              },
            },
            { etag: p.etag }
          )
        ),
    },
    {
      name: "user_update",
      description: "Updates the details of the user specified by its identifier.",
      method: "PATCH",
      path: USER_PATH,
      operationId: "User_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (p) => {
          await client.userUpdate(
            p,
            {
              properties: {
                firstName: p.firstName,
                lastName: p.lastName,
                email: p.email,
                state: p.state,
                note: p.note,
              },
            },
            { etag: p.etag }
          );
          return { updated: true };
        }),
    },
    {
      name: "user_delete",
      description: "Deletes the specified user, optionally deleting its subscriptions and notifying it.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "User_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (p) => {
          await client.userDelete(p, { etag: p.etag });
          return { deleted: true };
        }),
    },
    {
      name: "user_generate_sso_url",
      description: "Retrieves a redirection URL with an authentication token for signing a user into the developer portal.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (p): Promise<GenerateSsoUrlResult> =>
          client.userGenerateSsoUrl(p)
        ),
    },
    {
      name: "user_group_list",
      description: "Lists all groups of the specified user.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroup_List",
      inputSchema: pagedUserScopeSchema,
      handler: (input) =>
        run(pagedUserScopeSchema, input, async (p): Promise<Collection<GroupContract>> =>
          client.userGroupList(p)
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscription_List",
      inputSchema: pagedUserScopeSchema,
      handler: (input) =>
        run(pagedUserScopeSchema, input, async (p): Promise<Collection<SubscriptionContract>> =>
          client.userSubscriptionList(p)
        ),
    },
    {
      name: "user_identities_list",
      description: "Lists all identities of the specified user.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_List",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (p): Promise<Collection<UserIdentityContract>> =>
          client.userIdentitiesList(p)
        ),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for the specified user.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "User_GetSharedAccessToken",
      inputSchema: tokenSchema,
      handler: (input) =>
        run(tokenSchema, input, async (p): Promise<UserTokenResult> =>
          client.userGetSharedAccessToken(p, {
            properties: { keyType: p.keyType, expiry: p.expiry },
          })
        ),
    },
    {
      name: "user_confirmation_password_send",
      description: "Sends the confirmation (password reset) email to the specified user.",
      method: "POST",
      path: `${USER_PATH}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      inputSchema: userScopeSchema,
      handler: (input) =>
        run(userScopeSchema, input, async (p) => {
          await client.userConfirmationPasswordSend(p);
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
