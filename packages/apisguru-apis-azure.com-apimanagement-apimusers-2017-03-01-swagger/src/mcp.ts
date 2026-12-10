import { z } from "zod";
import {
  ApiManagementUsersClient,
  type ClientOptions,
  type UserCreateParameters,
  type UserTokenParameters,
  type UserUpdateParameters,
} from "./client.js";

const USERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users";
const USER_PATH = `${USERS_PATH}/{uid}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z.string().min(1).max(50).describe("The name of the API Management service instance.");
const uid = z
  .string()
  .min(1)
  .max(256)
  .describe("User identifier, unique within the API Management service instance.");
const ifMatch = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version. A value of "*" unconditionally applies the operation.');
const filter = z.string().optional().describe("OData filter expression supported by the operation.");
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");

const scope = { subscriptionId, resourceGroupName, serviceName };
const userIdScope = { ...scope, uid };

const userState = z.enum(["active", "blocked", "pending", "deleted"]);

const createProperties = z
  .object({
    confirmation: z
      .enum(["signup", "invite"])
      .optional()
      .describe("Type of confirmation e-mail sent to the new user."),
    email: z.string().min(1).max(254).describe("Email address, unique within the service instance."),
    firstName: z.string().min(1).max(100).describe("First name."),
    lastName: z.string().min(1).max(100).describe("Last name."),
    password: z.string().optional().describe("User password. A default password is generated when omitted."),
    note: z.string().optional().describe("Optional note about the user set by the administrator."),
    state: userState.optional().describe("Account state."),
  })
  .strict();

const updateProperties = z
  .object({
    email: z.string().min(1).max(254).optional().describe("Email address, unique within the service instance."),
    firstName: z.string().min(1).max(100).optional().describe("First name."),
    lastName: z.string().min(1).max(100).optional().describe("Last name."),
    password: z.string().optional().describe("User password."),
    note: z.string().optional().describe("Optional note about the user set by the administrator."),
    state: userState.optional().describe("Account state."),
  })
  .strict();

export const UserListByServiceInput = z.object({ ...scope, filter, top, skip }).strict();
export const UserDeleteInput = z
  .object({
    ...userIdScope,
    ifMatch,
    deleteSubscriptions: z.boolean().optional().describe("Whether to delete the user's subscriptions."),
  })
  .strict();
export const UserGetInput = z.object(userIdScope).strict();
export const UserGetEntityTagInput = z.object(userIdScope).strict();
export const UserUpdateInput = z
  .object({ ...userIdScope, ifMatch, body: z.object({ properties: updateProperties.optional() }).strict() })
  .strict();
export const UserCreateOrUpdateInput = z
  .object({ ...userIdScope, body: z.object({ properties: createProperties.optional() }).strict() })
  .strict();
export const UserGenerateSsoUrlInput = z.object(userIdScope).strict();
export const UserGroupListInput = z.object({ ...userIdScope, filter, top, skip }).strict();
export const UserIdentitiesListInput = z.object(userIdScope).strict();
export const UserSubscriptionListInput = z.object({ ...userIdScope, filter, top, skip }).strict();
export const UserGetSharedAccessTokenInput = z
  .object({
    ...userIdScope,
    body: z
      .object({
        expiry: z.string().min(1).describe("Expiry time of the token (ISO 8601, maximum 30 days)."),
        keyType: z.enum(["primary", "secondary"]).describe("Key used to generate the token for the user."),
      })
      .strict(),
  })
  .strict();

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function tool<TInput, TOutput>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>,
  run: (input: TInput) => Promise<TOutput>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<unknown> => run(inputSchema.parse(input)),
  };
}

export function createTools(options: ClientOptions = {}): McpTool[] {
  const client = new ApiManagementUsersClient(options);
  return [
    tool(
      "apim_users_list",
      "Lists a collection of registered users in the specified API Management service instance, with optional OData filtering and paging.",
      "GET",
      USERS_PATH,
      "User_ListByService",
      UserListByServiceInput,
      async (input) => client.listUsers(input)
    ),
    tool(
      "apim_users_delete",
      "Deletes the specified user, optionally removing the user's subscriptions. Requires the current entity Etag.",
      "DELETE",
      USER_PATH,
      "User_Delete",
      UserDeleteInput,
      async (input) => {
        await client.deleteUser(input);
        return { deleted: true };
      }
    ),
    tool(
      "apim_users_get",
      "Gets the details of the user specified by its identifier.",
      "GET",
      USER_PATH,
      "User_Get",
      UserGetInput,
      async (input) => client.getUser(input)
    ),
    tool(
      "apim_users_get_entity_tag",
      "Gets the entity state (Etag) version of the user specified by its identifier.",
      "HEAD",
      USER_PATH,
      "User_GetEntityTag",
      UserGetEntityTagInput,
      async (input) => client.getUserEntityTag(input)
    ),
    tool(
      "apim_users_update",
      "Updates the details of the user specified by its identifier. Requires the current entity Etag.",
      "PATCH",
      USER_PATH,
      "User_Update",
      UserUpdateInput,
      async (input) => {
        await client.updateUser({ ...input, body: input.body as UserUpdateParameters });
        return { updated: true };
      }
    ),
    tool(
      "apim_users_create_or_update",
      "Creates or updates a user in the API Management service instance.",
      "PUT",
      USER_PATH,
      "User_CreateOrUpdate",
      UserCreateOrUpdateInput,
      async (input) => client.createOrUpdateUser({ ...input, body: input.body as UserCreateParameters })
    ),
    tool(
      "apim_users_generate_sso_url",
      "Retrieves a redirection URL containing an authentication token for signing the user into the developer portal.",
      "POST",
      `${USER_PATH}/generateSsoUrl`,
      "User_GenerateSsoUrl",
      UserGenerateSsoUrlInput,
      async (input) => client.generateSsoUrl(input)
    ),
    tool(
      "apim_users_groups_list",
      "Lists all groups the specified user belongs to.",
      "GET",
      `${USER_PATH}/groups`,
      "UserGroup_List",
      UserGroupListInput,
      async (input) => client.listUserGroups(input)
    ),
    tool(
      "apim_users_identities_list",
      "Lists all identities of the specified user.",
      "GET",
      `${USER_PATH}/identities`,
      "UserIdentities_List",
      UserIdentitiesListInput,
      async (input) => client.listUserIdentities(input)
    ),
    tool(
      "apim_users_subscriptions_list",
      "Lists the collection of subscriptions owned by the specified user.",
      "GET",
      `${USER_PATH}/subscriptions`,
      "UserSubscription_List",
      UserSubscriptionListInput,
      async (input) => client.listUserSubscriptions(input)
    ),
    tool(
      "apim_users_get_shared_access_token",
      "Gets the shared access authorization token for the user with the given key type and expiry.",
      "POST",
      `${USER_PATH}/token`,
      "User_GetSharedAccessToken",
      UserGetSharedAccessTokenInput,
      async (input) => client.getSharedAccessToken({ ...input, body: input.body as UserTokenParameters })
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
