import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessInformationContract,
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

/** Summary of a tool as listed by the MCP server. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure API Management tenant API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimtenant";
const SERVER_VERSION = "2017-03-01";

const ACCESS_PATH = "/tenant/{accessName}";
const ACCESS_GIT_PATH = "/tenant/{accessName}/git";
const ACCESS_GIT_PRIMARY_PATH = "/tenant/{accessName}/git/regeneratePrimaryKey";
const ACCESS_GIT_SECONDARY_PATH = "/tenant/{accessName}/git/regenerateSecondaryKey";
const ACCESS_PRIMARY_PATH = "/tenant/{accessName}/regeneratePrimaryKey";
const ACCESS_SECONDARY_PATH = "/tenant/{accessName}/regenerateSecondaryKey";
const CONFIG_DEPLOY_PATH = "/tenant/{configurationName}/deploy";
const CONFIG_SAVE_PATH = "/tenant/{configurationName}/save";
const CONFIG_SYNC_STATE_PATH = "/tenant/{configurationName}/syncState";
const CONFIG_VALIDATE_PATH = "/tenant/{configurationName}/validate";

const accessName = z.enum(["access"]).describe("The identifier of the Access configuration");
const configurationName = z
  .enum(["configuration"])
  .describe("The identifier of the Git Configuration Operation");
const ifMatch = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version; "*" applies the operation unconditionally');

const accessInfoSchema = z.object({ accessName }).strict();

const accessUpdateSchema = z
  .object({
    accessName,
    ifMatch,
    body: z
      .object({
        enabled: z.boolean().optional().describe("Tenant access information of the service"),
      })
      .strict()
      .describe("Tenant access information update parameters"),
  })
  .strict();

const configurationSchema = z.object({ configurationName }).strict();

const deploySchema = z
  .object({
    configurationName,
    body: z
      .object({
        branch: z.string().min(1).describe("The name of the Git branch to deploy"),
        force: z
          .boolean()
          .optional()
          .describe("Force deleting subscriptions to products that are deleted in this update"),
      })
      .strict()
      .describe("Deploy configuration parameters"),
  })
  .strict();

const saveSchema = z
  .object({
    configurationName,
    body: z
      .object({
        branch: z.string().min(1).describe("The name of the Git branch to commit into"),
        force: z
          .boolean()
          .optional()
          .describe("Commit even when the repository has newer changes that would be overwritten"),
      })
      .strict()
      .describe("Save configuration parameters"),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tenant_access_get",
      description: "Get tenant access information details.",
      method: "GET",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Get",
      inputSchema: accessInfoSchema,
      handler: (input) =>
        run(
          accessInfoSchema,
          input,
          async (parsed): Promise<AccessInformationContract> => client.tenantAccessGet(parsed)
        ),
    },
    {
      name: "tenant_access_update",
      description: "Update tenant access information details. Requires an If-Match entity state version.",
      method: "PATCH",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Update",
      inputSchema: accessUpdateSchema,
      handler: (input) =>
        run(accessUpdateSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessUpdate(parsed);
          return "updated";
        }),
    },
    {
      name: "tenant_access_git_get",
      description: "Gets the Git access configuration for the tenant.",
      method: "GET",
      path: ACCESS_GIT_PATH,
      operationId: "TenantAccessGit_Get",
      inputSchema: accessInfoSchema,
      handler: (input) =>
        run(
          accessInfoSchema,
          input,
          async (parsed): Promise<AccessInformationContract> => client.tenantAccessGitGet(parsed)
        ),
    },
    {
      name: "tenant_access_git_regenerate_primary_key",
      description: "Regenerate primary access key for GIT.",
      method: "POST",
      path: ACCESS_GIT_PRIMARY_PATH,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: accessInfoSchema,
      handler: (input) =>
        run(accessInfoSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessGitRegeneratePrimaryKey(parsed);
          return "regenerated";
        }),
    },
    {
      name: "tenant_access_git_regenerate_secondary_key",
      description: "Regenerate secondary access key for GIT.",
      method: "POST",
      path: ACCESS_GIT_SECONDARY_PATH,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: accessInfoSchema,
      handler: (input) =>
        run(accessInfoSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessGitRegenerateSecondaryKey(parsed);
          return "regenerated";
        }),
    },
    {
      name: "tenant_access_regenerate_primary_key",
      description: "Regenerate primary access key.",
      method: "POST",
      path: ACCESS_PRIMARY_PATH,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: accessInfoSchema,
      handler: (input) =>
        run(accessInfoSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessRegeneratePrimaryKey(parsed);
          return "regenerated";
        }),
    },
    {
      name: "tenant_access_regenerate_secondary_key",
      description: "Regenerate secondary access key.",
      method: "POST",
      path: ACCESS_SECONDARY_PATH,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: accessInfoSchema,
      handler: (input) =>
        run(accessInfoSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessRegenerateSecondaryKey(parsed);
          return "regenerated";
        }),
    },
    {
      name: "tenant_configuration_deploy",
      description:
        "Applies changes from the specified Git branch to the configuration database (long running operation).",
      method: "POST",
      path: CONFIG_DEPLOY_PATH,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: deploySchema,
      handler: (input) =>
        run(
          deploySchema,
          input,
          async (parsed): Promise<OperationResultContract> => client.tenantConfigurationDeploy(parsed)
        ),
    },
    {
      name: "tenant_configuration_save",
      description:
        "Creates a commit with the current configuration snapshot to the specified branch (long running operation).",
      method: "POST",
      path: CONFIG_SAVE_PATH,
      operationId: "TenantConfiguration_Save",
      inputSchema: saveSchema,
      handler: (input) =>
        run(
          saveSchema,
          input,
          async (parsed): Promise<OperationResultContract> => client.tenantConfigurationSave(parsed)
        ),
    },
    {
      name: "tenant_configuration_get_sync_state",
      description:
        "Gets the status of the most recent synchronization between the configuration database and the Git repository.",
      method: "GET",
      path: CONFIG_SYNC_STATE_PATH,
      operationId: "TenantConfiguration_GetSyncState",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(
          configurationSchema,
          input,
          async (parsed): Promise<TenantConfigurationSyncStateContract> =>
            client.tenantConfigurationGetSyncState(parsed)
        ),
    },
    {
      name: "tenant_configuration_validate",
      description: "Validates the changes in the specified Git branch (long running operation).",
      method: "POST",
      path: CONFIG_VALIDATE_PATH,
      operationId: "TenantConfiguration_Validate",
      inputSchema: deploySchema,
      handler: (input) =>
        run(
          deploySchema,
          input,
          async (parsed): Promise<OperationResultContract> => client.tenantConfigurationValidate(parsed)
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

export type { ClientOptions };
