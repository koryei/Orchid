/**
 * Semantic MCP server for the Azure API Management REST API
 * (Microsoft.ApiManagement, api-version 2023-05-01-preview).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link ApiManagementClient}.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  type AccessInformationCreateParameters,
  type AccessInformationUpdateParameters,
  type ClientConfig,
  type DeployConfigurationParameters,
  type SaveConfigurationParameter,
  type ServiceScope,
} from "./client.js";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("Name of the resource group."),
  serviceName: z.string().min(1).describe("Name of the API Management service instance."),
};

const accessName = z
  .string()
  .min(1)
  .describe("The identifier of the tenant access parameter, e.g. 'access' or 'gitAccess'.");

const configurationName = z
  .string()
  .min(1)
  .describe("The identifier of the Git configuration operation, e.g. 'configuration'.");

const changeProperties = z
  .object({
    branch: z.string().optional().describe("The name of the Git branch from which the configuration is to be deployed."),
    force: z.boolean().optional().describe("Enforces the deployment even if the database has been updated."),
  })
  .strict();

const deploySchema = z.object({ properties: changeProperties.optional() }).strict();
const saveSchema = z.object({ properties: changeProperties.optional() }).strict();

const tenantAccessProperties = z
  .object({
    enabled: z.boolean().optional().describe("Tenant access is enabled or not."),
    primaryKey: z.string().optional().describe("Primary access key."),
    secondaryKey: z.string().optional().describe("Secondary access key."),
    tenantAccess: z.object({ enabled: z.boolean().optional() }).strict().optional(),
  })
  .strict();

const createSchema = z.object({ properties: tenantAccessProperties.optional() }).strict();
const updateSchema = z
  .object({
    properties: z
      .object({
        enabled: z.boolean().optional(),
        tenantAccess: z.object({ enabled: z.boolean().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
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

interface ScopeInput extends ServiceScope {
  readonly accessName?: string;
  readonly configurationName?: string;
}

type AccessInput = ServiceScope & { readonly accessName: string };
type ConfigurationInput = ServiceScope & { readonly configurationName: string };

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apim_listTenantAccess",
    description: "Returns the list of tenant access infos for Git and Management endpoints.",
    method: "GET",
    path: `${SERVICE_PREFIX}/tenant`,
    operationId: "TenantAccess_ListByService",
    inputSchema: z
      .object({
        ...scopeShape,
        filter: z.string().optional().describe("OData filter expression (currently unused)."),
      })
      .strict(),
    handler: (input: ScopeInput & { filter?: string }, { client }) =>
      client.listTenantAccess({ resourceGroupName: input.resourceGroupName, serviceName: input.serviceName }, input.filter),
  }),
  defineTool({
    name: "apim_getTenantAccessEntityTag",
    description: "Get the entity tag of a tenant access record.",
    method: "HEAD",
    path: `${SERVICE_PREFIX}/tenant/{accessName}`,
    operationId: "TenantAccess_GetEntityTag",
    inputSchema: z
      .object({ ...scopeShape, accessName, ifMatch: z.string().optional().describe("ETag for optimistic concurrency.") })
      .strict(),
    handler: (input: AccessInput & { ifMatch?: string }, { client }) =>
      client.getTenantAccessEntityTag(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "apim_getTenantAccess",
    description: "Get tenant access information details without secrets.",
    method: "GET",
    path: `${SERVICE_PREFIX}/tenant/{accessName}`,
    operationId: "TenantAccess_Get",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.getTenantAccess(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName
      ),
  }),
  defineTool({
    name: "apim_createTenantAccess",
    description: "Update tenant access information details.",
    method: "PUT",
    path: `${SERVICE_PREFIX}/tenant/{accessName}`,
    operationId: "TenantAccess_Create",
    inputSchema: z
      .object({
        ...scopeShape,
        accessName,
        ifMatch: z.string().min(1).describe("ETag of the entity, '*' to force the update."),
        parameters: createSchema,
      })
      .strict(),
    handler: (input: AccessInput & { ifMatch: string; parameters: AccessInformationCreateParameters }, { client }) =>
      client.createTenantAccess(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName,
        input.parameters,
        input.ifMatch
      ),
  }),
  defineTool({
    name: "apim_updateTenantAccess",
    description: "Update tenant access information details.",
    method: "PATCH",
    path: `${SERVICE_PREFIX}/tenant/{accessName}`,
    operationId: "TenantAccess_Update",
    inputSchema: z.object({ ...scopeShape, accessName, parameters: updateSchema }).strict(),
    handler: (input: AccessInput & { parameters: AccessInformationUpdateParameters }, { client }) =>
      client.updateTenantAccess(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName,
        input.parameters
      ),
  }),
  defineTool({
    name: "apim_regeneratePrimaryKey",
    description: "Regenerate the primary tenant access key.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{accessName}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.regeneratePrimaryKey(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName
      ),
  }),
  defineTool({
    name: "apim_regenerateSecondaryKey",
    description: "Regenerate the secondary tenant access key.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{accessName}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.regenerateSecondaryKey(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName
      ),
  }),
  defineTool({
    name: "apim_listTenantAccessSecrets",
    description: "Get tenant access information details including secrets.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{accessName}/listSecrets`,
    operationId: "TenantAccess_ListSecrets",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.listTenantAccessSecrets(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName
      ),
  }),
  defineTool({
    name: "apim_regenerateGitPrimaryKey",
    description: "Regenerate the primary access key used for Git.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{accessName}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.regenerateGitPrimaryKey(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName
      ),
  }),
  defineTool({
    name: "apim_regenerateGitSecondaryKey",
    description: "Regenerate the secondary access key used for Git.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{accessName}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
    inputSchema: z.object({ ...scopeShape, accessName }).strict(),
    handler: (input: AccessInput, { client }) =>
      client.regenerateGitSecondaryKey(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.accessName
      ),
  }),
  defineTool({
    name: "apim_deployConfiguration",
    description: "Apply changes from the specified Git branch to the configuration database.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{configurationName}/deploy`,
    operationId: "TenantConfiguration_Deploy",
    inputSchema: z.object({ ...scopeShape, configurationName, parameters: deploySchema }).strict(),
    handler: (input: ConfigurationInput & { parameters: DeployConfigurationParameters }, { client }) =>
      client.deployConfiguration(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.configurationName,
        input.parameters
      ),
  }),
  defineTool({
    name: "apim_saveConfiguration",
    description: "Create a commit with the current configuration snapshot to the specified branch.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{configurationName}/save`,
    operationId: "TenantConfiguration_Save",
    inputSchema: z.object({ ...scopeShape, configurationName, parameters: saveSchema }).strict(),
    handler: (input: ConfigurationInput & { parameters: SaveConfigurationParameter }, { client }) =>
      client.saveConfiguration(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.configurationName,
        input.parameters
      ),
  }),
  defineTool({
    name: "apim_validateConfiguration",
    description: "Validate the changes in the specified Git branch.",
    method: "POST",
    path: `${SERVICE_PREFIX}/tenant/{configurationName}/validate`,
    operationId: "TenantConfiguration_Validate",
    inputSchema: z.object({ ...scopeShape, configurationName, parameters: deploySchema }).strict(),
    handler: (input: ConfigurationInput & { parameters: DeployConfigurationParameters }, { client }) =>
      client.validateConfiguration(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.configurationName,
        input.parameters
      ),
  }),
  defineTool({
    name: "apim_getConfigurationSyncState",
    description: "Get the status of the most recent synchronization between the configuration database and Git.",
    method: "GET",
    path: `${SERVICE_PREFIX}/tenant/{configurationName}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
    inputSchema: z.object({ ...scopeShape, configurationName }).strict(),
    handler: (input: ConfigurationInput, { client }) =>
      client.getConfigurationSyncState(
        { resourceGroupName: input.resourceGroupName, serviceName: input.serviceName },
        input.configurationName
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
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}
