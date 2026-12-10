import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the user entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimusers-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS_PATH = `${SERVICE_BASE}/users`;
const USER_PATH = `${USERS_PATH}/{userId}`;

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

const userIdSchema = z
  .string()
  .min(1)
  .max(80)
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
  .describe("Client API version override (defaults to 2018-06-01-preview)");

const filterSchema = z.string().optional().describe("OData filter expression");
const topSchema = z.number().int().min(1).optional().describe("Number of records to return");
const skipSchema = z.number().int().min(0).optional().describe("Number of records to skip");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const userFields = { ...serviceFields, userId: userIdSchema };
const listFields = { filter: filterSchema, top: topSchema, skip: skipSchema };

const serviceListSchema = z
  .object({ ...serviceFields, ...listFields, expandGroups: z.boolean().optional().describe("Expand groups") })
  .strict();
const userSchema = z.object(userFields).strict();
const userListSchema = z.object({ ...userFields, ...listFields }).strict();

const identitySchema = z
  .object({
    id: z.string().optional(),
    provider: z.string().optional(),
  })
  .strict();

const userStateSchema = z.enum(["active", "blocked", "pending", "deleted"]);

const userBaseFields = {
  identities: z.array(identitySchema).optional(),
  note: z.string().optional(),
  state: userStateSchema.optional(),
};

const userUpdateBodySchema = z
  .object({
    properties: z
      .object({
        ...userBaseFields,
        email: z.string().min(1).max(254).optional(),
        firstName: z.string().min(1).max(100).optional(),
        lastName: z.string().min(1).max(100).optional(),
        password: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const userCreateBodySchema = z
  .object({
    properties: z
      .object({
        ...userBaseFields,
        confirmation: z.enum(["signup", "invite"]).optional(),
        email: z.string().min(1).max(254),
        firstName: z.string().min(1).max(100),
        lastName: z.string().min(1).max(100),
        password: z.string().optional(),
      })
      .strict(),
  })
  .strict();

const userTokenBodySchema = z
  .object({
    expiry: z.string().min(1).describe("Expiry time of the token (ISO 8601, max 30 days)"),
    keyType: z.enum(["primary", "secondary"]),
  })
  .strict();

const userDeleteSchema = z
  .object({
    ...userFields,
    ifMatch: ifMatchSchema,
    deleteSubscriptions: z.boolean().optional().describe("Whether to delete the user's subscriptions"),
    notify: z.boolean().optional().describe("Send an Account Closed Email notification to the user"),
  })
  .strict();
const userUpdateSchema = z.object({ ...userFields, ifMatch: ifMatchSchema, body: userUpdateBodySchema }).strict();
const userCreateSchema = z
  .object({ ...userFields, ifMatch: ifMatchSchema.optional(), body: userCreateBodySchema })
  .strict();
const userTokenSchema = z.object({ ...userFields, body: userTokenBodySchema }).strict();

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
  userId: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string; userId: string } {
  return { ...serviceArgs(parsed), userId: parsed.userId };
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
      name: "user_list_by_service",
      description:
        "Lists a collection of registered users in the specified service instance: GET .../service/{serviceName}/users, with optional OData filter, top, skip and expandGroups.",
      method: "GET",
      path: USERS_PATH,
      operationId: "User_ListByService",
      inputSchema: serviceListSchema,
      handler: (input) =>
        run(serviceListSchema, input, async (parsed): Promise<UserCollection> =>
          client.userListByService(serviceArgs(parsed), { ...listArgs(parsed), expandGroups: parsed.expandGroups }, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "user_delete",
      description:
        "Deletes specific user from the API Management service instance: DELETE .../users/{userId}. Requires If-Match.",
      method: "DELETE",
      path: USER_PATH,
      operationId: "User_Delete",
      inputSchema: userDeleteSchema,
      handler: (input) =>
        run(userDeleteSchema, input, async (parsed): Promise<string> => {
          await client.userDelete(
            userArgs(parsed),
            parsed.ifMatch,
            { deleteSubscriptions: parsed.deleteSubscriptions, notify: parsed.notify },
            { apiVersion: parsed.apiVersion }
          );
          return "204 No Content: user deleted";
        }),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier: GET .../users/{userId}.",
      method: "GET",
      path: USER_PATH,
      operationId: "User_Get",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserContract> =>
          client.userGet(userArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_get_entity_tag",
      description:
        "Gets the entity state (Etag) version of the user specified by its identifier: HEAD .../users/{userId}.",
      method: "HEAD",
      path: USER_PATH,
      operationId: "User_GetEntityTag",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<string> => {
          await client.userGetEntityTag(userArgs(parsed), { apiVersion: parsed.apiVersion });
          return "200 OK: user entity exists";
        }),
    },
    {
      name: "user_update",
      description: "Updates the details of the user specified by its identifier: PATCH .../users/{userId}.",
      method: "PATCH",
      path: USER_PATH,
      operationId: "User_Update",
      inputSchema: userUpdateSchema,
      handler: (input) =>
        run(userUpdateSchema, input, async (parsed): Promise<string> => {
          await client.userUpdate(userArgs(parsed), parsed.body, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: user updated";
        }),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service instance: PUT .../users/{userId}.",
      method: "PUT",
      path: USER_PATH,
      operationId: "User_CreateOrUpdate",
      inputSchema: userCreateSchema,
      handler: (input) =>
        run(userCreateSchema, input, async (parsed): Promise<UserContract> =>
          client.userCreateOrUpdate(userArgs(parsed), parsed.body, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "user_confirmation_password_send",
      description:
        "Sends a password confirmation to the user: POST .../users/{userId}/confirmations/password/send.",
      method: "POST",
      path: `${USER_PATH}/confirmations/password/send`,
      operationId: "UserConfirmationPassword_Send",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<string> => {
          await client.userConfirmationPasswordSend(userArgs(parsed), { apiVersion: parsed.apiVersion });
          return "204 No Content: confirmation sent";
        }),
    },
    {
      name: "user_generate_sso_url",
      description:
        "Retrieves a redirection URL containing an authentication token for signing a user into the developer portal: POST .../users/{userId}/generateSsoUrl.",
      method: "POST",
      path: `${USER_PATH}/generateSsoUrl`,
      operationId: "User_GenerateSsoUrl",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<GenerateSsoUrlResult> =>
          client.userGenerateSsoUrl(userArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_group_list",
      description: "Lists all user groups: GET .../users/{userId}/groups.",
      method: "GET",
      path: `${USER_PATH}/groups`,
      operationId: "UserGroup_List",
      inputSchema: userListSchema,
      handler: (input) =>
        run(userListSchema, input, async (parsed): Promise<GroupCollection> =>
          client.userGroupList(userArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_identities_list",
      description: "List of all user identities: GET .../users/{userId}/identities.",
      method: "GET",
      path: `${USER_PATH}/identities`,
      operationId: "UserIdentities_List",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserIdentityCollection> =>
          client.userIdentitiesList(userArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user: GET .../users/{userId}/subscriptions.",
      method: "GET",
      path: `${USER_PATH}/subscriptions`,
      operationId: "UserSubscription_List",
      inputSchema: userListSchema,
      handler: (input) =>
        run(userListSchema, input, async (parsed): Promise<SubscriptionCollection> =>
          client.userSubscriptionList(userArgs(parsed), listArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "user_get_shared_access_token",
      description:
        "Gets the Shared Access Authorization Token for the user: POST .../users/{userId}/token.",
      method: "POST",
      path: `${USER_PATH}/token`,
      operationId: "User_GetSharedAccessToken",
      inputSchema: userTokenSchema,
      handler: (input) =>
        run(userTokenSchema, input, async (parsed): Promise<UserTokenResult> =>
          client.userGetSharedAccessToken(userArgs(parsed), parsed.body, { apiVersion: parsed.apiVersion })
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
