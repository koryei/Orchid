/**
 * Semantic MCP server for the Azure API Management tenant entity REST API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to
 * {@link ApiManagementTenantClient}.
 */
import { z } from "zod";
import {
  ApiManagementTenantClient,
  type AccessInformationContract,
  type AccessInformationCreateParameters,
  type AccessInformationSecretsContract,
  type AccessInformationUpdateParameters,
  type ClientConfig,
  type DeployConfigurationParameters,
  type OperationResultContract,
  type SaveConfigurationParameter,
  type TenantConfigurationSyncStateContract,
} from "./client.js";

const TENANT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The ID of the target subscription, a GUID.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the API Management service.");
const serviceName = z
  .string()
  .min(1)
  .describe("The name of the API Management service instance.");
const accessName = z
  .string()
  .min(1)
  .describe("The identifier of the tenant access entity, typically 'access' or 'gitAccess'.");
const configurationName = z
  .string()
  .min(1)
  .describe("The identifier of the tenant configuration, typically 'configuration'.");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity. Required for optimistic concurrency control.");

const scopeShape = {
  subscriptionId,
  resourceGroupName,
  serviceName,
};

const accessInformationCreateSchema = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional().describe("If access is enabled on the tenant."),
        primaryKey: z.string().optional().describe("Primary access key."),
        principalId: z.string().optional().describe("Principal (user) identifier."),
        secondaryKey: z.string().optional().describe("Secondary access key."),
        tenantId: z.string().optional().describe("Tenant identifier."),
      })
      .strict()
      .optional(),
  })
  .strict();

const accessInformationUpdateSchema = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional().describe("If access is enabled on the tenant."),
      })
      .strict()
      .optional(),
  })
  .strict();

const deployConfigurationSchema = z
  .object({
    properties: z
      .object({
        branch: z.string().optional().describe("The Git branch to deploy from."),
        force: z.boolean().optional().describe("Force update even if destructive changes are detected."),
      })
      .strict()
      .optional(),
  })
  .strict();

const saveConfigurationSchema = z
  .object({
    properties: z
      .object({
        branch: z.string().min(1).describe("The Git branch to commit the configuration snapshot to."),
        force: z.boolean().optional().describe("Force commit even if there is nothing to commit."),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiManagementTenantClient;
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
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

interface AccessInput extends ScopeInput {
  readonly accessName: string;
}

interface ConfigurationInput extends ScopeInput {
  readonly configurationName: string;
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "tenantAccess_listByService",
    description: "Returns list of tenant access infos for the Git and Management endpoints.",
    method: "GET",
    path: TENANT_PATH,
    operationId: "TenantAccess_ListByService",
    inputSchema: z
      .object({
        ...scopeShape,
        filter: z.string().optional().describe("OData filter expression. Not used by the service."),
      })
      .strict(),
    handler: (input: ScopeInput & { filter?: string }, { client }) =>
      client.listTenantAccess({ ...input, filter: input.filter }) as Promise<AccessInformationContract[]>,
  }),
  defineTool({
    name: "tenantAccess_getEntityTag",
    description: "Returns the metadata (ETag) of the tenant access entity.",
    method: "HEAD",
    path: `${TENANT_PATH}/{accessName}`,
    operationId: "TenantAccess_GetEntityTag",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) => client.getTenantAccessEntityTag(input.accessName, input),
  }),
  defineTool({
    name: "tenantAccess_get",
    description: "Get tenant access information details without secrets.",
    method: "GET",
    path: `${TENANT_PATH}/{accessName}`,
    operationId: "TenantAccess_Get",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) => client.getTenantAccess(input.accessName, input),
  }),
  defineTool({
    name: "tenantAccess_create",
    description: "Update tenant access information details.",
    method: "PUT",
    path: `${TENANT_PATH}/{accessName}`,
    operationId: "TenantAccess_Create",
    inputSchema: z
      .object({ ...scopeShape, accessName, ifMatch, parameters: accessInformationCreateSchema })
      .strict(),
    handler: (
      input: AccessInput & { ifMatch: string; parameters: AccessInformationCreateParameters },
      { client }
    ) => client.createTenantAccess(input.accessName, input.parameters, input.ifMatch, input),
  }),
  defineTool({
    name: "tenantAccess_update",
    description: "Update tenant access information details.",
    method: "PATCH",
    path: `${TENANT_PATH}/{accessName}`,
    operationId: "TenantAccess_Update",
    inputSchema: z
      .object({ ...scopeShape, accessName, ifMatch, parameters: accessInformationUpdateSchema })
      .strict(),
    handler: (
      input: AccessInput & { ifMatch: string; parameters: AccessInformationUpdateParameters },
      { client }
    ) => client.updateTenantAccess(input.accessName, input.parameters, input.ifMatch, input),
  }),
  defineTool({
    name: "tenantAccess_regeneratePrimaryKey",
    description: "Regenerate the primary access key for the tenant access entity.",
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) => client.regeneratePrimaryKey(input.accessName, input),
  }),
  defineTool({
    name: "tenantAccess_regenerateSecondaryKey",
    description: "Regenerate the secondary access key for the tenant access entity.",
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) => client.regenerateSecondaryKey(input.accessName, input),
  }),
  defineTool({
    name: "tenantAccess_listSecrets",
    description: "Get tenant access information details, including the access keys.",
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/listSecrets`,
    operationId: "TenantAccess_ListSecrets",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.listTenantAccessSecrets(input.accessName, input) as Promise<AccessInformationSecretsContract>,
  }),
  defineTool({
    name: "tenantAccessGit_regeneratePrimaryKey",
    description: "Regenerate the primary access key used for Git access.",
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) => client.regenerateGitPrimaryKey(input.accessName, input),
  }),
  defineTool({
    name: "tenantAccessGit_regenerateSecondaryKey",
    description: "Regenerate the secondary access key used for Git access.",
    method: "POST",
    path: `${TENANT_PATH}/{accessName}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) => client.regenerateGitSecondaryKey(input.accessName, input),
  }),
  defineTool({
    name: "tenantConfiguration_deploy",
    description:
      "Applies changes from the specified Git branch to the configuration database. Long running operation.",
    method: "POST",
    path: `${TENANT_PATH}/{configurationName}/deploy`,
    operationId: "TenantConfiguration_Deploy",
    inputSchema: z
      .object({ ...scopeShape, configurationName, parameters: deployConfigurationSchema })
      .strict(),
    handler: (
      input: ConfigurationInput & { parameters: DeployConfigurationParameters },
      { client }
    ) => client.deployTenantConfiguration(input.configurationName, input.parameters, input) as Promise<OperationResultContract>,
  }),
  defineTool({
    name: "tenantConfiguration_save",
    description:
      "Creates a commit with the current configuration snapshot to the specified Git branch. Long running operation.",
    method: "POST",
    path: `${TENANT_PATH}/{configurationName}/save`,
    operationId: "TenantConfiguration_Save",
    inputSchema: z
      .object({ ...scopeShape, configurationName, parameters: saveConfigurationSchema })
      .strict(),
    handler: (
      input: ConfigurationInput & { parameters: SaveConfigurationParameter },
      { client }
    ) => client.saveTenantConfiguration(input.configurationName, input.parameters, input) as Promise<OperationResultContract>,
  }),
  defineTool({
    name: "tenantConfiguration_validate",
    description: "Validates the changes in the specified Git branch. Long running operation.",
    method: "POST",
    path: `${TENANT_PATH}/{configurationName}/validate`,
    operationId: "TenantConfiguration_Validate",
    inputSchema: z
      .object({ ...scopeShape, configurationName, parameters: deployConfigurationSchema })
      .strict(),
    handler: (
      input: ConfigurationInput & { parameters: DeployConfigurationParameters },
      { client }
    ) => client.validateTenantConfiguration(input.configurationName, input.parameters, input) as Promise<OperationResultContract>,
  }),
  defineTool({
    name: "tenantConfigurationSyncState_get",
    description:
      "Gets the status of the most recent synchronization between the configuration database and the Git repository.",
    method: "GET",
    path: `${TENANT_PATH}/{configurationName}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
    inputSchema: z.object({ ...scopeShape, configurationName }).strict(),
    handler: (input: ConfigurationInput, { client }) =>
      client.getTenantConfigurationSyncState(input.configurationName, input) as Promise<TenantConfigurationSyncStateContract>,
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ApiManagementTenantClient(config) };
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
