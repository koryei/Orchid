/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management Identity Provider API (`2023-03-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).max(128).describe("Azure resource group name");
const serviceName = z.string().min(1).max(128).describe("API Management service instance name");
const identityProviderName = z
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity provider flavour to operate on");
const ifMatch = z.string().min(1).describe("ETag of the current entity state, use * to force the operation");

const scopeFields = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const scopeSchema = z.object({ ...scopeFields }).strict();

const entityFields = {
  ...scopeFields,
  identityProviderName,
};

const identityProviderType = z
  .enum(["facebook", "google", "microsoft", "twitter", "aad", "aadB2C"])
  .describe("Identity provider flavour");

const createPropertiesSchema = z
  .object({
    clientId: z.string().min(1).describe("Client id of the application registered with the provider"),
    clientSecret: z.string().min(1).describe("Client secret of the application registered with the provider"),
    identityProviderType: identityProviderType.optional(),
    type: identityProviderType.optional(),
    signinTenant: z.string().optional().describe("Tenant to sign in against, AAD only"),
    allowedTenants: z.array(z.string().min(1)).optional().describe("Additional allowed tenants, AAD only"),
    authority: z.string().optional().describe("OpenID authority endpoint, AAD and AAD B2C only"),
    passwordResetPolicyName: z.string().optional().describe("Password reset policy, AAD B2C only"),
    profileEditingPolicyName: z.string().optional().describe("Profile editing policy, AAD B2C only"),
    signupPolicyName: z.string().optional().describe("Sign up policy, AAD B2C only"),
  })
  .strict();

const updatePropertiesSchema = z
  .object({
    clientId: z.string().min(1).optional(),
    clientSecret: z.string().min(1).optional(),
    identityProviderType: identityProviderType.optional(),
    type: identityProviderType.optional(),
    signinTenant: z.string().optional(),
    allowedTenants: z.array(z.string().min(1)).optional(),
    authority: z.string().optional(),
    passwordResetPolicyName: z.string().optional(),
    profileEditingPolicyName: z.string().optional(),
    signupPolicyName: z.string().optional(),
  })
  .strict();

const createContractSchema = z
  .object({
    properties: createPropertiesSchema,
  })
  .strict();

const updateParametersSchema = z
  .object({
    properties: updatePropertiesSchema,
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "identity_provider_list_by_service",
    description: "Lists every identity provider configured on an API Management service instance.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders",
    inputSchema: scopeSchema,
    handler: (input, client) => client.listByService(input),
  }),
  defineTool({
    name: "identity_provider_get_entity_tag",
    description: "Returns the ETag of a single identity provider configuration without its body.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    inputSchema: z.object({ ...entityFields }).strict(),
    handler: (input, client) =>
      client.getEntityTag(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.identityProviderName
      ),
  }),
  defineTool({
    name: "identity_provider_get",
    description: "Gets the configuration details of one identity provider.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    inputSchema: z.object({ ...entityFields }).strict(),
    handler: (input, client) =>
      client.get(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.identityProviderName
      ),
  }),
  defineTool({
    name: "identity_provider_create_or_update",
    description: "Creates or replaces the configuration of one identity provider.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    inputSchema: z.object({ ...entityFields, body: createContractSchema, ifMatch: ifMatch.optional() }).strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.identityProviderName,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "identity_provider_update",
    description: "Updates an existing identity provider configuration with an optimistic-concurrency ETag.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    inputSchema: z.object({ ...entityFields, body: updateParametersSchema, ifMatch }).strict(),
    handler: (input, client) =>
      client.update(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.identityProviderName,
        input.body,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "identity_provider_delete",
    description: "Deletes one identity provider configuration from the service instance.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}",
    inputSchema: z.object({ ...entityFields, ifMatch }).strict(),
    handler: (input, client) =>
      client.delete(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.identityProviderName,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "identity_provider_list_secrets",
    description: "Returns the client secret held for one identity provider configuration.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders/{identityProviderName}/listSecrets",
    inputSchema: z.object({ ...entityFields }).strict(),
    handler: (input, client) =>
      client.listSecrets(
        { subscriptionId: input.subscriptionId, resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.identityProviderName
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
