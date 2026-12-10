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

/** Semantic MCP server exposing every operation of the tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-31";
const SERVER_VERSION = "0.0.1";

const TENANT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tenant";
const ACCESS = `${TENANT}/{accessName}`;
const CONFIGURATION = `${TENANT}/{configurationName}`;

const serviceParams = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const accessParams = {
  ...serviceParams,
  accessName: z.string().min(1).describe("Tenant access name, e.g. access or gitAccess"),
};

const configurationParams = {
  ...serviceParams,
  configurationName: z.string().min(1).describe("Tenant configuration name, e.g. configuration"),
};

const listSchema = z
  .object({
    ...serviceParams,
    filter: z.string().min(1).optional().describe("OData $filter expression (not used by the service)"),
  })
  .strict();

const accessSchema = z.object({ ...accessParams }).strict();

const accessWriteSchema = z
  .object({
    ...accessParams,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for any"),
    enabled: z.boolean().optional().describe("Whether tenant access is enabled"),
    primaryKey: z.string().min(1).optional().describe("Primary access key"),
    secondaryKey: z.string().min(1).optional().describe("Secondary access key"),
  })
  .strict();

const accessUpdateSchema = z
  .object({
    ...accessParams,
    ifMatch: z.string().min(1).describe("ETag of the entity, or * for any"),
    enabled: z.boolean().optional().describe("Whether tenant access is enabled"),
  })
  .strict();

const configurationWriteSchema = z
  .object({
    ...configurationParams,
    branch: z.string().min(1).describe("Git branch name holding the configuration"),
    force: z.boolean().optional().describe("Force the operation, discarding pending changes"),
  })
  .strict();

const configurationReadSchema = z.object({ ...configurationParams }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data === undefined ? null : data);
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
  const service = (parsed: z.infer<typeof listSchema>): { subscriptionId: string; resourceGroupName: string; serviceName: string } => ({
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  });

  return [
    {
      name: "tenant_access_list_by_service",
      description: "List tenant access infos for the Git and Management endpoints (GET .../tenant).",
      method: "GET",
      path: TENANT,
      operationId: "TenantAccess_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AccessInformationCollection> =>
          client.tenantAccessListByService(service(parsed), parsed.filter)
        ),
    },
    {
      name: "tenant_access_get_entity_tag",
      description: "Read the ETag metadata of one tenant access entity (HEAD .../tenant/{accessName}).",
      method: "HEAD",
      path: ACCESS,
      operationId: "TenantAccess_GetEntityTag",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<null> => {
          await client.tenantAccessGetEntityTag(parsed);
          return null;
        }),
    },
    {
      name: "tenant_access_get",
      description: "Get tenant access information details without secrets (GET .../tenant/{accessName}).",
      method: "GET",
      path: ACCESS,
      operationId: "TenantAccess_Get",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessGet(parsed)
        ),
    },
    {
      name: "tenant_access_create",
      description: "Create or update tenant access information (PUT .../tenant/{accessName}).",
      method: "PUT",
      path: ACCESS,
      operationId: "TenantAccess_Create",
      inputSchema: accessWriteSchema,
      handler: (input) =>
        run(accessWriteSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessCreate(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName, accessName: parsed.accessName },
            parsed.ifMatch,
            { properties: { enabled: parsed.enabled, primaryKey: parsed.primaryKey, secondaryKey: parsed.secondaryKey } }
          )
        ),
    },
    {
      name: "tenant_access_update",
      description: "Update tenant access information (PATCH .../tenant/{accessName}).",
      method: "PATCH",
      path: ACCESS,
      operationId: "TenantAccess_Update",
      inputSchema: accessUpdateSchema,
      handler: (input) =>
        run(accessUpdateSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessUpdate(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName, accessName: parsed.accessName },
            parsed.ifMatch,
            { properties: { enabled: parsed.enabled } }
          )
        ),
    },
    {
      name: "tenant_access_regenerate_primary_key",
      description: "Regenerate the primary tenant access key (POST .../{accessName}/regeneratePrimaryKey).",
      method: "POST",
      path: `${ACCESS}/regeneratePrimaryKey`,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<null> => {
          await client.tenantAccessRegeneratePrimaryKey(parsed);
          return null;
        }),
    },
    {
      name: "tenant_access_regenerate_secondary_key",
      description: "Regenerate the secondary tenant access key (POST .../{accessName}/regenerateSecondaryKey).",
      method: "POST",
      path: `${ACCESS}/regenerateSecondaryKey`,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<null> => {
          await client.tenantAccessRegenerateSecondaryKey(parsed);
          return null;
        }),
    },
    {
      name: "tenant_access_list_secrets",
      description: "Get tenant access information details including secrets (POST .../{accessName}/listSecrets).",
      method: "POST",
      path: `${ACCESS}/listSecrets`,
      operationId: "TenantAccess_ListSecrets",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<AccessInformationSecretsContract> =>
          client.tenantAccessListSecrets(parsed)
        ),
    },
    {
      name: "tenant_access_git_regenerate_primary_key",
      description: "Regenerate the primary Git access key (POST .../{accessName}/git/regeneratePrimaryKey).",
      method: "POST",
      path: `${ACCESS}/git/regeneratePrimaryKey`,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<null> => {
          await client.tenantAccessGitRegeneratePrimaryKey(parsed);
          return null;
        }),
    },
    {
      name: "tenant_access_git_regenerate_secondary_key",
      description: "Regenerate the secondary Git access key (POST .../{accessName}/git/regenerateSecondaryKey).",
      method: "POST",
      path: `${ACCESS}/git/regenerateSecondaryKey`,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<null> => {
          await client.tenantAccessGitRegenerateSecondaryKey(parsed);
          return null;
        }),
    },
    {
      name: "tenant_configuration_deploy",
      description: "Apply Git branch changes to the configuration database (POST .../{configurationName}/deploy).",
      method: "POST",
      path: `${CONFIGURATION}/deploy`,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: configurationWriteSchema,
      handler: (input) =>
        run(configurationWriteSchema, input, async (parsed): Promise<OperationResultContract> =>
          client.tenantConfigurationDeploy(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName, configurationName: parsed.configurationName },
            { branch: parsed.branch, force: parsed.force }
          )
        ),
    },
    {
      name: "tenant_configuration_save",
      description: "Commit the current configuration snapshot to a Git branch (POST .../{configurationName}/save).",
      method: "POST",
      path: `${CONFIGURATION}/save`,
      operationId: "TenantConfiguration_Save",
      inputSchema: configurationWriteSchema,
      handler: (input) =>
        run(configurationWriteSchema, input, async (parsed): Promise<OperationResultContract> =>
          client.tenantConfigurationSave(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName, configurationName: parsed.configurationName },
            { branch: parsed.branch, force: parsed.force }
          )
        ),
    },
    {
      name: "tenant_configuration_validate",
      description: "Validate the changes in a Git branch (POST .../{configurationName}/validate).",
      method: "POST",
      path: `${CONFIGURATION}/validate`,
      operationId: "TenantConfiguration_Validate",
      inputSchema: configurationWriteSchema,
      handler: (input) =>
        run(configurationWriteSchema, input, async (parsed): Promise<OperationResultContract> =>
          client.tenantConfigurationValidate(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName, serviceName: parsed.serviceName, configurationName: parsed.configurationName },
            { branch: parsed.branch, force: parsed.force }
          )
        ),
    },
    {
      name: "tenant_configuration_get_sync_state",
      description: "Get the latest database/Git synchronisation status (GET .../{configurationName}/syncState).",
      method: "GET",
      path: `${CONFIGURATION}/syncState`,
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configurationReadSchema,
      handler: (input) =>
        run(configurationReadSchema, input, async (parsed): Promise<TenantConfigurationSyncStateContract> =>
          client.tenantConfigurationGetSyncState(parsed)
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
