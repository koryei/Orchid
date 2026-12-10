import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type UserCreateParameters,
  type UserTokenParameters,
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

/** Semantic MCP server exposing every operation of the Users API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimusers-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const uid = z
  .string()
  .min(1)
  .max(80)
  .regex(/^(?:[\w]+|[\w][\w-]+[\w])$/)
  .describe("User identifier. Must be unique in the current API Management service instance.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request (default 2018-01-01).");
const ifMatch = z
  .string()
  .min(1)
  .describe(
    "ETag of the entity. Should match the current entity state from the GET response header or be * for unconditional update."
  );
const filter = z
  .string()
  .min(1)
  .optional()
  .describe("OData filter expression using ge, le, eq, ne, gt, lt and string functions.");
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

const userState = z
  .enum(["active", "blocked", "pending", "deleted"])
  .describe("Account state. Blocked users cannot sign in or call APIs.");

const identitySchema = z
  .object({
    id: z.string().optional().describe("Identifier value within provider."),
    provider: z.string().optional().describe("Identity provider name."),
  })
  .strict();

const userBase = {
  identities: z.array(identitySchema).optional().describe("Collection of user identities."),
  note: z.string().optional().describe("Optional note about a user set by the administrator."),
  state: userState.optional(),
};

const createPropertiesSchema = z
  .object({
    ...userBase,
    confirmation: z
      .enum(["signup", "invite"])
      .optional()
      .describe("Type of confirmation e-mail sent to the newly created user."),
    email: z
      .string()
      .min(1)
      .max(254)
      .describe("Email address. Must be unique within the service instance."),
    firstName: z.string().min(1).max(100).describe("First name."),
    lastName: z.string().min(1).max(100).describe("Last name."),
    password: z
      .string()
      .optional()
      .describe("User password. A default password is generated when omitted."),
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    ...userBase,
    email: z.string().min(1).max(254).optional().describe("Email address."),
    firstName: z.string().min(1).max(100).optional().describe("First name."),
    lastName: z.string().min(1).max(100).optional().describe("Last name."),
    password: z.string().optional().describe("User password."),
  })
  .strict();

const createBodySchema = z
  .object({ properties: createPropertiesSchema.optional() })
  .strict()
  .describe("Create or update parameters.");

const updateBodySchema = z
  .object({ properties: updatePropertiesSchema.optional() })
  .strict()
  .describe("Update parameters.");

const tokenBodySchema = z
  .object({
    expiry: z
      .string()
      .min(1)
      .describe("Expiry time of the token (ISO 8601, maximum 30 days)."),
    keyType: z.enum(["primary", "secondary"]).describe("The key used to generate the token."),
  })
  .strict()
  .describe("Create Authorization Token parameters.");

const serviceShape = { subscriptionId, resourceGroupName, serviceName };
const userShape = { ...serviceShape, uid };

const identityParamsSchema = z.object({ ...serviceShape, apiVersion }).strict();

const listUsersSchema = z
  .object({ ...serviceShape, filter, top, skip, apiVersion })
  .strict();

const userSchema = z.object({ ...userShape, apiVersion }).strict();

const deleteUserSchema = z
  .object({
    ...userShape,
    ifMatch,
    deleteSubscriptions: z
      .boolean()
      .optional()
      .describe("Whether to delete the user's subscriptions or not."),
    notify: z
      .boolean()
      .optional()
      .describe("Send an Account Closed Email notification to the user."),
    apiVersion,
  })
  .strict();

const updateUserSchema = z
  .object({ ...userShape, ifMatch, body: updateBodySchema, apiVersion })
  .strict();

const createOrUpdateUserSchema = z
  .object({ ...userShape, ifMatch: ifMatch.optional(), body: createBodySchema, apiVersion })
  .strict();

const listUserGroupsSchema = z
  .object({ ...userShape, filter, top, skip, apiVersion })
  .strict();

const listUserSubscriptionsSchema = z
  .object({ ...userShape, filter, top, skip, apiVersion })
  .strict();

const sharedAccessTokenSchema = z
  .object({ ...userShape, body: tokenBodySchema, apiVersion })
  .strict();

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
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "user_get_identity",
      description:
        "Returns the identity information of the calling user in the API Management service instance.",
      ...endpoint("User_GetIdentity"),
      operationId: "User_GetIdentity",
      inputSchema: identityParamsSchema,
      handler: (input) =>
        run(identityParamsSchema, input, async (p) =>
          client.getIdentity(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_list_by_service",
      description:
        "Lists a collection of registered users in the specified service instance, with OData filtering and paging.",
      ...endpoint("User_ListByService"),
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (p) =>
          client.listByService(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      ...endpoint("User_Get"),
      operationId: "User_Get",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (p) =>
          client.get(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of the user specified by its identifier.",
      ...endpoint("User_GetEntityTag"),
      operationId: "User_GetEntityTag",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (p) =>
          client.getEntityTag(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_delete",
      description:
        "Deletes the specified user, optionally deleting its subscriptions and notifying the user by e-mail.",
      ...endpoint("User_Delete"),
      operationId: "User_Delete",
      inputSchema: deleteUserSchema,
      handler: (input) =>
        run(deleteUserSchema, input, async (p) =>
          client.delete(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
              ifMatch: p.ifMatch,
              deleteSubscriptions: p.deleteSubscriptions,
              notify: p.notify,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_update",
      description: "Updates the details of the user specified by its identifier.",
      ...endpoint("User_Update"),
      operationId: "User_Update",
      inputSchema: updateUserSchema,
      handler: (input) =>
        run(updateUserSchema, input, async (p) =>
          client.update(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
              ifMatch: p.ifMatch,
              body: p.body as UserUpdateParameters,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service instance.",
      ...endpoint("User_CreateOrUpdate"),
      operationId: "User_CreateOrUpdate",
      inputSchema: createOrUpdateUserSchema,
      handler: (input) =>
        run(createOrUpdateUserSchema, input, async (p) =>
          client.createOrUpdate(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
              ifMatch: p.ifMatch,
              body: p.body as UserCreateParameters,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_generate_sso_url",
      description:
        "Retrieves a redirection URL containing an authentication token for signing the user into the developer portal.",
      ...endpoint("User_GenerateSsoUrl"),
      operationId: "User_GenerateSsoUrl",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (p) =>
          client.generateSsoUrl(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_group_list",
      description: "Lists all developer groups the user belongs to.",
      ...endpoint("UserGroup_List"),
      operationId: "UserGroup_List",
      inputSchema: listUserGroupsSchema,
      handler: (input) =>
        run(listUserGroupsSchema, input, async (p) =>
          client.listGroups(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_identities_list",
      description: "Lists all identities of the specified user.",
      ...endpoint("UserIdentities_List"),
      operationId: "UserIdentities_List",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (p) =>
          client.listIdentities(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      ...endpoint("UserSubscription_List"),
      operationId: "UserSubscription_List",
      inputSchema: listUserSubscriptionsSchema,
      handler: (input) =>
        run(listUserSubscriptionsSchema, input, async (p) =>
          client.listSubscriptions(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
              filter: p.filter,
              top: p.top,
              skip: p.skip,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the shared access authorization token for the user.",
      ...endpoint("User_GetSharedAccessToken"),
      operationId: "User_GetSharedAccessToken",
      inputSchema: sharedAccessTokenSchema,
      handler: (input) =>
        run(sharedAccessTokenSchema, input, async (p) =>
          client.getSharedAccessToken(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              serviceName: p.serviceName,
              uid: p.uid,
              body: p.body as UserTokenParameters,
            },
            { apiVersion: p.apiVersion }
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

export type { UserContract, UserTokenParameters } from "./client";
