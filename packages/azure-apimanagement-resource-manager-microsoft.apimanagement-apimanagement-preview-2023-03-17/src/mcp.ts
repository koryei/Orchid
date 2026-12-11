/**
 * Semantic MCP server for the Azure API Management (User) REST API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type ClientConfig,
  type DeleteUserQuery,
  type PagedQuery,
  type UserCreateParameters,
  type UserListQuery,
  type UserTokenParameters,
  type UserUpdateParameters,
} from "./client.js";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The ID of the target subscription. Defaults to the client-configured subscription.")
  .optional();
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z.string().min(1).describe("The name of the API Management service instance.");
const userId = z.string().min(1).describe("User identifier. Must be unique in the current API Management service.");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, obtained from a prior GET/HEAD request.");
const sid = z.string().min(1).describe("Subscription entity identifier.");
const pagedShape = {
  filter: z.string().optional().describe("OData $filter expression."),
  top: z.number().int().positive().optional().describe("Number of records to return ($top)."),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)."),
};

const identitySchema = z
  .object({
    provider: z.string().min(1).describe("Identity provider name, e.g. 'Aad' or 'Facebook'."),
    id: z.string().min(1).describe("Identifier returned by the identity provider."),
  })
  .strict();

const userStateSchema = z.enum(["active", "blocked", "pending", "deleted"]);

const createParametersSchema = z
  .object({
    firstName: z.string().min(1).describe("First name."),
    lastName: z.string().min(1).describe("Last name."),
    email: z.string().min(3).describe("Email address."),
    password: z.string().optional().describe("Initial password, when confirmation is 'signup'."),
    state: userStateSchema.optional().describe("Account state."),
    note: z.string().optional().describe("Free-form note about the user."),
    confirmation: z.enum(["signup", "invite"]).optional().describe("Determines the confirmation flow."),
    identities: z.array(identitySchema).optional().describe("External identities bound to the user."),
  })
  .strict();

const updateParametersSchema = z
  .object({
    firstName: z.string().optional().describe("First name."),
    lastName: z.string().optional().describe("Last name."),
    email: z.string().optional().describe("Email address."),
    password: z.string().optional().describe("New password."),
    state: userStateSchema.optional().describe("Account state."),
    note: z.string().optional().describe("Free-form note about the user."),
  })
  .strict();

const tokenParametersSchema = z
  .object({
    keyType: z.enum(["primary", "secondary"]).describe("Key type to use for the token."),
    expiry: z.string().optional().describe("Expiration time in ISO 8601 format."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface ScopeInput {
  readonly subscriptionId?: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface UserScopeInput extends ScopeInput {
  readonly userId: string;
}

interface EmptyInput {
  readonly [key: string]: never;
}

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const USERS_PATH = `${SERVICE_PREFIX}/users`;
const USER_PATH = `${USERS_PATH}/{userId}`;

const scopeShape = { subscriptionId, resourceGroupName, serviceName };
const userScopeShape = { ...scopeShape, userId };

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apim_listUsers",
    description: "Lists a collection of registered users in the specified service instance.",
    method: "GET",
    path: USERS_PATH,
    operationId: "User_ListByService",
    inputSchema: z
      .object({
        ...scopeShape,
        filter: z.string().optional().describe("OData $filter expression over name, firstName, lastName, email, state, registrationDate, note."),
        top: z.number().int().positive().optional().describe("Number of records to return ($top)."),
        skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)."),
        expandGroups: z.boolean().optional().describe("Include detailed group information in the response."),
      })
      .strict(),
    handler: (input: ScopeInput & UserListQuery, { client }) =>
      client.listUsers(
        input.resourceGroupName,
        input.serviceName,
        { filter: input.filter, top: input.top, skip: input.skip, expandGroups: input.expandGroups },
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_getUserEntityTag",
    description: "Gets the entity state (ETag) version of the user specified by its identifier.",
    method: "HEAD",
    path: USER_PATH,
    operationId: "User_GetEntityTag",
    inputSchema: z.object(userScopeShape).strict(),
    handler: (input: UserScopeInput, { client }) =>
      client.getUserEntityTag(input.resourceGroupName, input.serviceName, input.userId, {
        subscriptionId: input.subscriptionId,
      }),
  }),
  defineTool({
    name: "apim_getUser",
    description: "Gets the details of the user specified by its identifier.",
    method: "GET",
    path: USER_PATH,
    operationId: "User_Get",
    inputSchema: z.object(userScopeShape).strict(),
    handler: (input: UserScopeInput, { client }) =>
      client.getUser(input.resourceGroupName, input.serviceName, input.userId, {
        subscriptionId: input.subscriptionId,
      }),
  }),
  defineTool({
    name: "apim_createOrUpdateUser",
    description: "Creates or updates a user.",
    method: "PUT",
    path: USER_PATH,
    operationId: "User_CreateOrUpdate",
    inputSchema: z
      .object({
        ...userScopeShape,
        parameters: createParametersSchema.describe("Create or update parameters."),
        notify: z.boolean().optional().describe("Send an email notification to the user."),
        ifMatch: z.string().optional().describe("ETag for a conditional update of an existing user."),
      })
      .strict(),
    handler: (input: UserScopeInput & { parameters: UserCreateParameters; notify?: boolean; ifMatch?: string }, { client }) =>
      client.createOrUpdateUser(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        input.parameters,
        { notify: input.notify, ifMatch: input.ifMatch },
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_updateUser",
    description: "Updates the details of the user specified by its identifier.",
    method: "PATCH",
    path: USER_PATH,
    operationId: "User_Update",
    inputSchema: z
      .object({
        ...userScopeShape,
        parameters: updateParametersSchema.describe("Update parameters."),
        ifMatch,
      })
      .strict(),
    handler: (input: UserScopeInput & { parameters: UserUpdateParameters; ifMatch: string }, { client }) =>
      client.updateUser(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        input.parameters,
        input.ifMatch,
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_deleteUser",
    description: "Deletes a specific user.",
    method: "DELETE",
    path: USER_PATH,
    operationId: "User_Delete",
    inputSchema: z
      .object({
        ...userScopeShape,
        ifMatch,
        deleteSubscriptions: z.boolean().optional().describe("Whether to delete the user's subscriptions."),
        notify: z.boolean().optional().describe("Send an account-closed email notification to the user."),
        appType: z.string().optional().describe("Determines the type of application performing the request."),
      })
      .strict(),
    handler: (input: UserScopeInput & DeleteUserQuery & { ifMatch: string }, { client }) =>
      client.deleteUser(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        input.ifMatch,
        { deleteSubscriptions: input.deleteSubscriptions, notify: input.notify, appType: input.appType },
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_generateSsoUrl",
    description:
      "Retrieves a redirection URL containing an authentication token for signing a given user into the developer portal.",
    method: "POST",
    path: `${USER_PATH}/generateSsoUrl`,
    operationId: "User_GenerateSsoUrl",
    inputSchema: z.object(userScopeShape).strict(),
    handler: (input: UserScopeInput, { client }) =>
      client.generateSsoUrl(input.resourceGroupName, input.serviceName, input.userId, {
        subscriptionId: input.subscriptionId,
      }),
  }),
  defineTool({
    name: "apim_listUserGroups",
    description: "Lists all user groups.",
    method: "GET",
    path: `${USER_PATH}/groups`,
    operationId: "UserGroup_List",
    inputSchema: z.object({ ...userScopeShape, ...pagedShape }).strict(),
    handler: (input: UserScopeInput & PagedQuery, { client }) =>
      client.listUserGroups(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        { filter: input.filter, top: input.top, skip: input.skip },
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_listUserSubscriptions",
    description: "Lists the collection of subscriptions of the specified user.",
    method: "GET",
    path: `${USER_PATH}/subscriptions`,
    operationId: "UserSubscription_List",
    inputSchema: z.object({ ...userScopeShape, ...pagedShape }).strict(),
    handler: (input: UserScopeInput & PagedQuery, { client }) =>
      client.listUserSubscriptions(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        { filter: input.filter, top: input.top, skip: input.skip },
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_getUserSubscription",
    description: "Gets the specified subscription entity associated with a particular user.",
    method: "GET",
    path: `${USER_PATH}/subscriptions/{sid}`,
    operationId: "UserSubscription_Get",
    inputSchema: z.object({ ...userScopeShape, sid }).strict(),
    handler: (input: UserScopeInput & { sid: string }, { client }) =>
      client.getUserSubscription(input.resourceGroupName, input.serviceName, input.userId, input.sid, {
        subscriptionId: input.subscriptionId,
      }),
  }),
  defineTool({
    name: "apim_listUserIdentities",
    description: "Lists all user identities.",
    method: "GET",
    path: `${USER_PATH}/identities`,
    operationId: "UserIdentities_List",
    inputSchema: z.object(userScopeShape).strict(),
    handler: (input: UserScopeInput, { client }) =>
      client.listUserIdentities(input.resourceGroupName, input.serviceName, input.userId, {
        subscriptionId: input.subscriptionId,
      }),
  }),
  defineTool({
    name: "apim_getSharedAccessToken",
    description: "Gets the shared access authorization token for the user.",
    method: "POST",
    path: `${USER_PATH}/token`,
    operationId: "User_GetSharedAccessToken",
    inputSchema: z
      .object({
        ...userScopeShape,
        parameters: tokenParametersSchema.describe("Create authorization token parameters."),
      })
      .strict(),
    handler: (input: UserScopeInput & { parameters: UserTokenParameters }, { client }) =>
      client.getSharedAccessToken(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        input.parameters,
        { subscriptionId: input.subscriptionId }
      ),
  }),
  defineTool({
    name: "apim_sendConfirmationPassword",
    description: "Sends the user a confirmation notification for their password.",
    method: "POST",
    path: `${USER_PATH}/confirmations/password/send`,
    operationId: "UserConfirmationPassword_Send",
    inputSchema: z
      .object({
        ...userScopeShape,
        appType: z.string().optional().describe("Determines the type of application performing the request."),
      })
      .strict(),
    handler: (input: UserScopeInput & { appType?: string }, { client }) =>
      client.sendConfirmationPassword(
        input.resourceGroupName,
        input.serviceName,
        input.userId,
        { appType: input.appType },
        { subscriptionId: input.subscriptionId }
      ),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export const emptyToolInput: EmptyInput = {};
