import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type OperationResult,
  type TenantAccessInfo,
  type TenantConfigurationSyncState,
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

/** Semantic MCP server exposing every operation of the Azure APIM Tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimtenant-2019-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const ACCESS_PATH = `${SERVICE_PATH}/tenant/{accessName}`;
const CONFIG_PATH = `${SERVICE_PATH}/tenant/{configurationName}`;

const scopeShape = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service"),
  apiVersion: z.string().min(1).optional().describe("Version of the API to be used with the client request"),
};

const accessScopeShape = {
  ...scopeShape,
  accessName: z.string().min(1).describe("The identifier of the Access configuration"),
};

const configurationScopeShape = {
  ...scopeShape,
  configurationName: z.string().min(1).describe("The identifier of the Git configuration operation"),
};

const accessSchema = z.object(accessScopeShape).strict();
const accessUpdateSchema = z
  .object({
    ...accessScopeShape,
    etag: z.string().min(1).describe("ETag of the entity, or * for an unconditional update"),
    properties: z
      .object({ enabled: z.boolean().optional().describe("Determines whether direct access is enabled") })
      .strict()
      .optional()
      .describe("Tenant access information update parameters"),
  })
  .strict();

const configurationSchema = z.object(configurationScopeShape).strict();
const configurationBodySchema = z
  .object({
    ...configurationScopeShape,
    properties: z
      .object({
        branch: z.string().min(1).describe("The name of the Git branch"),
        force: z.boolean().optional().describe("Force the operation even if there are newer changes"),
      })
      .strict()
      .describe("Parameters supplied to the configuration operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
      description: "Get tenant access information details without secrets.",
      method: "GET",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Get",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<TenantAccessInfo> => client.getTenantAccess(parsed)),
    },
    {
      name: "tenant_access_get_entity_tag",
      description: "Get tenant access metadata (the opaque ETag) for conditional HTTP requests.",
      method: "HEAD",
      path: ACCESS_PATH,
      operationId: "TenantAccess_GetEntityTag",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<{ etag: string | null }> =>
          client.getTenantAccessEntityTag(parsed)
        ),
    },
    {
      name: "tenant_access_update",
      description: "Update tenant access information details; requires an If-Match ETag.",
      method: "PATCH",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Update",
      inputSchema: accessUpdateSchema,
      handler: (input) =>
        run(accessUpdateSchema, input, async (parsed): Promise<{ updated: boolean }> => {
          await client.updateTenantAccess(
            parsed,
            parsed.properties === undefined ? {} : { properties: parsed.properties },
            parsed.etag
          );
          return { updated: true };
        }),
    },
    {
      name: "tenant_access_git_get",
      description: "Gets the Git access configuration for the tenant. Without secrets.",
      method: "GET",
      path: `${ACCESS_PATH}/git`,
      operationId: "TenantAccessGit_Get",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<TenantAccessInfo> => client.getTenantAccessGit(parsed)),
    },
    {
      name: "tenant_access_git_list_secrets",
      description: "Gets the Git access configuration for the tenant, including secrets.",
      method: "POST",
      path: `${ACCESS_PATH}/git/listSecrets`,
      operationId: "TenantAccessGit_ListSecrets",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<TenantAccessInfo> => client.listTenantAccessGitSecrets(parsed)),
    },
    {
      name: "tenant_access_git_regenerate_primary_key",
      description: "Regenerate the primary access key for Git.",
      method: "POST",
      path: `${ACCESS_PATH}/git/regeneratePrimaryKey`,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.regenerateTenantAccessGitPrimaryKey(parsed);
          return { regenerated: "primary" };
        }),
    },
    {
      name: "tenant_access_git_regenerate_secondary_key",
      description: "Regenerate the secondary access key for Git.",
      method: "POST",
      path: `${ACCESS_PATH}/git/regenerateSecondaryKey`,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.regenerateTenantAccessGitSecondaryKey(parsed);
          return { regenerated: "secondary" };
        }),
    },
    {
      name: "tenant_access_list_secrets",
      description: "Get tenant access information details, including the primary and secondary keys.",
      method: "POST",
      path: `${ACCESS_PATH}/listSecrets`,
      operationId: "TenantAccess_ListSecrets",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<TenantAccessInfo> => client.listTenantAccessSecrets(parsed)),
    },
    {
      name: "tenant_access_regenerate_primary_key",
      description: "Regenerate the primary access key.",
      method: "POST",
      path: `${ACCESS_PATH}/regeneratePrimaryKey`,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.regenerateTenantAccessPrimaryKey(parsed);
          return { regenerated: "primary" };
        }),
    },
    {
      name: "tenant_access_regenerate_secondary_key",
      description: "Regenerate the secondary access key.",
      method: "POST",
      path: `${ACCESS_PATH}/regenerateSecondaryKey`,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<{ regenerated: string }> => {
          await client.regenerateTenantAccessSecondaryKey(parsed);
          return { regenerated: "secondary" };
        }),
    },
    {
      name: "tenant_configuration_deploy",
      description: "Apply changes from the specified Git branch to the configuration database.",
      method: "POST",
      path: `${CONFIG_PATH}/deploy`,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<OperationResult> =>
          client.deployTenantConfiguration(parsed, { properties: parsed.properties })
        ),
    },
    {
      name: "tenant_configuration_save",
      description: "Create a commit with the current configuration snapshot to the specified Git branch.",
      method: "POST",
      path: `${CONFIG_PATH}/save`,
      operationId: "TenantConfiguration_Save",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<OperationResult> =>
          client.saveTenantConfiguration(parsed, { properties: parsed.properties })
        ),
    },
    {
      name: "tenant_configuration_get_sync_state",
      description: "Gets the status of the most recent synchronization between the configuration database and Git.",
      method: "GET",
      path: `${CONFIG_PATH}/syncState`,
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<TenantConfigurationSyncState> =>
          client.getTenantConfigurationSyncState(parsed)
        ),
    },
    {
      name: "tenant_configuration_validate",
      description: "Validate the changes in the specified Git branch.",
      method: "POST",
      path: `${CONFIG_PATH}/validate`,
      operationId: "TenantConfiguration_Validate",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<OperationResult> =>
          client.validateTenantConfiguration(parsed, { properties: parsed.properties })
        ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
