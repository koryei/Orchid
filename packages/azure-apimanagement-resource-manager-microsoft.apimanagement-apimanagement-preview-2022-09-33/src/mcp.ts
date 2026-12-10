import { z } from "zod";
import {
  ApiManagementClient,
  type AuthorizationServerCollection,
  type AuthorizationServerContract,
  type AuthorizationServerSecretsContract,
  type ClientOptions,
} from "./client.js";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SERVER_PATH = `${SERVICE_PATH}/authorizationServers`;
const SERVER_ITEM_PATH = `${SERVER_PATH}/{authsid}`;

const SubscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id. Falls back to the client option when omitted.");

const ResourceGroupName = z.string().min(1).describe("Name of the Azure resource group.");

const ServiceName = z.string().min(1).describe("Name of the Azure API Management service instance.");

const AuthSid = z.string().min(1).describe("Identifier of the authorization server (authsid).");

const IfMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity. Required for optimistic concurrency control.");

const TokenBodyParameter = z
  .object({
    name: z.string().optional(),
    value: z.string().optional(),
  })
  .strict();

const AuthorizationServerProperties = z
  .object({
    description: z.string().optional(),
    displayName: z.string().optional(),
    clientRegistrationEndpoint: z.string().optional(),
    authorizationEndpoint: z.string().optional(),
    tokenEndpoint: z.string().optional(),
    supportState: z.boolean().optional(),
    defaultScope: z.string().optional(),
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    grantTypes: z.array(z.string()).optional(),
    authorizationMethods: z.array(z.string()).optional(),
    clientAuthenticationMethod: z.array(z.string()).optional(),
    tokenBodyParameters: z.array(TokenBodyParameter).optional(),
    url: z.string().optional(),
  })
  .strict();

const AuthorizationServerContractSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: AuthorizationServerProperties.optional(),
  })
  .strict();

const Scope = {
  subscriptionId: SubscriptionId,
  resourceGroupName: ResourceGroupName,
  serviceName: ServiceName,
};

const ItemScope = {
  subscriptionId: SubscriptionId,
  resourceGroupName: ResourceGroupName,
  serviceName: ServiceName,
  authsid: AuthSid,
};

export const ListByServiceInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, for example name eq 'server1' or displayName startswith 'auth'."),
    top: z.number().int().positive().optional().describe("Number of records to return."),
    skip: z.number().int().nonnegative().optional().describe("Number of records to skip."),
  })
  .strict();

export const GetEntityTagInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    authsid: AuthSid,
  })
  .strict();

export const GetInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    authsid: AuthSid,
  })
  .strict();

export const CreateOrUpdateInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    authsid: AuthSid,
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency, when updating."),
    body: AuthorizationServerContractSchema.describe("Authorization server create or update payload."),
  })
  .strict();

export const UpdateInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    authsid: AuthSid,
    ifMatch: IfMatch,
    body: AuthorizationServerContractSchema.describe("Authorization server update payload."),
  })
  .strict();

export const DeleteInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    authsid: AuthSid,
    ifMatch: IfMatch,
  })
  .strict();

export const ListSecretsInput = z
  .object({
    subscriptionId: SubscriptionId,
    resourceGroupName: ResourceGroupName,
    serviceName: ServiceName,
    authsid: AuthSid,
  })
  .strict();

export type ListByServiceInput = z.infer<typeof ListByServiceInput>;
export type GetEntityTagInput = z.infer<typeof GetEntityTagInput>;
export type GetInput = z.infer<typeof GetInput>;
export type CreateOrUpdateInput = z.infer<typeof CreateOrUpdateInput>;
export type UpdateInput = z.infer<typeof UpdateInput>;
export type DeleteInput = z.infer<typeof DeleteInput>;
export type ListSecretsInput = z.infer<typeof ListSecretsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function clientFor(options: ClientOptions): ApiManagementClient {
  return new ApiManagementClient(options);
}

export function createListByServiceTool(
  options: ClientOptions = {}
): McpTool<ListByServiceInput, AuthorizationServerCollection> {
  return {
    name: "authorization_server_list_by_service",
    description:
      "List the authorization servers configured on an Azure API Management service instance, with optional OData filtering and paging.",
    method: "GET",
    path: SERVER_PATH,
    operationId: "AuthorizationServer_ListByService",
    inputSchema: ListByServiceInput,
    handler: async (input: ListByServiceInput): Promise<AuthorizationServerCollection> => {
      const parsed = ListByServiceInput.parse(input);
      return clientFor(options).listByService(parsed);
    },
  };
}

export function createGetEntityTagTool(
  options: ClientOptions = {}
): McpTool<GetEntityTagInput, string | undefined> {
  return {
    name: "authorization_server_get_entity_tag",
    description:
      "Read the current ETag of an authorization server so conditional requests can be issued safely.",
    method: "HEAD",
    path: SERVER_ITEM_PATH,
    operationId: "AuthorizationServer_GetEntityTag",
    inputSchema: GetEntityTagInput,
    handler: async (input: GetEntityTagInput): Promise<string | undefined> => {
      const parsed = GetEntityTagInput.parse(input);
      return clientFor(options).getEntityTag(parsed);
    },
  };
}

export function createGetTool(options: ClientOptions = {}): McpTool<GetInput, AuthorizationServerContract> {
  return {
    name: "authorization_server_get",
    description: "Get the details of a single authorization server, without secrets.",
    method: "GET",
    path: SERVER_ITEM_PATH,
    operationId: "AuthorizationServer_Get",
    inputSchema: GetInput,
    handler: async (input: GetInput): Promise<AuthorizationServerContract> => {
      const parsed = GetInput.parse(input);
      return clientFor(options).get(parsed);
    },
  };
}

export function createCreateOrUpdateTool(
  options: ClientOptions = {}
): McpTool<CreateOrUpdateInput, AuthorizationServerContract> {
  return {
    name: "authorization_server_create_or_update",
    description: "Create a new authorization server or replace an existing one on the service.",
    method: "PUT",
    path: SERVER_ITEM_PATH,
    operationId: "AuthorizationServer_CreateOrUpdate",
    inputSchema: CreateOrUpdateInput,
    handler: async (input: CreateOrUpdateInput): Promise<AuthorizationServerContract> => {
      const parsed = CreateOrUpdateInput.parse(input);
      return clientFor(options).createOrUpdate(parsed);
    },
  };
}

export function createUpdateTool(
  options: ClientOptions = {}
): McpTool<UpdateInput, AuthorizationServerContract> {
  return {
    name: "authorization_server_update",
    description: "Patch the settings of an existing authorization server using an If-Match ETag.",
    method: "PATCH",
    path: SERVER_ITEM_PATH,
    operationId: "AuthorizationServer_Update",
    inputSchema: UpdateInput,
    handler: async (input: UpdateInput): Promise<AuthorizationServerContract> => {
      const parsed = UpdateInput.parse(input);
      return clientFor(options).update(parsed);
    },
  };
}

export function createDeleteTool(options: ClientOptions = {}): McpTool<DeleteInput, void> {
  return {
    name: "authorization_server_delete",
    description: "Delete an authorization server from the service using an If-Match ETag.",
    method: "DELETE",
    path: SERVER_ITEM_PATH,
    operationId: "AuthorizationServer_Delete",
    inputSchema: DeleteInput,
    handler: async (input: DeleteInput): Promise<void> => {
      const parsed = DeleteInput.parse(input);
      return clientFor(options).deleteAuthorizationServer(parsed);
    },
  };
}

export function createListSecretsTool(
  options: ClientOptions = {}
): McpTool<ListSecretsInput, AuthorizationServerSecretsContract> {
  return {
    name: "authorization_server_list_secrets",
    description: "Get the client secret of an authorization server.",
    method: "POST",
    path: `${SERVER_ITEM_PATH}/listSecrets`,
    operationId: "AuthorizationServer_ListSecrets",
    inputSchema: ListSecretsInput,
    handler: async (input: ListSecretsInput): Promise<AuthorizationServerSecretsContract> => {
      const parsed = ListSecretsInput.parse(input);
      return clientFor(options).listSecrets(parsed);
    },
  };
}

export const MCP_TOOLS = [
  createListByServiceTool(),
  createGetEntityTagTool(),
  createGetTool(),
  createCreateOrUpdateTool(),
  createUpdateTool(),
  createDeleteTool(),
  createListSecretsTool(),
] as const;

export type AnyMcpTool = (typeof MCP_TOOLS)[number];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
