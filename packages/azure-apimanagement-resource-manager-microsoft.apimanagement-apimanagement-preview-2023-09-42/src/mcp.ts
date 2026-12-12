import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the tenant resource. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-42";
const SERVER_VERSION = "0.0.1";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_PATH = `${SERVICE_ROOT}/tenant`;
const ACCESS_PATH = `${TENANT_PATH}/{accessName}`;
const CONFIG_PATH = `${TENANT_PATH}/{configurationName}`;

const idSegment = z.string().min(1).max(256);

const scopeShape = {
  subscriptionId: idSegment.describe("Azure subscription id"),
  resourceGroupName: idSegment.describe("Resource group holding the API Management service"),
  serviceName: idSegment.describe("API Management service name"),
};

const accessScopeShape = {
  ...scopeShape,
  accessName: z.enum(["access", "git"]).describe("Tenant access entity name"),
};
const configScopeShape = {
  ...scopeShape,
  configurationName: z.enum(["configuration"]).describe("Tenant configuration entity name"),
};

const accessProperties = z
  .object({
    enabled: z.boolean().optional(),
    primaryKey: z.string().max(512).optional(),
    secondaryKey: z.string().max(512).optional(),
    tenantAccess: z.record(z.unknown()).optional(),
  })
  .strict();

const accessBody = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    properties: accessProperties.optional(),
  })
  .strict();

const deployBody = z
  .object({
    branch: z.string().min(1).max(256),
    force: z.boolean().optional(),
  })
  .strict();

const saveBody = z
  .object({
    branch: z.string().min(1).max(256),
    force: z.boolean().optional(),
  })
  .strict();

const listSchema = z.object({ ...scopeShape, filter: z.string().max(512).optional() }).strict();
const accessReadSchema = z.object({ ...accessScopeShape }).strict();
const accessWriteSchema = z
  .object({ ...accessScopeShape, ifMatch: z.string().min(1).max(256).optional(), body: accessBody })
  .strict();
const accessActionSchema = z.object({ ...accessScopeShape }).strict();
const configActionSchema = z.object({ ...configScopeShape, body: deployBody }).strict();
const configSaveSchema = z.object({ ...configScopeShape, body: saveBody }).strict();
const configReadSchema = z.object({ ...configScopeShape }).strict();

type ListInput = z.infer<typeof listSchema>;
type AccessScopeInput = z.infer<typeof accessReadSchema>;
type AccessWriteInput = z.infer<typeof accessWriteSchema>;
type ConfigActionInput = z.infer<typeof configActionSchema>;
type ConfigSaveInput = z.infer<typeof configSaveSchema>;
type ConfigReadInput = z.infer<typeof configReadSchema>;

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

/** Definition used to build the tool catalogue. */
interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => run(def.inputSchema, input, (parsed) => def.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listDef: ToolDef<typeof listSchema> = {
    name: "tenant_access_list_by_service",
    description: "List tenant access infos for the Git and Management endpoints (GET /tenant).",
    method: "GET",
    path: TENANT_PATH,
    operationId: "TenantAccess_ListByService",
    inputSchema: listSchema,
    execute: (c, p: ListInput) =>
      c.tenantAccessListByService(
        { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, serviceName: p.serviceName },
        { filter: p.filter }
      ),
  };
  const tagDef: ToolDef<typeof accessReadSchema> = {
    name: "tenant_access_get_entity_tag",
    description: "Read tenant access metadata and return its entity tag (HEAD /tenant/{accessName}).",
    method: "HEAD",
    path: ACCESS_PATH,
    operationId: "TenantAccess_GetEntityTag",
    inputSchema: accessReadSchema,
    execute: (c, p: AccessScopeInput) => c.tenantAccessGetEntityTag(p),
  };
  const getDef: ToolDef<typeof accessReadSchema> = {
    name: "tenant_access_get",
    description: "Get tenant access information details without secrets (GET /tenant/{accessName}).",
    method: "GET",
    path: ACCESS_PATH,
    operationId: "TenantAccess_Get",
    inputSchema: accessReadSchema,
    execute: (c, p: AccessScopeInput) => c.tenantAccessGet(p),
  };
  const createDef: ToolDef<typeof accessWriteSchema> = {
    name: "tenant_access_create",
    description: "Update tenant access information details (PUT /tenant/{accessName}).",
    method: "PUT",
    path: ACCESS_PATH,
    operationId: "TenantAccess_Create",
    inputSchema: accessWriteSchema,
    execute: (c, p: AccessWriteInput) => c.tenantAccessCreate(p, p.body, { ifMatch: p.ifMatch }),
  };
  const updateDef: ToolDef<typeof accessWriteSchema> = {
    name: "tenant_access_update",
    description: "Update tenant access information details (PATCH /tenant/{accessName}).",
    method: "PATCH",
    path: ACCESS_PATH,
    operationId: "TenantAccess_Update",
    inputSchema: accessWriteSchema,
    execute: (c, p: AccessWriteInput) => c.tenantAccessUpdate(p, p.body, { ifMatch: p.ifMatch }),
  };
  const primaryDef: ToolDef<typeof accessActionSchema> = {
    name: "tenant_access_regenerate_primary_key",
    description: "Regenerate the primary tenant access key (POST /tenant/{accessName}/regeneratePrimaryKey).",
    method: "POST",
    path: `${ACCESS_PATH}/regeneratePrimaryKey`,
    operationId: "TenantAccess_RegeneratePrimaryKey",
    inputSchema: accessActionSchema,
    execute: async (c, p: AccessScopeInput) => {
      await c.tenantAccessRegeneratePrimaryKey(p);
      return { regenerated: "primary" };
    },
  };
  const secondaryDef: ToolDef<typeof accessActionSchema> = {
    name: "tenant_access_regenerate_secondary_key",
    description: "Regenerate the secondary tenant access key (POST /tenant/{accessName}/regenerateSecondaryKey).",
    method: "POST",
    path: `${ACCESS_PATH}/regenerateSecondaryKey`,
    operationId: "TenantAccess_RegenerateSecondaryKey",
    inputSchema: accessActionSchema,
    execute: async (c, p: AccessScopeInput) => {
      await c.tenantAccessRegenerateSecondaryKey(p);
      return { regenerated: "secondary" };
    },
  };
  const secretsDef: ToolDef<typeof accessActionSchema> = {
    name: "tenant_access_list_secrets",
    description: "Get tenant access information details including secrets (POST /tenant/{accessName}/listSecrets).",
    method: "POST",
    path: `${ACCESS_PATH}/listSecrets`,
    operationId: "TenantAccess_ListSecrets",
    inputSchema: accessActionSchema,
    execute: (c, p: AccessScopeInput) => c.tenantAccessListSecrets(p),
  };
  const gitPrimaryDef: ToolDef<typeof accessActionSchema> = {
    name: "tenant_access_git_regenerate_primary_key",
    description: "Regenerate the primary Git access key (POST /tenant/{accessName}/git/regeneratePrimaryKey).",
    method: "POST",
    path: `${ACCESS_PATH}/git/regeneratePrimaryKey`,
    operationId: "TenantAccessGit_RegeneratePrimaryKey",
    inputSchema: accessActionSchema,
    execute: async (c, p: AccessScopeInput) => {
      await c.tenantAccessGitRegeneratePrimaryKey(p);
      return { regenerated: "git-primary" };
    },
  };
  const gitSecondaryDef: ToolDef<typeof accessActionSchema> = {
    name: "tenant_access_git_regenerate_secondary_key",
    description: "Regenerate the secondary Git access key (POST /tenant/{accessName}/git/regenerateSecondaryKey).",
    method: "POST",
    path: `${ACCESS_PATH}/git/regenerateSecondaryKey`,
    operationId: "TenantAccessGit_RegenerateSecondaryKey",
    inputSchema: accessActionSchema,
    execute: async (c, p: AccessScopeInput) => {
      await c.tenantAccessGitRegenerateSecondaryKey(p);
      return { regenerated: "git-secondary" };
    },
  };
  const deployDef: ToolDef<typeof configActionSchema> = {
    name: "tenant_configuration_deploy",
    description: "Apply Git branch changes to the configuration database (POST /tenant/{configurationName}/deploy).",
    method: "POST",
    path: `${CONFIG_PATH}/deploy`,
    operationId: "TenantConfiguration_Deploy",
    inputSchema: configActionSchema,
    execute: (c, p: ConfigActionInput) => c.tenantConfigurationDeploy(p, p.body),
  };
  const saveDef: ToolDef<typeof configSaveSchema> = {
    name: "tenant_configuration_save",
    description: "Commit the configuration snapshot to a Git branch (POST /tenant/{configurationName}/save).",
    method: "POST",
    path: `${CONFIG_PATH}/save`,
    operationId: "TenantConfiguration_Save",
    inputSchema: configSaveSchema,
    execute: (c, p: ConfigSaveInput) => c.tenantConfigurationSave(p, p.body),
  };
  const validateDef: ToolDef<typeof configActionSchema> = {
    name: "tenant_configuration_validate",
    description: "Validate the changes in a Git branch (POST /tenant/{configurationName}/validate).",
    method: "POST",
    path: `${CONFIG_PATH}/validate`,
    operationId: "TenantConfiguration_Validate",
    inputSchema: configActionSchema,
    execute: (c, p: ConfigActionInput) => c.tenantConfigurationValidate(p, p.body),
  };
  const syncDef: ToolDef<typeof configReadSchema> = {
    name: "tenant_configuration_get_sync_state",
    description: "Status of the last configuration/Git synchronization (GET /tenant/{configurationName}/syncState).",
    method: "GET",
    path: `${CONFIG_PATH}/syncState`,
    operationId: "TenantConfiguration_GetSyncState",
    inputSchema: configReadSchema,
    execute: (c, p: ConfigReadInput) => c.tenantConfigurationGetSyncState(p),
  };

  return [
    makeTool(client, listDef),
    makeTool(client, tagDef),
    makeTool(client, getDef),
    makeTool(client, createDef),
    makeTool(client, updateDef),
    makeTool(client, primaryDef),
    makeTool(client, secondaryDef),
    makeTool(client, secretsDef),
    makeTool(client, gitPrimaryDef),
    makeTool(client, gitSecondaryDef),
    makeTool(client, deployDef),
    makeTool(client, saveDef),
    makeTool(client, validateDef),
    makeTool(client, syncDef),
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
