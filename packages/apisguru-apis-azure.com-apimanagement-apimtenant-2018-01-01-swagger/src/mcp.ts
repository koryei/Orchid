import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type AccessInformationContract,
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

/** Semantic MCP server exposing every operation of the Tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimtenant-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const accessName = z
  .literal("access")
  .describe("The identifier of the Access configuration.");
const configurationName = z
  .literal("configuration")
  .describe("The identifier of the Git Configuration Operation.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");

const accessInformationUpdateParameters = z
  .object({
    enabled: z
      .boolean()
      .optional()
      .describe("Tenant access information of the API Management service."),
  })
  .strict()
  .describe("Tenant access information update parameters of the API Management service.");

const deployConfigurationParameters = z
  .object({
    branch: z
      .string()
      .min(1)
      .describe("The name of the Git branch from which the configuration is to be deployed."),
    force: z
      .boolean()
      .optional()
      .describe("Enforce deleting subscriptions to products that are deleted in this update."),
  })
  .strict()
  .describe("Parameters supplied to the Deploy/Validate Configuration operation.");

const saveConfigurationParameter = z
  .object({
    branch: z
      .string()
      .min(1)
      .describe("The name of the Git branch in which to commit the current configuration snapshot."),
    force: z
      .boolean()
      .optional()
      .describe("Commit the current configuration even if the Git repository has newer changes."),
  })
  .strict()
  .describe("Parameters supplied to the Save Tenant Configuration operation.");

const baseShape = { subscriptionId, resourceGroupName, serviceName, apiVersion };
const accessShape = { ...baseShape, accessName };
const configurationShape = { ...baseShape, configurationName };

const getAccessSchema = z.object({ ...accessShape }).strict();
const updateAccessSchema = z
  .object({
    ...accessShape,
    ifMatch: z
      .string()
      .min(1)
      .describe("ETag of the entity. Use `*` for an unconditional update."),
    body: accessInformationUpdateParameters,
  })
  .strict();
const accessActionSchema = z.object({ ...accessShape }).strict();
const deploySchema = z
  .object({ ...configurationShape, body: deployConfigurationParameters })
  .strict();
const saveSchema = z
  .object({ ...configurationShape, body: saveConfigurationParameter })
  .strict();
const syncStateSchema = z.object({ ...configurationShape }).strict();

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

async function run<Out>(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

interface ServiceArgs {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

function serviceParams(parsed: Record<string, unknown>): ServiceArgs {
  return {
    subscriptionId: String(parsed.subscriptionId),
    resourceGroupName: String(parsed.resourceGroupName),
    serviceName: String(parsed.serviceName),
  };
}

function accessParams(parsed: Record<string, unknown>): ServiceArgs & { accessName: "access" } {
  return { ...serviceParams(parsed), accessName: "access" };
}

function configurationParams(
  parsed: Record<string, unknown>
): ServiceArgs & { configurationName: "configuration" } {
  return { ...serviceParams(parsed), configurationName: "configuration" };
}

function requestOptions(parsed: Record<string, unknown>): { apiVersion?: string } {
  const value = parsed.apiVersion;
  return typeof value === "string" ? { apiVersion: value } : {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_management_tenant_access_get",
      description: "Get tenant access information details.",
      ...endpoint("TenantAccess_Get"),
      operationId: "TenantAccess_Get",
      inputSchema: getAccessSchema,
      handler: (input) =>
        run(getAccessSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.getTenantAccess(accessParams(parsed), requestOptions(parsed))
        ),
    },
    {
      name: "api_management_tenant_access_update",
      description: "Update tenant access information details.",
      ...endpoint("TenantAccess_Update"),
      operationId: "TenantAccess_Update",
      inputSchema: updateAccessSchema,
      handler: (input) =>
        run(updateAccessSchema, input, async (parsed): Promise<{ updated: true }> => {
          await client.updateTenantAccess(
            { ...accessParams(parsed), etag: String(parsed.ifMatch) },
            parsed.body as { enabled?: boolean },
            requestOptions(parsed)
          );
          return { updated: true };
        }),
    },
    {
      name: "api_management_tenant_access_git_get",
      description: "Gets the Git access configuration for the tenant.",
      ...endpoint("TenantAccessGit_Get"),
      operationId: "TenantAccessGit_Get",
      inputSchema: getAccessSchema,
      handler: (input) =>
        run(getAccessSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.getTenantAccessGit(accessParams(parsed), requestOptions(parsed))
        ),
    },
    {
      name: "api_management_tenant_access_git_regenerate_primary_key",
      description: "Regenerate primary access key for GIT.",
      ...endpoint("TenantAccessGit_RegeneratePrimaryKey"),
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessActionSchema,
      handler: (input) =>
        run(accessActionSchema, input, async (parsed): Promise<{ regenerated: "primary" }> => {
          await client.regenerateGitPrimaryKey(accessParams(parsed), requestOptions(parsed));
          return { regenerated: "primary" };
        }),
    },
    {
      name: "api_management_tenant_access_git_regenerate_secondary_key",
      description: "Regenerate secondary access key for GIT.",
      ...endpoint("TenantAccessGit_RegenerateSecondaryKey"),
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessActionSchema,
      handler: (input) =>
        run(accessActionSchema, input, async (parsed): Promise<{ regenerated: "secondary" }> => {
          await client.regenerateGitSecondaryKey(accessParams(parsed), requestOptions(parsed));
          return { regenerated: "secondary" };
        }),
    },
    {
      name: "api_management_tenant_access_regenerate_primary_key",
      description: "Regenerate primary access key.",
      ...endpoint("TenantAccess_RegeneratePrimaryKey"),
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessActionSchema,
      handler: (input) =>
        run(accessActionSchema, input, async (parsed): Promise<{ regenerated: "primary" }> => {
          await client.regeneratePrimaryKey(accessParams(parsed), requestOptions(parsed));
          return { regenerated: "primary" };
        }),
    },
    {
      name: "api_management_tenant_access_regenerate_secondary_key",
      description: "Regenerate secondary access key.",
      ...endpoint("TenantAccess_RegenerateSecondaryKey"),
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessActionSchema,
      handler: (input) =>
        run(accessActionSchema, input, async (parsed): Promise<{ regenerated: "secondary" }> => {
          await client.regenerateSecondaryKey(accessParams(parsed), requestOptions(parsed));
          return { regenerated: "secondary" };
        }),
    },
    {
      name: "api_management_tenant_configuration_deploy",
      description:
        "This operation applies changes from the specified Git branch to the configuration database.",
      ...endpoint("TenantConfiguration_Deploy"),
      operationId: "TenantConfiguration_Deploy",
      inputSchema: deploySchema,
      handler: (input) =>
        run(deploySchema, input, async (parsed): Promise<OperationResultContract> =>
          client.deployConfiguration(
            configurationParams(parsed),
            parsed.body as DeployConfigurationParameters,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "api_management_tenant_configuration_save",
      description:
        "This operation creates a commit with the current configuration snapshot to the specified branch.",
      ...endpoint("TenantConfiguration_Save"),
      operationId: "TenantConfiguration_Save",
      inputSchema: saveSchema,
      handler: (input) =>
        run(saveSchema, input, async (parsed): Promise<OperationResultContract> =>
          client.saveConfiguration(
            configurationParams(parsed),
            parsed.body as SaveConfigurationParameter,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "api_management_tenant_configuration_get_sync_state",
      description:
        "Gets the status of the most recent synchronization between the configuration database and the Git repository.",
      ...endpoint("TenantConfiguration_GetSyncState"),
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: syncStateSchema,
      handler: (input) =>
        run(syncStateSchema, input, async (parsed): Promise<TenantConfigurationSyncStateContract> =>
          client.getSyncState(configurationParams(parsed), requestOptions(parsed))
        ),
    },
    {
      name: "api_management_tenant_configuration_validate",
      description: "This operation validates the changes in the specified Git branch.",
      ...endpoint("TenantConfiguration_Validate"),
      operationId: "TenantConfiguration_Validate",
      inputSchema: deploySchema,
      handler: (input) =>
        run(deploySchema, input, async (parsed): Promise<OperationResultContract> =>
          client.validateConfiguration(
            configurationParams(parsed),
            parsed.body as DeployConfigurationParameters,
            requestOptions(parsed)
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
