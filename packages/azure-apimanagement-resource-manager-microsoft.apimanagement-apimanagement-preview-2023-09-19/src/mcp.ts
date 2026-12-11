import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type GroupCollection,
  type SubscriptionCollection,
  type SubscriptionContract,
  type UserCollection,
  type UserContract,
  type UserIdentityCollection,
  type ValueResult,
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

/** Semantic MCP server exposing every operation of the User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-19";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const serviceShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe(
      "Subscription credentials which uniquely identify Microsoft Azure subscription. The subscription ID forms part of the URI for every service call."
    ),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service."),
};

const userShape = {
  ...serviceShape,
  userId: z
    .string()
    .min(1)
    .max(80)
    .describe("User identifier. Must be unique in the current API Management service instance."),
};

const userSubscriptionShape = {
  ...userShape,
  sid: z.string().min(1).describe("Subscription entity Identifier. The entity represents the association between a user and a product in API Management."),
};

const listShape = {
  filter: z
    .string()
    .min(1)
    .optional()
    .describe("OData filter expression supported by the operation."),
  top: z.number().int().min(1).optional().describe("Number of records to return."),
  skip: z.number().int().min(0).optional().describe("Number of records to skip."),
};

const appTypeSchema = z
  .enum(["portal", "developerPortal"])
  .optional()
  .describe("Determines the type of application which sent the request.");

const userStateSchema = z
  .enum(["active", "blocked", "pending", "deleted"])
  .describe("Account state of the user.");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe(
    "ETag of the Entity. ETag should match the current entity state from the header response of the GET request or it should be * for unconditional update."
  );

const listUsersSchema = z
  .object({
    ...serviceShape,
    ...listShape,
    expandGroups: z.boolean().optional().describe("Detailed Group in response."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const userSchema = z.object({ ...userShape, apiVersion: apiVersionSchema }).strict();

const userSubscriptionSchema = z
  .object({ ...userSubscriptionShape, apiVersion: apiVersionSchema })
  .strict();

const deleteUserSchema = z
  .object({
    ...userShape,
    ifMatch: ifMatchSchema,
    deleteSubscriptions: z
      .boolean()
      .optional()
      .describe("Whether to delete user's subscription or not."),
    notify: z
      .boolean()
      .optional()
      .describe("Send an Account Closed Email notification to the User."),
    appType: appTypeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const userPropertiesSchema = z
  .object({
    email: z.string().min(1).max(254).optional().describe("Email address."),
    firstName: z.string().min(1).max(100).optional().describe("First name."),
    lastName: z.string().min(1).max(100).optional().describe("Last name."),
    note: z.string().optional().describe("Optional note about a user set by the administrator."),
    password: z.string().optional().describe("User Password."),
    state: userStateSchema.optional(),
  })
  .strict();

const updateUserSchema = z
  .object({
    ...userShape,
    ifMatch: ifMatchSchema,
    body: z
      .object({ properties: userPropertiesSchema.optional() })
      .strict()
      .describe("Parameters supplied to the Update User operation."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createUserSchema = z
  .object({
    ...userShape,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe(
        "ETag of the Entity. Not required when creating an entity, but required when updating an entity."
      ),
    notify: z.boolean().optional().describe("Send an Email notification to the User."),
    body: z
      .object({
        properties: z
          .object({
            appType: z
              .enum(["portal", "developerPortal"])
              .optional()
              .describe("Determines the type of application which sent the create user request."),
            confirmation: z
              .enum(["signup", "invite"])
              .optional()
              .describe(
                "Determines the type of confirmation e-mail that will be sent to the newly created user."
              ),
            email: z.string().min(1).max(254).describe("Email address. Must be unique."),
            firstName: z.string().min(1).max(100).describe("First name."),
            lastName: z.string().min(1).max(100).describe("Last name."),
            note: z.string().optional().describe("Optional note about a user."),
            password: z.string().optional().describe("User Password."),
            state: userStateSchema.optional(),
          })
          .strict(),
      })
      .strict()
      .describe("Parameters supplied to the Create User operation."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const sendPasswordConfirmationSchema = z
  .object({ ...userShape, appType: appTypeSchema, apiVersion: apiVersionSchema })
  .strict();

const userGroupsSchema = z.object({ ...userShape, ...listShape, apiVersion: apiVersionSchema }).strict();

const userSubscriptionsSchema = z
  .object({ ...userShape, ...listShape, apiVersion: apiVersionSchema })
  .strict();

const tokenSchema = z
  .object({
    ...userShape,
    body: z
      .object({
        properties: z
          .object({
            keyType: z
              .enum(["primary", "secondary"])
              .describe("The Key to be used to generate token for user."),
            expiry: z
              .string()
              .min(1)
              .describe(
                "The Expiry time of the Token. Maximum token expiry time is set to 30 days. The date conforms to the following format: `yyyy-MM-ddTHH:mm:ssZ` as specified by the ISO 8601 standard."
              ),
          })
          .strict(),
      })
      .strict()
      .describe("Create Authorization Token parameters."),
    apiVersion: apiVersionSchema,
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

function listOptions(parsed: {
  filter?: string;
  top?: number;
  skip?: number;
}): { filter?: string; top?: number; skip?: number } {
  const query: { filter?: string; top?: number; skip?: number } = {};
  if (parsed.filter !== undefined) query.filter = parsed.filter;
  if (parsed.top !== undefined) query.top = parsed.top;
  if (parsed.skip !== undefined) query.skip = parsed.skip;
  return query;
}

function serviceOf(parsed: {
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

function userOf(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  userId: string;
}): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  userId: string;
} {
  return { ...serviceOf(parsed), userId: parsed.userId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "user_list_by_service",
      description:
        "Lists a collection of registered users in the specified Azure API Management service instance, with OData filtering and paging.",
      ...endpoint("User_ListByService"),
      operationId: "User_ListByService",
      inputSchema: listUsersSchema,
      handler: (input) =>
        run(listUsersSchema, input, async (parsed): Promise<UserCollection> => {
          return client.listUsers(
            { ...serviceOf(parsed), expandGroups: parsed.expandGroups, ...listOptions(parsed) },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "user_delete",
      description: "Deletes a specific user of the API Management service instance.",
      ...endpoint("User_Delete"),
      operationId: "User_Delete",
      inputSchema: deleteUserSchema,
      handler: (input) =>
        run(deleteUserSchema, input, async (parsed) => {
          await client.deleteUser(
            {
              ...userOf(parsed),
              ifMatch: parsed.ifMatch,
              deleteSubscriptions: parsed.deleteSubscriptions,
              notify: parsed.notify,
              appType: parsed.appType,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: true, userId: parsed.userId };
        }),
    },
    {
      name: "user_get",
      description: "Gets the details of the user specified by its identifier.",
      ...endpoint("User_Get"),
      operationId: "User_Get",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserContract> => {
          return client.getUser(userOf(parsed), { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "user_get_entity_tag",
      description: "Gets the entity state (ETag) version of the user specified by its identifier.",
      ...endpoint("User_GetEntityTag"),
      operationId: "User_GetEntityTag",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed) => {
          const result = await client.getUserEntityTag(userOf(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return { etag: result.etag, status: result.status };
        }),
    },
    {
      name: "user_update",
      description: "Updates the details of the user specified by its identifier.",
      ...endpoint("User_Update"),
      operationId: "User_Update",
      inputSchema: updateUserSchema,
      handler: (input) =>
        run(updateUserSchema, input, async (parsed) => {
          await client.updateUser(
            {
              ...userOf(parsed),
              ifMatch: parsed.ifMatch,
              body: { properties: parsed.body.properties },
            },
            { apiVersion: parsed.apiVersion }
          );
          return { updated: true, userId: parsed.userId };
        }),
    },
    {
      name: "user_create_or_update",
      description: "Creates or updates a user in the API Management service instance.",
      ...endpoint("User_CreateOrUpdate"),
      operationId: "User_CreateOrUpdate",
      inputSchema: createUserSchema,
      handler: (input) =>
        run(createUserSchema, input, async (parsed): Promise<UserContract> => {
          return client.createOrUpdateUser(
            {
              ...userOf(parsed),
              ifMatch: parsed.ifMatch,
              notify: parsed.notify,
              body: { properties: parsed.body.properties },
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "user_confirmation_password_send",
      description: "Sends a password confirmation email to the specified user.",
      ...endpoint("UserConfirmationPassword_Send"),
      operationId: "UserConfirmationPassword_Send",
      inputSchema: sendPasswordConfirmationSchema,
      handler: (input) =>
        run(sendPasswordConfirmationSchema, input, async (parsed) => {
          await client.sendPasswordConfirmation(
            { ...userOf(parsed), appType: parsed.appType },
            { apiVersion: parsed.apiVersion }
          );
          return { sent: true, userId: parsed.userId };
        }),
    },
    {
      name: "user_generate_sso_url",
      description:
        "Retrieves a redirection URL containing an authentication token for signing a given user into the developer portal.",
      ...endpoint("User_GenerateSsoUrl"),
      operationId: "User_GenerateSsoUrl",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<ValueResult> => {
          return client.generateSsoUrl(userOf(parsed), { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "user_group_list",
      description: "Lists all groups the specified user belongs to.",
      ...endpoint("UserGroup_List"),
      operationId: "UserGroup_List",
      inputSchema: userGroupsSchema,
      handler: (input) =>
        run(userGroupsSchema, input, async (parsed): Promise<GroupCollection> => {
          return client.listUserGroups(
            { ...userOf(parsed), ...listOptions(parsed) },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "user_identities_list",
      description: "Lists all identities of the specified user.",
      ...endpoint("UserIdentities_List"),
      operationId: "UserIdentities_List",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (parsed): Promise<UserIdentityCollection> => {
          return client.listUserIdentities(userOf(parsed), { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "user_subscription_list",
      description: "Lists the collection of subscriptions of the specified user.",
      ...endpoint("UserSubscription_List"),
      operationId: "UserSubscription_List",
      inputSchema: userSubscriptionsSchema,
      handler: (input) =>
        run(userSubscriptionsSchema, input, async (parsed): Promise<SubscriptionCollection> => {
          return client.listUserSubscriptions(
            { ...userOf(parsed), ...listOptions(parsed) },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "user_subscription_get",
      description: "Gets the specified Subscription entity associated with a particular user.",
      ...endpoint("UserSubscription_Get"),
      operationId: "UserSubscription_Get",
      inputSchema: userSubscriptionSchema,
      handler: (input) =>
        run(userSubscriptionSchema, input, async (parsed): Promise<SubscriptionContract> => {
          return client.getUserSubscription(
            { ...userOf(parsed), sid: parsed.sid },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "user_get_shared_access_token",
      description: "Gets the Shared Access Authorization Token for the user.",
      ...endpoint("User_GetSharedAccessToken"),
      operationId: "User_GetSharedAccessToken",
      inputSchema: tokenSchema,
      handler: (input) =>
        run(tokenSchema, input, async (parsed): Promise<ValueResult> => {
          return client.getSharedAccessToken(
            { ...userOf(parsed), body: { properties: parsed.body.properties } },
            { apiVersion: parsed.apiVersion }
          );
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
