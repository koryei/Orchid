import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessInformationContract,
  type AccessInformationUpdateParameters,
  type ClientOptions,
  type ConfigurationParameters,
  type EntityTagResult,
  type OperationResultContract,
  type TenantConfigurationSyncStateContract,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Summary of a registered tool, as returned by `listTools`. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-apimanagement-apimtenant-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const ACCESS_PATH = `${SERVICE_PATH}/tenant/{accessName}`;
const CONFIGURATION_PATH = `${SERVICE_PATH}/tenant/{configurationName}`;

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-06-01-preview");

const resourceGroupField = z.string().min(1).describe("The name of the resource group, e.g. rg1");

const serviceNameField = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service, e.g. apimService1");

const accessNameField = z
  .literal("access")
  .describe("The identifier of the Access configuration");

const configurationNameField = z
  .literal("configuration")
  .describe("The identifier of the Git Configuration Operation");

const accessScopeSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    serviceName: serviceNameField,
    accessName: accessNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const configurationScopeSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    serviceName: serviceNameField,
    configurationName: configurationNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const accessUpdateBodySchema = z
  .object({
    enabled: z.boolean().optional().describe("Tenant access information of the API Management service"),
  })
  .strict();

const configurationParametersSchema = z
  .object({
    branch: z.string().min(1).describe("The name of the Git branch"),
    force: z
      .boolean()
      .optional()
      .describe("Force the operation even when the repository has newer changes"),
  })
  .strict();

const accessUpdateSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    serviceName: serviceNameField,
    accessName: accessNameField,
    apiVersion: apiVersionField,
    ifMatch: z
      .string()
      .min(1)
      .describe(
        "ETag of the Entity. ETag should match the current entity state from the header response of the GET request or it should be * for unconditional update."
      ),
    body: accessUpdateBodySchema.describe("Tenant access information update parameters"),
  })
  .strict();

const configurationActionSchema = z
  .object({
    resourceGroupName: resourceGroupField,
    serviceName: serviceNameField,
    configurationName: configurationNameField,
    apiVersion: apiVersionField,
    body: configurationParametersSchema.describe("Configuration operation parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tenant_access_get",
      description:
        "Get tenant access information details (GET .../tenant/{accessName}).",
      method: "GET",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Get",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessGet(parsed)
        ),
    },
    {
      name: "tenant_access_get_entity_tag",
      description: "Tenant access metadata, returning the current ETag (HEAD .../tenant/{accessName}).",
      method: "HEAD",
      path: ACCESS_PATH,
      operationId: "TenantAccess_GetEntityTag",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.tenantAccessGetEntityTag(parsed)
        ),
    },
    {
      name: "tenant_access_update",
      description:
        "Update tenant access information details (PATCH .../tenant/{accessName}).",
      method: "PATCH",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Update",
      inputSchema: accessUpdateSchema,
      handler: (input) =>
        run(accessUpdateSchema, input, async (parsed): Promise<{ updated: boolean }> => {
          const body: AccessInformationUpdateParameters = parsed.body;
          await client.tenantAccessUpdate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            accessName: parsed.accessName,
            apiVersion: parsed.apiVersion,
            ifMatch: parsed.ifMatch,
            body,
          });
          return { updated: true };
        }),
    },
    {
      name: "tenant_access_git_get",
      description: "Gets the Git access configuration for the tenant (GET .../tenant/{accessName}/git).",
      method: "GET",
      path: `${ACCESS_PATH}/git`,
      operationId: "TenantAccessGit_Get",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessGitGet(parsed)
        ),
    },
    {
      name: "tenant_access_git_regenerate_primary_key",
      description:
        "Regenerate primary access key for GIT (POST .../tenant/{accessName}/git/regeneratePrimaryKey).",
      method: "POST",
      path: `${ACCESS_PATH}/git/regeneratePrimaryKey`,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.tenantAccessGitRegeneratePrimaryKey(parsed);
          return { regenerated: "primary" };
        }),
    },
    {
      name: "tenant_access_git_regenerate_secondary_key",
      description:
        "Regenerate secondary access key for GIT (POST .../tenant/{accessName}/git/regenerateSecondaryKey).",
      method: "POST",
      path: `${ACCESS_PATH}/git/regenerateSecondaryKey`,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.tenantAccessGitRegenerateSecondaryKey(parsed);
          return { regenerated: "secondary" };
        }),
    },
    {
      name: "tenant_access_regenerate_primary_key",
      description: "Regenerate primary access key (POST .../tenant/{accessName}/regeneratePrimaryKey).",
      method: "POST",
      path: `${ACCESS_PATH}/regeneratePrimaryKey`,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.tenantAccessRegeneratePrimaryKey(parsed);
          return { regenerated: "primary" };
        }),
    },
    {
      name: "tenant_access_regenerate_secondary_key",
      description:
        "Regenerate secondary access key (POST .../tenant/{accessName}/regenerateSecondaryKey).",
      method: "POST",
      path: `${ACCESS_PATH}/regenerateSecondaryKey`,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.tenantAccessRegenerateSecondaryKey(parsed);
          return { regenerated: "secondary" };
        }),
    },
    {
      name: "tenant_configuration_deploy",
      description:
        "Applies changes from the specified Git branch to the configuration database (POST .../tenant/{configurationName}/deploy).",
      method: "POST",
      path: `${CONFIGURATION_PATH}/deploy`,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: configurationActionSchema,
      handler: (input) =>
        run(configurationActionSchema, input, async (parsed): Promise<OperationResultContract> => {
          const body: ConfigurationParameters = parsed.body;
          return client.tenantConfigurationDeploy({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            configurationName: parsed.configurationName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "tenant_configuration_save",
      description:
        "Creates a commit with the current configuration snapshot to the specified branch (POST .../tenant/{configurationName}/save).",
      method: "POST",
      path: `${CONFIGURATION_PATH}/save`,
      operationId: "TenantConfiguration_Save",
      inputSchema: configurationActionSchema,
      handler: (input) =>
        run(configurationActionSchema, input, async (parsed): Promise<OperationResultContract> => {
          const body: ConfigurationParameters = parsed.body;
          return client.tenantConfigurationSave({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            configurationName: parsed.configurationName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "tenant_configuration_get_sync_state",
      description:
        "Gets the status of the most recent synchronization between the configuration database and the Git repository (GET .../tenant/{configurationName}/syncState).",
      method: "GET",
      path: `${CONFIGURATION_PATH}/syncState`,
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configurationScopeSchema,
      handler: (input) =>
        run(configurationScopeSchema, input, async (parsed): Promise<TenantConfigurationSyncStateContract> =>
          client.tenantConfigurationGetSyncState(parsed)
        ),
    },
    {
      name: "tenant_configuration_validate",
      description:
        "Validates the changes in the specified Git branch (POST .../tenant/{configurationName}/validate).",
      method: "POST",
      path: `${CONFIGURATION_PATH}/validate`,
      operationId: "TenantConfiguration_Validate",
      inputSchema: configurationActionSchema,
      handler: (input) =>
        run(configurationActionSchema, input, async (parsed): Promise<OperationResultContract> => {
          const body: ConfigurationParameters = parsed.body;
          return client.tenantConfigurationValidate({
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            configurationName: parsed.configurationName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
