/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management identity provider API (`2019-12-01-preview`).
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

const resourceGroupName = z.string().min(1).max(90).describe("Name of the Azure resource group");
const serviceName = z.string().min(1).max(50).describe("Name of the API Management service instance");
const identityProviderName = z
  .string()
  .min(1)
  .max(20)
  .describe("Identity provider type, for example facebook, google, microsoft, twitter, aad or aadB2C");
const ifMatch = z.string().min(1).describe("ETag of the entity, sent as the If-Match header");

const scopeFields = { resourceGroupName, serviceName };

const identityProviderProperties = z
  .object({
    clientId: z.string().optional().describe("Client id of the application in the identity provider"),
    clientSecret: z.string().optional().describe("Client secret of the application in the identity provider"),
    type: z.string().optional().describe("Identity provider type discriminator"),
    allowedTenants: z.array(z.string()).optional().describe("Allowed JWT audiences"),
    authority: z.string().optional().describe("OpenID Connect discovery endpoint hostname"),
    signinTenant: z.string().optional().describe("Tenant used instead of the common sign-in endpoint"),
    passwordResetPolicyName: z.string().optional().describe("AAD B2C password reset policy name"),
    profileEditingPolicyName: z.string().optional().describe("AAD B2C profile editing policy name"),
    signinPolicyName: z.string().optional().describe("AAD B2C sign-in policy name"),
    signupPolicyName: z.string().optional().describe("AAD B2C sign-up policy name"),
  })
  .strict();

const createOrUpdateBody = z
  .object({ properties: identityProviderProperties.optional() })
  .strict()
  .describe("Identity provider create parameters");

const updateBody = z
  .object({ properties: identityProviderProperties.optional() })
  .strict()
  .describe("Identity provider update parameters");

// ---- tools ---------------------------------------------------------------

const identityProvidersPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders";

const identityProviderPath = `${identityProvidersPath}/{identityProviderName}`;

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "identity_provider_list_by_service",
    description: "Lists the identity providers configured on an API Management service instance.",
    method: "GET",
    path: identityProvidersPath,
    inputSchema: z.object(scopeFields).strict(),
    handler: (input, client) => client.listByService(input),
  }),
  defineTool({
    name: "identity_provider_get_entity_tag",
    description: "Returns the current ETag of an identity provider, without a body.",
    method: "HEAD",
    path: identityProviderPath,
    inputSchema: z.object({ ...scopeFields, identityProviderName }).strict(),
    handler: (input, client) => client.getEntityTag(input, input.identityProviderName),
  }),
  defineTool({
    name: "identity_provider_get",
    description: "Gets the configuration details of one identity provider.",
    method: "GET",
    path: identityProviderPath,
    inputSchema: z.object({ ...scopeFields, identityProviderName }).strict(),
    handler: (input, client) => client.get(input, input.identityProviderName),
  }),
  defineTool({
    name: "identity_provider_create_or_update",
    description: "Creates or replaces the configuration of an identity provider.",
    method: "PUT",
    path: identityProviderPath,
    inputSchema: z.object({ ...scopeFields, identityProviderName, ifMatch: ifMatch.optional(), body: createOrUpdateBody }).strict(),
    handler: (input, client) => client.createOrUpdate(input, input.identityProviderName, input.body, input.ifMatch),
  }),
  defineTool({
    name: "identity_provider_update",
    description: "Updates an existing identity provider configuration using a required ETag.",
    method: "PATCH",
    path: identityProviderPath,
    inputSchema: z.object({ ...scopeFields, identityProviderName, ifMatch, body: updateBody }).strict(),
    handler: async (input, client) => {
      await client.update(input, input.identityProviderName, input.body, input.ifMatch);
      return null;
    },
  }),
  defineTool({
    name: "identity_provider_delete",
    description: "Deletes an identity provider configuration from the service.",
    method: "DELETE",
    path: identityProviderPath,
    inputSchema: z.object({ ...scopeFields, identityProviderName, ifMatch }).strict(),
    handler: async (input, client) => {
      await client.delete(input, input.identityProviderName, input.ifMatch);
      return null;
    },
  }),
  defineTool({
    name: "identity_provider_list_secrets",
    description: "Gets the client secret details of the identity provider.",
    method: "POST",
    path: `${identityProviderPath}/listSecrets`,
    inputSchema: z.object({ ...scopeFields, identityProviderName }).strict(),
    handler: (input, client) => client.listSecrets(input, input.identityProviderName),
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
