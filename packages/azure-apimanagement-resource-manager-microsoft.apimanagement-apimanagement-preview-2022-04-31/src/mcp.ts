import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessParams,
  type ConfigurationParams,
  type ScopeParams,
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

/** Semantic MCP server exposing every operation of the API Management tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-04-31";
const SERVER_VERSION = "2022-04-01-preview";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT = `${SERVICE_ROOT}/tenant`;
const ACCESS = `${TENANT}/{accessName}`;
const CONFIGURATION = `${TENANT}/{configurationName}`;

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const accessShape = {
  ...scopeShape,
  accessName: z.string().min(1).describe("Tenant access entity name, usually `access`"),
};

const configurationShape = {
  ...scopeShape,
  configurationName: z.string().min(1).describe("Tenant configuration entity name, usually `configuration`"),
};

const scopeSchema = z.object(scopeShape).strict();
const accessSchema = z.object(accessShape).strict();
const configurationSchema = z.object(configurationShape).strict();
const listAccessSchema = z
  .object({ ...scopeShape, filter: z.string().min(1).optional().describe("OData filter, currently not used") })
  .strict();
const createAccessSchema = z
  .object({
    ...accessShape,
    primaryKey: z.string().min(1).optional().describe("New primary access key"),
    secondaryKey: z.string().min(1).optional().describe("New secondary access key"),
    enabled: z.boolean().optional().describe("Whether tenant access is enabled"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();
const updateAccessSchema = z
  .object({
    ...accessShape,
    enabled: z.boolean().optional().describe("Whether tenant access is enabled"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency"),
  })
  .strict();
const deploySchema = z
  .object({
    ...configurationShape,
    branch: z.string().min(1).optional().describe("Git branch to deploy"),
    force: z.boolean().optional().describe("Force the operation"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

function scopeOf(parsed: ScopeParams): ScopeParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function accessOf(parsed: AccessParams): AccessParams {
  return { ...scopeOf(parsed), accessName: parsed.accessName };
}

function configurationOf(parsed: ConfigurationParams): ConfigurationParams {
  return { ...scopeOf(parsed), configurationName: parsed.configurationName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tenant_access_list_by_service",
      description: "List tenant access information for the Git and Management endpoints from GET /tenant.",
      method: "GET",
      path: TENANT,
      operationId: "TenantAccess_ListByService",
      inputSchema: listAccessSchema,
      handler: (input) =>
        run(listAccessSchema, input, (parsed) =>
          client.listTenantAccess(scopeOf(parsed), { filter: parsed.filter })
        ),
    },
    {
      name: "tenant_access_get_entity_tag",
      description: "Read the tenant access entity tag (ETag) with HEAD /tenant/{accessName}.",
      method: "HEAD",
      path: ACCESS,
      operationId: "TenantAccess_GetEntityTag",
      inputSchema: accessSchema,
      handler: (input) => run(accessSchema, input, (parsed) => client.getTenantAccessEntityTag(accessOf(parsed))),
    },
    {
      name: "tenant_access_get",
      description: "Get tenant access information details without secrets from GET /tenant/{accessName}.",
      method: "GET",
      path: ACCESS,
      operationId: "TenantAccess_Get",
      inputSchema: accessSchema,
      handler: (input) => run(accessSchema, input, (parsed) => client.getTenantAccess(accessOf(parsed))),
    },
    {
      name: "tenant_access_create",
      description: "Create or replace tenant access information with PUT /tenant/{accessName}.",
      method: "PUT",
      path: ACCESS,
      operationId: "TenantAccess_Create",
      inputSchema: createAccessSchema,
      handler: (input) =>
        run(createAccessSchema, input, (parsed) =>
          client.createTenantAccess(
            accessOf(parsed),
            {
              properties: {
                primaryKey: parsed.primaryKey,
                secondaryKey: parsed.secondaryKey,
                enabled: parsed.enabled,
              },
            },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tenant_access_update",
      description: "Update tenant access information with PATCH /tenant/{accessName}.",
      method: "PATCH",
      path: ACCESS,
      operationId: "TenantAccess_Update",
      inputSchema: updateAccessSchema,
      handler: (input) =>
        run(updateAccessSchema, input, (parsed) =>
          client.updateTenantAccess(
            accessOf(parsed),
            { properties: { enabled: parsed.enabled } },
            { ifMatch: parsed.ifMatch }
          )
        ),
    },
    {
      name: "tenant_access_regenerate_primary_key",
      description: "Regenerate the primary tenant access key via POST /tenant/{accessName}/regeneratePrimaryKey.",
      method: "POST",
      path: `${ACCESS}/regeneratePrimaryKey`,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, (parsed) => client.regenerateTenantAccessPrimaryKey(accessOf(parsed))),
    },
    {
      name: "tenant_access_regenerate_secondary_key",
      description: "Regenerate the secondary tenant access key via POST /tenant/{accessName}/regenerateSecondaryKey.",
      method: "POST",
      path: `${ACCESS}/regenerateSecondaryKey`,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, (parsed) => client.regenerateTenantAccessSecondaryKey(accessOf(parsed))),
    },
    {
      name: "tenant_access_list_secrets",
      description: "Get tenant access information including secrets from POST /tenant/{accessName}/listSecrets.",
      method: "POST",
      path: `${ACCESS}/listSecrets`,
      operationId: "TenantAccess_ListSecrets",
      inputSchema: accessSchema,
      handler: (input) => run(accessSchema, input, (parsed) => client.listTenantAccessSecrets(accessOf(parsed))),
    },
    {
      name: "tenant_access_git_regenerate_primary_key",
      description: "Regenerate the Git primary access key via POST /tenant/{accessName}/git/regeneratePrimaryKey.",
      method: "POST",
      path: `${ACCESS}/git/regeneratePrimaryKey`,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, (parsed) => client.regenerateTenantAccessGitPrimaryKey(accessOf(parsed))),
    },
    {
      name: "tenant_access_git_regenerate_secondary_key",
      description: "Regenerate the Git secondary access key via POST /tenant/{accessName}/git/regenerateSecondaryKey.",
      method: "POST",
      path: `${ACCESS}/git/regenerateSecondaryKey`,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, (parsed) => client.regenerateTenantAccessGitSecondaryKey(accessOf(parsed))),
    },
    {
      name: "tenant_configuration_deploy",
      description: "Apply Git branch changes to the configuration database via POST /tenant/{configurationName}/deploy.",
      method: "POST",
      path: `${CONFIGURATION}/deploy`,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: deploySchema,
      handler: (input) =>
        run(deploySchema, input, (parsed) =>
          client.deployTenantConfiguration(configurationOf(parsed), {
            branch: parsed.branch,
            force: parsed.force,
          })
        ),
    },
    {
      name: "tenant_configuration_save",
      description: "Commit the current configuration snapshot to Git via POST /tenant/{configurationName}/save.",
      method: "POST",
      path: `${CONFIGURATION}/save`,
      operationId: "TenantConfiguration_Save",
      inputSchema: deploySchema,
      handler: (input) =>
        run(deploySchema, input, (parsed) =>
          client.saveTenantConfiguration(configurationOf(parsed), {
            branch: parsed.branch,
            force: parsed.force,
          })
        ),
    },
    {
      name: "tenant_configuration_validate",
      description: "Validate Git branch changes via POST /tenant/{configurationName}/validate.",
      method: "POST",
      path: `${CONFIGURATION}/validate`,
      operationId: "TenantConfiguration_Validate",
      inputSchema: deploySchema,
      handler: (input) =>
        run(deploySchema, input, (parsed) =>
          client.validateTenantConfiguration(configurationOf(parsed), {
            branch: parsed.branch,
            force: parsed.force,
          })
        ),
    },
    {
      name: "tenant_configuration_get_sync_state",
      description: "Get the last Git synchronization state via GET /tenant/{configurationName}/syncState.",
      method: "GET",
      path: `${CONFIGURATION}/syncState`,
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, (parsed) =>
          client.getTenantConfigurationSyncState(configurationOf(parsed))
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
