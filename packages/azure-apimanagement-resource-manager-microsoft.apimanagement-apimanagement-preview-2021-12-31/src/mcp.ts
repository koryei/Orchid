import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessInformationCollection,
  type AccessInformationContract,
  type AccessInformationCreateParameters,
  type AccessInformationSecretsContract,
  type AccessInformationUpdateParameters,
  type ClientOptions,
  type DeployConfigurationParameters,
  type OperationResultContract,
  type SaveConfigurationParameter,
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

/** Semantic MCP server exposing every operation of the Azure API Management tenant entity. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-31";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_BASE = `${SERVICE_BASE}/tenant`;
const ACCESS_BASE = `${TENANT_BASE}/{accessName}`;
const CONFIG_BASE = `${TENANT_BASE}/{configurationName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const accessNameSchema = z
  .string()
  .min(1)
  .max(20)
  .describe("The identifier of the tenant access entity (for example `access` or `gitAccess`)");

const configurationNameSchema = z
  .string()
  .min(1)
  .max(20)
  .describe("The identifier of the tenant configuration entity (for example `configuration`)");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; `*` is accepted for an unconditional update");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2021-12-01-preview)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();

const listSchema = z
  .object({
    ...serviceFields,
    filter: z.string().optional().describe("OData filter (not used by the service)"),
  })
  .strict();

const accessSchema = z.object({ ...serviceFields, accessName: accessNameSchema }).strict();

const accessWriteSchema = z
  .object({
    ...serviceFields,
    accessName: accessNameSchema,
    ifMatch: ifMatchSchema,
    enabled: z.boolean().optional().describe("Tenant access is enabled"),
    primaryKey: z.string().optional().describe("Primary access key"),
    secondaryKey: z.string().optional().describe("Secondary access key"),
    principalId: z.string().optional().describe("Principal identifier"),
    principalKey: z.string().optional().describe("Principal key"),
  })
  .strict();

const accessUpdateSchema = z
  .object({
    ...serviceFields,
    accessName: accessNameSchema,
    ifMatch: ifMatchSchema,
    enabled: z.boolean().optional().describe("Tenant access is enabled"),
  })
  .strict();

const configReadSchema = z.object({ ...serviceFields, configurationName: configurationNameSchema }).strict();

const configWriteSchema = z
  .object({
    ...serviceFields,
    configurationName: configurationNameSchema,
    branch: z.string().min(1).describe("The Git branch the operation reads from"),
    force: z.boolean().optional().describe("Force the operation even when the branch is unchanged"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "204 No Content" : typeof data === "string" ? data : JSON.stringify(data);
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

function serviceParams(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}): { subscriptionId: string; resourceGroupName: string; serviceName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function createAccessTool(
  client: OrchidClient,
  options: {
    name: string;
    description: string;
    path: string;
    operationId: string;
    execute: (parsed: z.infer<typeof accessSchema>, signal: RequestOptionsLike) => Promise<unknown>;
  }
): McpTool<typeof accessSchema> {
  return {
    name: options.name,
    description: options.description,
    method: "POST",
    path: options.path,
    operationId: options.operationId,
    inputSchema: accessSchema,
    handler: (input) =>
      run(accessSchema, input, async (parsed) =>
        options.execute(parsed, { apiVersion: parsed.apiVersion })
      ),
  };
}

/** Per-call options forwarded from MCP input to the SDK. */
interface RequestOptionsLike {
  apiVersion?: string;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tenant_access_list_by_service",
      description:
        "Lists tenant access information for Git and Management endpoints from GET .../service/{serviceName}/tenant.",
      method: "GET",
      path: TENANT_BASE,
      operationId: "TenantAccess_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AccessInformationCollection> =>
          client.tenantAccessListByService(
            { ...serviceParams(parsed), filter: parsed.filter },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tenant_access_get_entity_tag",
      description:
        "Returns the current entity tag of a tenant access entity from HEAD .../tenant/{accessName}.",
      method: "HEAD",
      path: ACCESS_BASE,
      operationId: "TenantAccess_GetEntityTag",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed) =>
          client.tenantAccessGetEntityTag(
            { ...serviceParams(parsed), accessName: parsed.accessName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tenant_access_get",
      description: "Gets tenant access information details without secrets from GET .../tenant/{accessName}.",
      method: "GET",
      path: ACCESS_BASE,
      operationId: "TenantAccess_Get",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessGet(
            { ...serviceParams(parsed), accessName: parsed.accessName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "tenant_access_create",
      description: "Creates or updates tenant access information from PUT .../tenant/{accessName}.",
      method: "PUT",
      path: ACCESS_BASE,
      operationId: "TenantAccess_Create",
      inputSchema: accessWriteSchema,
      handler: (input) =>
        run(accessWriteSchema, input, async (parsed): Promise<AccessInformationContract> => {
          const body: AccessInformationCreateParameters = {
            enabled: parsed.enabled,
            primaryKey: parsed.primaryKey,
            principalId: parsed.principalId,
            principalKey: parsed.principalKey,
            secondaryKey: parsed.secondaryKey,
          };
          return client.tenantAccessCreate(
            {
              ...serviceParams(parsed),
              accessName: parsed.accessName,
              ifMatch: parsed.ifMatch,
              body,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "tenant_access_update",
      description: "Updates tenant access information from PATCH .../tenant/{accessName}.",
      method: "PATCH",
      path: ACCESS_BASE,
      operationId: "TenantAccess_Update",
      inputSchema: accessUpdateSchema,
      handler: (input) =>
        run(accessUpdateSchema, input, async (parsed): Promise<AccessInformationContract> => {
          const body: AccessInformationUpdateParameters = { enabled: parsed.enabled };
          return client.tenantAccessUpdate(
            {
              ...serviceParams(parsed),
              accessName: parsed.accessName,
              ifMatch: parsed.ifMatch,
              body,
            },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    createAccessTool(client, {
      name: "tenant_access_regenerate_primary_key",
      description:
        "Regenerates the primary access key from POST .../tenant/{accessName}/regeneratePrimaryKey.",
      path: `${ACCESS_BASE}/regeneratePrimaryKey`,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      execute: (parsed, options) =>
        client.tenantAccessRegeneratePrimaryKey(
          { ...serviceParams(parsed), accessName: parsed.accessName },
          options
        ),
    }),
    createAccessTool(client, {
      name: "tenant_access_regenerate_secondary_key",
      description:
        "Regenerates the secondary access key from POST .../tenant/{accessName}/regenerateSecondaryKey.",
      path: `${ACCESS_BASE}/regenerateSecondaryKey`,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      execute: (parsed, options) =>
        client.tenantAccessRegenerateSecondaryKey(
          { ...serviceParams(parsed), accessName: parsed.accessName },
          options
        ),
    }),
    {
      name: "tenant_access_list_secrets",
      description:
        "Gets tenant access information details including secrets from POST .../tenant/{accessName}/listSecrets.",
      method: "POST",
      path: `${ACCESS_BASE}/listSecrets`,
      operationId: "TenantAccess_ListSecrets",
      inputSchema: accessSchema,
      handler: (input) =>
        run(accessSchema, input, async (parsed): Promise<AccessInformationSecretsContract> =>
          client.tenantAccessListSecrets(
            { ...serviceParams(parsed), accessName: parsed.accessName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    createAccessTool(client, {
      name: "tenant_access_git_regenerate_primary_key",
      description:
        "Regenerates the Git primary access key from POST .../tenant/{accessName}/git/regeneratePrimaryKey.",
      path: `${ACCESS_BASE}/git/regeneratePrimaryKey`,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      execute: (parsed, options) =>
        client.tenantAccessGitRegeneratePrimaryKey(
          { ...serviceParams(parsed), accessName: parsed.accessName },
          options
        ),
    }),
    createAccessTool(client, {
      name: "tenant_access_git_regenerate_secondary_key",
      description:
        "Regenerates the Git secondary access key from POST .../tenant/{accessName}/git/regenerateSecondaryKey.",
      path: `${ACCESS_BASE}/git/regenerateSecondaryKey`,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      execute: (parsed, options) =>
        client.tenantAccessGitRegenerateSecondaryKey(
          { ...serviceParams(parsed), accessName: parsed.accessName },
          options
        ),
    }),
    {
      name: "tenant_configuration_deploy",
      description:
        "Applies changes from the specified Git branch to the configuration database from POST .../tenant/{configurationName}/deploy.",
      method: "POST",
      path: `${CONFIG_BASE}/deploy`,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: configWriteSchema,
      handler: (input) =>
        run(configWriteSchema, input, async (parsed): Promise<OperationResultContract> => {
          const body: DeployConfigurationParameters = { branch: parsed.branch, force: parsed.force };
          return client.tenantConfigurationDeploy(
            { ...serviceParams(parsed), configurationName: parsed.configurationName, body },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "tenant_configuration_save",
      description:
        "Creates a commit with the current configuration snapshot from POST .../tenant/{configurationName}/save.",
      method: "POST",
      path: `${CONFIG_BASE}/save`,
      operationId: "TenantConfiguration_Save",
      inputSchema: configWriteSchema,
      handler: (input) =>
        run(configWriteSchema, input, async (parsed): Promise<OperationResultContract> => {
          const body: SaveConfigurationParameter = { branch: parsed.branch, force: parsed.force };
          return client.tenantConfigurationSave(
            { ...serviceParams(parsed), configurationName: parsed.configurationName, body },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "tenant_configuration_validate",
      description:
        "Validates changes in the specified Git branch from POST .../tenant/{configurationName}/validate.",
      method: "POST",
      path: `${CONFIG_BASE}/validate`,
      operationId: "TenantConfiguration_Validate",
      inputSchema: configWriteSchema,
      handler: (input) =>
        run(configWriteSchema, input, async (parsed): Promise<OperationResultContract> => {
          const body: DeployConfigurationParameters = { branch: parsed.branch, force: parsed.force };
          return client.tenantConfigurationValidate(
            { ...serviceParams(parsed), configurationName: parsed.configurationName, body },
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "tenant_configuration_get_sync_state",
      description:
        "Gets the status of the most recent synchronization between the configuration database and Git from GET .../tenant/{configurationName}/syncState.",
      method: "GET",
      path: `${CONFIG_BASE}/syncState`,
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configReadSchema,
      handler: (input) =>
        run(configReadSchema, input, async (parsed): Promise<TenantConfigurationSyncStateContract> =>
          client.tenantConfigurationGetSyncState(
            { ...serviceParams(parsed), configurationName: parsed.configurationName },
            { apiVersion: parsed.apiVersion }
          )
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
