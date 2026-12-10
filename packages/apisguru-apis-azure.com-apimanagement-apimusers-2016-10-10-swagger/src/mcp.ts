import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type GenerateSsoUrlResult,
  type GroupCollection,
  type SubscriptionCollection,
  type UserCollection,
  type UserContract,
  type UserCreateParameters,
  type UserIdentityCollection,
  type UserTokenParameters,
  type UserTokenResult,
  type UserUpdateParameters,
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

/** Semantic MCP server exposing every operation of the user entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimusers-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS_PATH = `${SERVICE_BASE}/users`;
const USER_PATH = `${USERS_PATH}/{uid}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const uidSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[^*#&+:<>?]+$/)
  .describe("User identifier, unique in the current API Management service instance");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const userFields = { ...serviceFields, uid: uidSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const userSchema = z.object(userFields).strict();
const serviceListSchema = z.object({ ...serviceFields, ...listFields }).strict();
const userListSchema = z.object({ ...userFields, ...listFields }).strict();

const userStateSchema = z.enum(["Active", "Blocked"]);

const userCreateParametersSchema = z
  .object({
    email: z.string().min(1).max(254),
    password: z.string().min(1),
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    note: z.string().optional(),
    state: userStateSchema.optional(),
  })
  .strict();

const userUpdateParametersSchema = z
  .object({
    email: z.string().optional(),
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    note: z.string().optional(),
    password: z.string().optional(),
    state: userStateSchema.optional(),
  })
  .strict();

const userTokenParametersSchema = z
  .object({
    keyType: z.enum(["primary", "secondary"]),
    expiry: z.string().datetime(),
  })
  .strict();

const userDeleteSchema = z
  .object({
    ...userFields,
    ifMatch: ifMatchSchema,
    deleteSubscriptions: z.boolean().optional(),
  })
  .strict();

const userUpdateSchema = z
  .object({ ...userFields, ifMatch: ifMatchSchema, body: userUpdateParametersSchema })
  .strict();

const userCreateSchema = z.object({ ...userFields, body: userCreateParametersSchema }).strict();

const userTokenSchema = z.object({ ...userFields, body: userTokenParametersSchema }).strict();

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

function serviceArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function userArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  uid: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; uid: string } {
  return { ...serviceArgs(parsed), uid: parsed.uid };
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): {
  filter?: string;
  top?: number;
  skip?: number;
} {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "users_list_by_service",
      description:
        "Lists a collection of registered users in the specified service instance from GET .../service/{serviceName}/users, with optional OData filter, top and skip.",
      method: "GET",
      path: USERS_PATH,
      operationId: "Users_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<UserCollection> =>
          client.usersListByService(serviceArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "users_delete",
      description:
        "Deletes specific user: DELETE .../users/{uid}. Requires If-Match; optionally deletes the user's subscriptions.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "Users_Delete",
      inputSchema: userDeleteSchema,
      handler: (input) =>
        run(userDeleteSchema, input, async (parsed): Promise<string> => {
          await client.usersDelete(
            userArgs(parsed),
            parsed.ifMatch,
            parsed.deleteSubscriptions,
            { apiVersion: parsed.apiVersion }
          );
          return "204 No Content: user deleted";
        }),
    },
    {
      name: "users_get",
      description: "Gets the details of the user specified by its identifier: GET .../users/{uid}.",
      method: "GET",
      path: USER_PATH,
      operationId: "Users_Get",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserContract> =>
          client.usersGet(userArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "users_update",
      description: "Updates the details of the user specified by its identifier: PATCH .../users/{uid}.",
      method: "PATCH",
      path: USER_PATH,
      operationId: "Users_Update",
      inputSchema: userUpdateSchema,
      handler: (input) =>
        run(userUpdateSchema, input, async (parsed): Promise<string> => {
          await client.usersUpdate(
            userArgs(parsed),
            parsed.body as UserUpdateParameters,
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "204 No Content: user updated";
        }),
    },
    {
      name: "users_create_or_update",
      description: "Creates or updates a user: PUT .../users/{uid}.",
      method: "PUT",
      path: USER_PATH,
      operationId: "Users_CreateOrUpdate",
      inputSchema: userCreateSchema,
      handler: (input) =>
        run(userCreateSchema, input, async (parsed): Promise<string> => {
          await client.usersCreateOrUpdate(
            userArgs(parsed),
            parsed.body as UserCreateParameters,
            { apiVersion: parsed.apiVersion }
          );
          return "User created or updated";
        }),
    },
    {
      name: "users_generate_sso_url",
      description:
        "Retrieves a redirection URL containing an authentication token for signing the user into the developer portal: POST .../users/{uid}/generateSsoUrl.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "Users_GenerateSsoUrl",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<GenerateSsoUrlResult> =>
          client.usersGenerateSsoUrl(userArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_groups_list_by_users",
      description: "Lists all user groups: GET .../users/{uid}/groups.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroups_ListByUsers",
      inputSchema: userListSchema,
      handler: (input) =>
        run(userListSchema, input, async (parsed): Promise<GroupCollection> =>
          client.userGroupsListByUsers(userArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "user_identities_list_by_users",
      description: "Lists all user identities: GET .../users/{uid}/identities.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_ListByUsers",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserIdentityCollection> =>
          client.userIdentitiesListByUsers(userArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_subscriptions_list_by_users",
      description: "Lists the collection of subscriptions of the specified user: GET .../users/{uid}/subscriptions.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscriptions_ListByUsers",
      inputSchema: userListSchema,
      handler: (input) =>
        run(userListSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.userSubscriptionsListByUsers(userArgs(parsed), listArgs(parsed), {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "users_get_shared_access_token",
      description:
        "Gets the Shared Access Authorization Token for the user: POST .../users/{uid}/token. Requires keyType and expiry.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "Users_GetSharedAccessToken",
      inputSchema: userTokenSchema,
      handler: (input) =>
        run(userTokenSchema, input, async (parsed): Promise<UserTokenResult> =>
          client.usersGetSharedAccessToken(
            userArgs(parsed),
            parsed.body as UserTokenParameters,
            { apiVersion: parsed.apiVersion }
          )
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
