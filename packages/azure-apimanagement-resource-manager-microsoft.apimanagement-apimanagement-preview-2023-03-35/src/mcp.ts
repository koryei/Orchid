/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management tenant access API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link TenantAccessClient}.
 */
import { z } from "zod";
import { TenantAccessClient } from "./client";

/** A single MCP tool exposing one management-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: TenantAccessClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: TenantAccessClient) => Promise<unknown>;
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
    handler: (args: unknown, client: TenantAccessClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const TENANT_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z.string().min(1).max(128).describe("Azure subscription identifier");
const resourceGroupName = z.string().min(1).max(128).describe("Azure resource group name");
const serviceName = z.string().min(1).max(128).describe("API Management service name");
const accessName = z.enum(["access", "gitAccess"]).describe("Tenant access entry: management access or git access");
const configurationName = z.enum(["configuration"]).describe("Tenant configuration name");
const ifMatch = z.string().min(1).describe("ETag of the entity, required for create and update");

const resourcePath = z.object({ subscriptionId, resourceGroupName, serviceName }).strict();

const accessPath = z
  .object({ subscriptionId, resourceGroupName, serviceName, accessName })
  .strict();

const configurationPath = z
  .object({ subscriptionId, resourceGroupName, serviceName, configurationName })
  .strict();

const accessCreateBody = z
  .object({
    properties: z
      .object({
        primaryKey: z.string().optional(),
        secondaryKey: z.string().optional(),
        enabled: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const accessUpdateBody = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const deployBody = z.object({ branch: z.string().min(1), force: z.boolean().optional() }).strict();

const saveBody = z.object({ branch: z.string().min(1), force: z.boolean().optional() }).strict();

function pathOf(input: { subscriptionId: string; resourceGroupName: string; serviceName: string }): {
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

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_tenant_access",
    description: "Lists tenant access entries (Git and Management) of an API Management service.",
    method: "GET",
    path: TENANT_PREFIX,
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, filter: z.string().optional() })
      .strict(),
    handler: (input, client) =>
      client.listTenantAccess(pathOf(input), input.filter),
  }),
  defineTool({
    name: "get_tenant_access_entity_tag",
    description: "Retrieves the ETag of a tenant access entry.",
    method: "HEAD",
    path: `${TENANT_PREFIX}/{accessName}`,
    inputSchema: accessPath,
    handler: async (input, client) => {
      const headers = await client.getTenantAccessEntityTag(pathOf(input), input.accessName);
      return { etag: headers.get("ETag") };
    },
  }),
  defineTool({
    name: "get_tenant_access",
    description: "Gets tenant access information details without secrets.",
    method: "GET",
    path: `${TENANT_PREFIX}/{accessName}`,
    inputSchema: accessPath,
    handler: (input, client) => client.getTenantAccess(pathOf(input), input.accessName),
  }),
  defineTool({
    name: "create_tenant_access",
    description: "Creates or replaces tenant access information, including the primary and secondary keys.",
    method: "PUT",
    path: `${TENANT_PREFIX}/{accessName}`,
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, accessName, ifMatch, body: accessCreateBody })
      .strict(),
    handler: (input, client) =>
      client.createTenantAccess(pathOf(input), input.accessName, input.body, input.ifMatch),
  }),
  defineTool({
    name: "update_tenant_access",
    description: "Updates the enabled flag of a tenant access entry.",
    method: "PATCH",
    path: `${TENANT_PREFIX}/{accessName}`,
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, accessName, ifMatch, body: accessUpdateBody })
      .strict(),
    handler: (input, client) =>
      client.updateTenantAccess(pathOf(input), input.accessName, input.body, input.ifMatch),
  }),
  defineTool({
    name: "regenerate_tenant_access_primary_key",
    description: "Regenerates the primary access key of a tenant access entry.",
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/regeneratePrimaryKey`,
    inputSchema: accessPath,
    handler: async (input, client) => {
      await client.regeneratePrimaryKey(pathOf(input), input.accessName);
      return { regenerated: "primary" };
    },
  }),
  defineTool({
    name: "regenerate_tenant_access_secondary_key",
    description: "Regenerates the secondary access key of a tenant access entry.",
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/regenerateSecondaryKey`,
    inputSchema: accessPath,
    handler: async (input, client) => {
      await client.regenerateSecondaryKey(pathOf(input), input.accessName);
      return { regenerated: "secondary" };
    },
  }),
  defineTool({
    name: "list_tenant_access_secrets",
    description: "Returns tenant access information including the secret keys.",
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/listSecrets`,
    inputSchema: accessPath,
    handler: (input, client) => client.listTenantAccessSecrets(pathOf(input), input.accessName),
  }),
  defineTool({
    name: "regenerate_git_primary_key",
    description: "Regenerates the primary Git access key.",
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/git/regeneratePrimaryKey`,
    inputSchema: accessPath,
    handler: async (input, client) => {
      await client.regenerateGitPrimaryKey(pathOf(input), input.accessName);
      return { regenerated: "git-primary" };
    },
  }),
  defineTool({
    name: "regenerate_git_secondary_key",
    description: "Regenerates the secondary Git access key.",
    method: "POST",
    path: `${TENANT_PREFIX}/{accessName}/git/regenerateSecondaryKey`,
    inputSchema: accessPath,
    handler: async (input, client) => {
      await client.regenerateGitSecondaryKey(pathOf(input), input.accessName);
      return { regenerated: "git-secondary" };
    },
  }),
  defineTool({
    name: "deploy_tenant_configuration",
    description: "Applies changes from a Git branch to the configuration database.",
    method: "POST",
    path: `${TENANT_PREFIX}/{configurationName}/deploy`,
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, configurationName, body: deployBody })
      .strict(),
    handler: (input, client) =>
      client.deployTenantConfiguration(pathOf(input), input.configurationName, input.body),
  }),
  defineTool({
    name: "save_tenant_configuration",
    description: "Creates a commit with the current configuration snapshot to a Git branch.",
    method: "POST",
    path: `${TENANT_PREFIX}/{configurationName}/save`,
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, configurationName, body: saveBody })
      .strict(),
    handler: (input, client) => client.saveTenantConfiguration(pathOf(input), input.configurationName, input.body),
  }),
  defineTool({
    name: "validate_tenant_configuration",
    description: "Validates the changes in the specified Git branch.",
    method: "POST",
    path: `${TENANT_PREFIX}/{configurationName}/validate`,
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, serviceName, configurationName, body: deployBody })
      .strict(),
    handler: (input, client) =>
      client.validateTenantConfiguration(pathOf(input), input.configurationName, input.body),
  }),
  defineTool({
    name: "get_tenant_configuration_sync_state",
    description: "Gets the status of the most recent synchronization between the database and Git.",
    method: "GET",
    path: `${TENANT_PREFIX}/{configurationName}/syncState`,
    inputSchema: configurationPath,
    handler: (input, client) => client.getTenantConfigurationSyncState(pathOf(input), input.configurationName),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: TenantAccessClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
