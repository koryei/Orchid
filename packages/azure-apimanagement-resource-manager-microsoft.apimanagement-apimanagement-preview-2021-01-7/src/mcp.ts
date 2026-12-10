import { z } from "zod";
import {
  ApiManagementIdentityProviderClient,
  type ClientOptions,
  type ClientSecretContract,
  type EntityTag,
  type IdentityProviderContract,
  type IdentityProviderList,
} from "./client.js";

const ServiceScopeInput = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier (GUID)."),
  resourceGroupName: z.string().min(1).describe("Azure resource group that hosts the API Management service."),
  serviceName: z.string().min(1).describe("Name of the Azure API Management service instance."),
};

const IdentityProviderNameInput = z
  .string()
  .min(1)
  .describe("Identity provider name, for example aad, facebook, google, microsoft, twitter or a custom OpenID Connect provider.");

const IdentityProviderPropertiesInput = z
  .object({
    clientId: z.string().optional().describe("Client id of the application in the external identity provider."),
    clientSecret: z.string().optional().describe("Client secret of the application in the external identity provider."),
    type: z.string().optional().describe("Identity provider type, for example aad, aadB2C, facebook, google, microsoft, twitter, or the OpenID Connect metadata endpoint."),
    allowedTenants: z.array(z.string()).optional().describe("Allowed AAD tenants when using Azure Active Directory."),
    signinTenant: z.string().optional().describe("AAD sign-in tenant to sign users in."),
    authority: z.string().optional().describe("OpenID Connect discovery endpoint hostname for the provider."),
    signupPolicyName: z.string().optional().describe("AAD B2C sign-up policy name."),
    signinPolicyName: z.string().optional().describe("AAD B2C sign-in policy name."),
    profileEditingPolicyName: z.string().optional().describe("AAD B2C profile editing policy name."),
    passwordResetPolicyName: z.string().optional().describe("AAD B2C password reset policy name."),
  })
  .strict();

export const ListByServiceInput = z.object({ ...ServiceScopeInput }).strict();
export type ListByServiceInput = z.infer<typeof ListByServiceInput>;

export const GetEntityTagInput = z
  .object({ ...ServiceScopeInput, identityProviderName: IdentityProviderNameInput })
  .strict();
export type GetEntityTagInput = z.infer<typeof GetEntityTagInput>;

export const GetInput = GetEntityTagInput;
export type GetInput = z.infer<typeof GetInput>;

export const CreateOrUpdateInput = z
  .object({
    ...ServiceScopeInput,
    identityProviderName: IdentityProviderNameInput,
    ifMatch: z.string().optional().describe("ETag of the entity; omit when creating a new identity provider."),
    properties: IdentityProviderPropertiesInput.describe("Identity provider configuration to create or update."),
  })
  .strict();
export type CreateOrUpdateInput = z.infer<typeof CreateOrUpdateInput>;

export const UpdateInput = z
  .object({
    ...ServiceScopeInput,
    identityProviderName: IdentityProviderNameInput,
    ifMatch: z.string().min(1).describe("ETag of the current entity, required for the update operation."),
    properties: IdentityProviderPropertiesInput.describe("Identity provider configuration fields to patch."),
  })
  .strict();
export type UpdateInput = z.infer<typeof UpdateInput>;

export const DeleteInput = z
  .object({
    ...ServiceScopeInput,
    identityProviderName: IdentityProviderNameInput,
    ifMatch: z.string().min(1).describe("ETag of the current entity, required for the delete operation."),
  })
  .strict();
export type DeleteInput = z.infer<typeof DeleteInput>;

export const ListSecretsInput = GetEntityTagInput;
export type ListSecretsInput = z.infer<typeof ListSecretsInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  handler(input: TInput): Promise<TResult>;
}

const IDENTITY_PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders";
const IDENTITY_PROVIDER_PATH = `${IDENTITY_PROVIDERS_PATH}/{identityProviderName}`;
const LIST_SECRETS_PATH = `${IDENTITY_PROVIDER_PATH}/listSecrets`;

function scopeOf(input: ListByServiceInput): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

export function createTools(options: ClientOptions = {}): readonly McpTool<unknown, unknown>[] {
  const client = new ApiManagementIdentityProviderClient(options);

  const listByService: McpTool<ListByServiceInput, IdentityProviderList> = {
    name: "identityProvider_listByService",
    description: "List every identity provider configured on an Azure API Management service instance.",
    method: "GET",
    path: IDENTITY_PROVIDERS_PATH,
    operationId: "IdentityProvider_ListByService",
    inputSchema: ListByServiceInput,
    handler: async (input: ListByServiceInput): Promise<IdentityProviderList> =>
      client.listByService(scopeOf(ListByServiceInput.parse(input))),
  };

  const getEntityTag: McpTool<GetEntityTagInput, EntityTag> = {
    name: "identityProvider_getEntityTag",
    description: "Read the ETag (entity state version) of a single identity provider configuration.",
    method: "HEAD",
    path: IDENTITY_PROVIDER_PATH,
    operationId: "IdentityProvider_GetEntityTag",
    inputSchema: GetEntityTagInput,
    handler: async (input: GetEntityTagInput): Promise<EntityTag> =>
      client.getEntityTag(GetEntityTagInput.parse(input)),
  };

  const get: McpTool<GetInput, IdentityProviderContract> = {
    name: "identityProvider_get",
    description: "Get the configuration details of one identity provider on an API Management service.",
    method: "GET",
    path: IDENTITY_PROVIDER_PATH,
    operationId: "IdentityProvider_Get",
    inputSchema: GetInput,
    handler: async (input: GetInput): Promise<IdentityProviderContract> =>
      client.get(GetInput.parse(input)),
  };

  const createOrUpdate: McpTool<CreateOrUpdateInput, IdentityProviderContract> = {
    name: "identityProvider_createOrUpdate",
    description: "Create a new identity provider or replace the configuration of an existing one.",
    method: "PUT",
    path: IDENTITY_PROVIDER_PATH,
    operationId: "IdentityProvider_CreateOrUpdate",
    inputSchema: CreateOrUpdateInput,
    handler: async (input: CreateOrUpdateInput): Promise<IdentityProviderContract> => {
      const parsed = CreateOrUpdateInput.parse(input);
      return client.createOrUpdate({
        ...parsed,
        body: { properties: parsed.properties },
      });
    },
  };

  const update: McpTool<UpdateInput, IdentityProviderContract> = {
    name: "identityProvider_update",
    description: "Patch an existing identity provider configuration, guarded by an If-Match ETag.",
    method: "PATCH",
    path: IDENTITY_PROVIDER_PATH,
    operationId: "IdentityProvider_Update",
    inputSchema: UpdateInput,
    handler: async (input: UpdateInput): Promise<IdentityProviderContract> => {
      const parsed = UpdateInput.parse(input);
      return client.update({
        ...parsed,
        body: { properties: parsed.properties },
      });
    },
  };

  const remove: McpTool<DeleteInput, { deleted: boolean }> = {
    name: "identityProvider_delete",
    description: "Delete an identity provider configuration from an API Management service instance.",
    method: "DELETE",
    path: IDENTITY_PROVIDER_PATH,
    operationId: "IdentityProvider_Delete",
    inputSchema: DeleteInput,
    handler: async (input: DeleteInput): Promise<{ deleted: boolean }> => {
      const parsed = DeleteInput.parse(input);
      await client.delete(parsed);
      return { deleted: true };
    },
  };

  const listSecrets: McpTool<ListSecretsInput, ClientSecretContract> = {
    name: "identityProvider_listSecrets",
    description: "Retrieve the client secret registered for an identity provider.",
    method: "POST",
    path: LIST_SECRETS_PATH,
    operationId: "IdentityProvider_ListSecrets",
    inputSchema: ListSecretsInput,
    handler: async (input: ListSecretsInput): Promise<ClientSecretContract> =>
      client.listSecrets(ListSecretsInput.parse(input)),
  };

  return [listByService, getEntityTag, get, createOrUpdate, update, remove, listSecrets];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
