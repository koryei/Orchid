/**
 * Semantic MCP server for the Azure API Management tenant access and tenant
 * configuration REST API (`2019-12-01-preview`).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { ApiManagementClient } from "./client";
import { ApiManagementClient as ApiManagementClientImpl } from "./client";

/** ARM scope shared by every operation of this API. */
export const scopeSchema = z
  .object({
    /** Subscription identifier (GUID or subscription name). */
    subscriptionId: z.string().min(1),
    /** Resource group containing the API Management service. */
    resourceGroupName: z.string().min(1),
    /** API Management service instance name. */
    serviceName: z.string().min(1),
  })
  .strict();

/** Scope addressing one tenant access entity. */
export const tenantAccessSchema = scopeSchema
  .extend({
    /** Tenant access name: `access` for the tenant, `gitAccess` for Git. */
    accessName: z.enum(["access", "gitAccess"]),
  })
  .strict();

/** Scope addressing one tenant configuration entity. */
export const tenantConfigurationSchema = scopeSchema
  .extend({
    /** Configuration entity name, conventionally `configuration`. */
    configurationName: z.string().min(1),
  })
  .strict();

/** Update body for tenant access information. */
export const accessUpdateSchema = z
  .object({
    /** Whether the access key is enabled. */
    enabled: z.boolean().optional(),
  })
  .strict();

/** Body for deploy/validate tenant configuration operations. */
export const deployConfigurationSchema = z
  .object({
    /** Git branch whose configuration is applied to the database. */
    branch: z.string().min(1),
    /** Delete subscriptions to products removed by this update. */
    force: z.boolean().optional(),
  })
  .strict();

/** Body for saving the current configuration snapshot to Git. */
export const saveConfigurationSchema = z
  .object({
    /** Git branch receiving the configuration snapshot commit. */
    branch: z.string().min(1),
    /** Commit even when the repository has newer changes. */
    force: z.boolean().optional(),
  })
  .strict();

/** Arguments of the tenant-access update tool. */
export const updateAccessArgsSchema = z
  .object({
    scope: tenantAccessSchema,
    /** ETag of the entity, required by the `If-Match` header. */
    ifMatch: z.string().min(1),
    body: accessUpdateSchema,
  })
  .strict();

/** Arguments of the tenant configuration write tools. */
export const deployConfigurationArgsSchema = z
  .object({ scope: tenantConfigurationSchema, body: deployConfigurationSchema })
  .strict();

/** Arguments of the tenant configuration save tool. */
export const saveConfigurationArgsSchema = z
  .object({ scope: tenantConfigurationSchema, body: saveConfigurationSchema })
  .strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: ApiManagementClient, args: unknown) => Promise<unknown>;
}

const ACCESS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}";

const CONFIG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}";

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "tenant_access_get_entity_tag",
    description:
      "Gets the entity state (ETag) of the tenant access information of a service instance. Use the returned ETag for conditional updates.",
    method: "HEAD",
    path: ACCESS_PATH,
    operationId: "TenantAccess_GetEntityTag",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.getTenantAccessEntityTag(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_get",
    description: "Get tenant access information details without secrets.",
    method: "GET",
    path: ACCESS_PATH,
    operationId: "TenantAccess_Get",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.getTenantAccess(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_update",
    description:
      "Update tenant access information details (typically to enable or disable the access key). Requires the current ETag.",
    method: "PATCH",
    path: ACCESS_PATH,
    operationId: "TenantAccess_Update",
    inputSchema: updateAccessArgsSchema,
    handler: async (client, args) => {
      const parsed = updateAccessArgsSchema.parse(args);
      return client.updateTenantAccess(
        { ...parsed.scope, ifMatch: parsed.ifMatch },
        parsed.body,
      );
    },
  },
  {
    name: "tenant_access_regenerate_primary_key",
    description: "Regenerate the primary access key of the tenant.",
    method: "POST",
    path: `${ACCESS_PATH}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.regenerateTenantAccessPrimaryKey(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_regenerate_secondary_key",
    description: "Regenerate the secondary access key of the tenant.",
    method: "POST",
    path: `${ACCESS_PATH}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.regenerateTenantAccessSecondaryKey(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_list_secrets",
    description: "Get tenant access information details, including the primary and secondary secrets.",
    method: "POST",
    path: `${ACCESS_PATH}/listSecrets`,
    operationId: "TenantAccess_ListSecrets",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.listTenantAccessSecrets(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_git_get",
    description: "Gets the Git access configuration for the tenant, without secrets.",
    method: "GET",
    path: `${ACCESS_PATH}/git`,
    operationId: "TenantAccessGit_Get",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.getTenantAccessGit(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_git_regenerate_primary_key",
    description: "Regenerate the primary access key used for Git integration.",
    method: "POST",
    path: `${ACCESS_PATH}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.regenerateTenantAccessGitPrimaryKey(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_git_regenerate_secondary_key",
    description: "Regenerate the secondary access key used for Git integration.",
    method: "POST",
    path: `${ACCESS_PATH}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.regenerateTenantAccessGitSecondaryKey(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_access_git_list_secrets",
    description: "Gets the Git access configuration for the tenant, including secrets.",
    method: "POST",
    path: `${ACCESS_PATH}/git/listSecrets`,
    operationId: "TenantAccessGit_ListSecrets",
    inputSchema: tenantAccessSchema,
    handler: async (client, args) => client.listTenantAccessGitSecrets(tenantAccessSchema.parse(args)),
  },
  {
    name: "tenant_configuration_deploy",
    description:
      "Applies changes from the specified Git branch to the configuration database. Long running operation returning an operation result.",
    method: "POST",
    path: `${CONFIG_PATH}/deploy`,
    operationId: "TenantConfiguration_Deploy",
    inputSchema: deployConfigurationArgsSchema,
    handler: async (client, args) => {
      const parsed = deployConfigurationArgsSchema.parse(args);
      return client.deployTenantConfiguration(parsed.scope, parsed.body);
    },
  },
  {
    name: "tenant_configuration_save",
    description:
      "Creates a commit with the current configuration snapshot to the specified Git branch. Long running operation returning an operation result.",
    method: "POST",
    path: `${CONFIG_PATH}/save`,
    operationId: "TenantConfiguration_Save",
    inputSchema: saveConfigurationArgsSchema,
    handler: async (client, args) => {
      const parsed = saveConfigurationArgsSchema.parse(args);
      return client.saveTenantConfiguration(parsed.scope, parsed.body);
    },
  },
  {
    name: "tenant_configuration_validate",
    description:
      "Validates the changes in the specified Git branch. Long running operation returning an operation result.",
    method: "POST",
    path: `${CONFIG_PATH}/validate`,
    operationId: "TenantConfiguration_Validate",
    inputSchema: deployConfigurationArgsSchema,
    handler: async (client, args) => {
      const parsed = deployConfigurationArgsSchema.parse(args);
      return client.validateTenantConfiguration(parsed.scope, parsed.body);
    },
  },
  {
    name: "tenant_configuration_get_sync_state",
    description:
      "Gets the status of the most recent synchronization between the configuration database and the Git repository.",
    method: "GET",
    path: `${CONFIG_PATH}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
    inputSchema: tenantConfigurationSchema,
    handler: async (client, args) =>
      client.getTenantConfigurationSyncState(tenantConfigurationSchema.parse(args)),
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: ApiManagementClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: ApiManagementClient = new ApiManagementClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
