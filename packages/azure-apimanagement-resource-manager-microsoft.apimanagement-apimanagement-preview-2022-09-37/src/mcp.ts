import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessInformationCollection,
  type AccessInformationContract,
  type AccessInformationSecretsContract,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure API Management Tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-37";
const SERVER_VERSION = "0.0.1";

const scopeFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  apiVersion: z.string().min(1).optional().describe("Overrides the default 2022-09-01-preview API version"),
};

const tenantScopeSchema = z.object(scopeFields).strict();

const accessScopeSchema = z
  .object({ ...scopeFields, accessName: z.string().min(1).describe("Tenant access identifier") })
  .strict();

const configurationScopeSchema = z
  .object({ ...scopeFields, configurationName: z.string().min(1).describe("Git configuration identifier") })
  .strict();

const listSchema = z
  .object({ ...scopeFields, filter: z.string().min(1).optional().describe("OData $filter expression (not used)") })
  .strict();

const createSchema = z
  .object({
    ...scopeFields,
    accessName: z.string().min(1),
    etag: z.string().min(1).describe("Value of the If-Match header"),
    enabled: z.boolean().optional(),
    primaryKey: z.string().min(1).optional(),
    secondaryKey: z.string().min(1).optional(),
  })
  .strict();

const updateSchema = z
  .object({ ...scopeFields, accessName: z.string().min(1), etag: z.string().min(1), enabled: z.boolean().optional() })
  .strict();

const configurationBodySchema = z
  .object({
    ...scopeFields,
    configurationName: z.string().min(1),
    branch: z.string().min(1).describe("Git branch holding the configuration"),
    force: z.boolean().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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
      name: "list_tenant_access",
      description: "List tenant access infos for the Git and Management endpoints (GET /tenant).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant",
      operationId: "TenantAccess_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<AccessInformationCollection> =>
            client.listTenantAccess(parsed, parsed.filter)
        ),
    },
    {
      name: "get_tenant_access_entity_tag",
      description: "Read tenant access metadata and return the opaque ETag (HEAD /tenant/{accessName}).",
      method: "HEAD",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
      operationId: "TenantAccess_GetEntityTag",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<{ etag: string | null }> =>
          client.getTenantAccessEntityTag(parsed)
        ),
    },
    {
      name: "get_tenant_access",
      description: "Get tenant access information details without secrets (GET /tenant/{accessName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
      operationId: "TenantAccess_Get",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.getTenantAccess(parsed)
        ),
    },
    {
      name: "create_tenant_access",
      description: "Update tenant access information details (PUT /tenant/{accessName}) with an If-Match ETag.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
      operationId: "TenantAccess_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.createTenantAccess(
            parsed,
            {
              properties: {
                enabled: parsed.enabled,
                primaryKey: parsed.primaryKey,
                secondaryKey: parsed.secondaryKey,
              },
            },
            parsed.etag
          )
        ),
    },
    {
      name: "update_tenant_access",
      description: "Update tenant access information details (PATCH /tenant/{accessName}) with an If-Match ETag.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}",
      operationId: "TenantAccess_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.updateTenantAccess(parsed, { properties: { enabled: parsed.enabled } }, parsed.etag)
        ),
    },
    {
      name: "regenerate_tenant_access_primary_key",
      description: "Regenerate the primary tenant access key (POST /tenant/{accessName}/regeneratePrimaryKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regeneratePrimaryKey",
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<void> => client.regenerateTenantAccessPrimaryKey(parsed)),
    },
    {
      name: "regenerate_tenant_access_secondary_key",
      description: "Regenerate the secondary tenant access key (POST /tenant/{accessName}/regenerateSecondaryKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/regenerateSecondaryKey",
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(
          accessScopeSchema,
          input,
          async (parsed): Promise<void> => client.regenerateTenantAccessSecondaryKey(parsed)
        ),
    },
    {
      name: "list_tenant_access_secrets",
      description: "Get tenant access information details including secrets (POST /tenant/{accessName}/listSecrets).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/listSecrets",
      operationId: "TenantAccess_ListSecrets",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(accessScopeSchema, input, async (parsed): Promise<AccessInformationSecretsContract> =>
          client.listTenantAccessSecrets(parsed)
        ),
    },
    {
      name: "regenerate_tenant_access_git_primary_key",
      description: "Regenerate the primary Git access key (POST /tenant/{accessName}/git/regeneratePrimaryKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regeneratePrimaryKey",
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(
          accessScopeSchema,
          input,
          async (parsed): Promise<void> => client.regenerateTenantAccessGitPrimaryKey(parsed)
        ),
    },
    {
      name: "regenerate_tenant_access_git_secondary_key",
      description: "Regenerate the secondary Git access key (POST /tenant/{accessName}/git/regenerateSecondaryKey).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{accessName}/git/regenerateSecondaryKey",
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessScopeSchema,
      handler: (input) =>
        run(
          accessScopeSchema,
          input,
          async (parsed): Promise<void> => client.regenerateTenantAccessGitSecondaryKey(parsed)
        ),
    },
    {
      name: "deploy_tenant_configuration",
      description: "Apply changes from a Git branch to the configuration database (POST /tenant/{configurationName}/deploy).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/deploy",
      operationId: "TenantConfiguration_Deploy",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<OperationResultContract> =>
          client.deployTenantConfiguration(parsed, {
            properties: { branch: parsed.branch, force: parsed.force },
          })
        ),
    },
    {
      name: "save_tenant_configuration",
      description: "Commit the current configuration snapshot to a Git branch (POST /tenant/{configurationName}/save).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/save",
      operationId: "TenantConfiguration_Save",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<OperationResultContract> =>
          client.saveTenantConfiguration(parsed, {
            properties: { branch: parsed.branch, force: parsed.force },
          })
        ),
    },
    {
      name: "validate_tenant_configuration",
      description: "Validate the changes in a Git branch (POST /tenant/{configurationName}/validate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/validate",
      operationId: "TenantConfiguration_Validate",
      inputSchema: configurationBodySchema,
      handler: (input) =>
        run(configurationBodySchema, input, async (parsed): Promise<OperationResultContract> =>
          client.validateTenantConfiguration(parsed, {
            properties: { branch: parsed.branch, force: parsed.force },
          })
        ),
    },
    {
      name: "get_tenant_configuration_sync_state",
      description: "Get the most recent configuration/database synchronization status (GET /tenant/{configurationName}/syncState).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant/{configurationName}/syncState",
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configurationScopeSchema,
      handler: (input) =>
        run(configurationScopeSchema, input, async (parsed): Promise<TenantConfigurationSyncStateContract> =>
          client.getTenantConfigurationSyncState(parsed)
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

export type { ClientOptions };
