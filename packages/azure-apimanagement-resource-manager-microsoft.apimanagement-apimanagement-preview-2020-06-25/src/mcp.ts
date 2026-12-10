/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management tenant entity operations (`2020-06-01-preview`).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementTenantClient}.
 */
import { z } from "zod";
import { ApiManagementTenantClient } from "./client";

/** A single MCP tool exposing one API Management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementTenantClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ApiManagementTenantClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ApiManagementTenantClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z
  .string()
  .regex(/^[0-9a-fA-F-]{36}$/)
  .describe("Azure subscription identifier (GUID)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[A-Za-z0-9._()-]+$/)
  .describe("Azure resource group name");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .describe("API Management service instance name");
const accessName = z
  .enum(["access", "gitAccess"])
  .describe("Access entity: `access` for the management endpoint, `gitAccess` for the git endpoint");
const configurationName = z
  .enum(["configuration"])
  .describe("Tenant configuration entity name");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity, or `*` to match any current state");

const filter = z.string().min(1).optional().describe("OData filter expression (not used by the service)");

const accessProperties = z
  .object({
    enabled: z.boolean().optional().describe("Whether the access key is enabled"),
    primaryKey: z.string().optional().describe("Primary access key"),
    secondaryKey: z.string().optional().describe("Secondary access key"),
  })
  .strict()
  .describe("Access information properties");

const serviceScoped = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const accessScoped = { ...serviceScoped, accessName };

const configurationScoped = { ...serviceScoped, configurationName };

const deployParameters = z
  .object({
    branch: z.string().min(1).describe("Git branch holding the configuration to apply"),
    force: z.boolean().optional().describe("Force the operation even when the branch is unchanged"),
  })
  .strict();

const saveParameters = z
  .object({
    branch: z.string().min(1).describe("Git branch that receives the commit"),
    force: z.boolean().optional().describe("Force the commit even when nothing changed"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_tenant_access",
    description: "Lists the tenant access information for the management and git endpoints.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant",
    inputSchema: z.object({ ...serviceScoped, $filter: filter }).strict(),
    handler: (input, client) =>
      client.listTenantAccess(input.subscriptionId, input.resourceGroupName, input.serviceName, input.$filter),
  }),
  defineTool({
    name: "get_tenant_access_entity_tag",
    description: "Reads the ETag of a tenant access entity with a conditional HEAD request.",
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.getTenantAccessEntityTag(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.accessName
      ),
  }),
  defineTool({
    name: "get_tenant_access",
    description: "Gets tenant access information without secrets.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.getTenantAccess(input.subscriptionId, input.resourceGroupName, input.serviceName, input.accessName),
  }),
  defineTool({
    name: "create_tenant_access",
    description: "Creates or replaces tenant access information.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    inputSchema: z.object({ ...accessScoped, ifMatch, body: z.object({ properties: accessProperties.optional() }).strict() }).strict(),
    handler: (input, client) =>
      client.createTenantAccess(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.accessName,
        input.ifMatch,
        input.body
      ),
  }),
  defineTool({
    name: "update_tenant_access",
    description: "Updates tenant access information such as the enabled flag or keys.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
    inputSchema: z.object({ ...accessScoped, ifMatch, body: z.object({ properties: accessProperties.optional() }).strict() }).strict(),
    handler: (input, client) =>
      client.updateTenantAccess(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.accessName,
        input.ifMatch,
        input.body
      ),
  }),
  defineTool({
    name: "regenerate_primary_key",
    description: "Regenerates the primary access key of the management endpoint.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regeneratePrimaryKey",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.regeneratePrimaryKey(input.subscriptionId, input.resourceGroupName, input.serviceName, input.accessName),
  }),
  defineTool({
    name: "regenerate_secondary_key",
    description: "Regenerates the secondary access key of the management endpoint.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regenerateSecondaryKey",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.regenerateSecondaryKey(input.subscriptionId, input.resourceGroupName, input.serviceName, input.accessName),
  }),
  defineTool({
    name: "list_tenant_access_secrets",
    description: "Returns tenant access information including the secret keys.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/listSecrets",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.listTenantAccessSecrets(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.accessName
      ),
  }),
  defineTool({
    name: "regenerate_git_primary_key",
    description: "Regenerates the primary access key of the git endpoint.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regeneratePrimaryKey",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.regenerateGitPrimaryKey(input.subscriptionId, input.resourceGroupName, input.serviceName, input.accessName),
  }),
  defineTool({
    name: "regenerate_git_secondary_key",
    description: "Regenerates the secondary access key of the git endpoint.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regenerateSecondaryKey",
    inputSchema: z.object({ ...accessScoped }).strict(),
    handler: (input, client) =>
      client.regenerateGitSecondaryKey(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.accessName
      ),
  }),
  defineTool({
    name: "deploy_tenant_configuration",
    description: "Applies the changes of a git branch to the configuration database.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/deploy",
    inputSchema: z.object({ ...configurationScoped, body: deployParameters }).strict(),
    handler: (input, client) =>
      client.deployTenantConfiguration(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.configurationName,
        input.body
      ),
  }),
  defineTool({
    name: "save_tenant_configuration",
    description: "Commits the current configuration snapshot to a git branch.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/save",
    inputSchema: z.object({ ...configurationScoped, body: saveParameters }).strict(),
    handler: (input, client) =>
      client.saveTenantConfiguration(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.configurationName,
        input.body
      ),
  }),
  defineTool({
    name: "validate_tenant_configuration",
    description: "Validates the pending changes of a git branch.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/validate",
    inputSchema: z.object({ ...configurationScoped, body: deployParameters }).strict(),
    handler: (input, client) =>
      client.validateTenantConfiguration(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.configurationName,
        input.body
      ),
  }),
  defineTool({
    name: "get_tenant_configuration_sync_state",
    description: "Gets the status of the most recent configuration database and git synchronization.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/syncState",
    inputSchema: z.object({ ...configurationScoped }).strict(),
    handler: (input, client) =>
      client.getTenantConfigurationSyncState(
        input.subscriptionId,
        input.resourceGroupName,
        input.serviceName,
        input.configurationName
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: ApiManagementTenantClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
