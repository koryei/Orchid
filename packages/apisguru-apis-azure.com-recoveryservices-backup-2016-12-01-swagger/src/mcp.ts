import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackupStorageConfig,
  type BackupVaultConfig,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Recovery Services Backup RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-recoveryservices-backup-2016-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const VAULT_BASE =
  "/Subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.RecoveryServices/vaults/{vaultName}";
const VAULT_CONFIG_PATH = `${VAULT_BASE}/backupconfig/vaultconfig`;
const VAULT_STORAGE_CONFIG_PATH = `${VAULT_BASE}/backupstorageconfig/vaultstorageconfig`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-12-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription Id.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group where the recovery services vault is present.");

const vaultNameSchema = z.string().min(1).describe("The name of the recovery services vault.");

const storageTypeSchema = z
  .enum(["Invalid", "GeoRedundant", "LocallyRedundant"])
  .describe("Storage type of the vault.");

const storageTypeStateSchema = z
  .enum(["Invalid", "Locked", "Unlocked"])
  .describe("Locked or Unlocked storage type state.");

const armResourceSchema = z
  .object({
    eTag: z.string().optional().describe("Optional ETag."),
    id: z.string().optional().describe("Complete path to the resource."),
    name: z.string().optional().describe("Resource name associated with the resource."),
    type: z.string().optional().describe("Resource type path of the form Namespace/ResourceType."),
  })
  .strict();

const backupVaultConfigBodySchema = armResourceSchema
  .extend({
    properties: z
      .object({
        enhancedSecurityState: z
          .enum(["Invalid", "Enabled", "Disabled"])
          .optional()
          .describe("Enabled or Disabled."),
        storageType: storageTypeSchema.optional(),
        storageTypeState: storageTypeStateSchema.optional(),
      })
      .strict()
      .optional()
      .describe("Backup vault config details."),
  })
  .describe("Backup vault config payload.");

const backupStorageConfigBodySchema = armResourceSchema
  .extend({
    properties: z
      .object({
        storageModelType: storageTypeSchema.optional(),
        storageType: storageTypeSchema.optional(),
        storageTypeState: storageTypeStateSchema.optional(),
      })
      .strict()
      .optional()
      .describe("The backup storage config."),
  })
  .describe("Backup storage config payload.");

const vaultParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  vaultName: vaultNameSchema,
  apiVersion: apiVersionSchema,
};

const vaultConfigGetSchema = z.object(vaultParamsShape).strict();

const vaultConfigUpdateSchema = z
  .object({ ...vaultParamsShape, body: backupVaultConfigBodySchema })
  .strict();

const vaultStorageConfigUpdateSchema = z
  .object({ ...vaultParamsShape, body: backupStorageConfigBodySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "backup_vault_configs_get",
      description: `Fetches the vault config of the Recovery Services vault from GET ${VAULT_CONFIG_PATH}.`,
      method: "GET",
      path: VAULT_CONFIG_PATH,
      operationId: "BackupVaultConfigs_Get",
      inputSchema: vaultConfigGetSchema,
      handler: (input) =>
        run(vaultConfigGetSchema, input, async (parsed): Promise<BackupVaultConfig> =>
          client.backupVaultConfigsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "backup_vault_configs_update",
      description: `Updates the vault config model type from PATCH ${VAULT_CONFIG_PATH}.`,
      method: "PATCH",
      path: VAULT_CONFIG_PATH,
      operationId: "BackupVaultConfigs_Update",
      inputSchema: vaultConfigUpdateSchema,
      handler: (input) =>
        run(vaultConfigUpdateSchema, input, async (parsed): Promise<BackupVaultConfig> =>
          client.backupVaultConfigsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "backup_storage_configs_get",
      description: `Fetches the resource storage config from GET ${VAULT_STORAGE_CONFIG_PATH}.`,
      method: "GET",
      path: VAULT_STORAGE_CONFIG_PATH,
      operationId: "BackupStorageConfigs_Get",
      inputSchema: vaultConfigGetSchema,
      handler: (input) =>
        run(vaultConfigGetSchema, input, async (parsed): Promise<BackupStorageConfig> =>
          client.backupStorageConfigsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "backup_storage_configs_update",
      description:
        `Updates the vault storage model type from PATCH ${VAULT_STORAGE_CONFIG_PATH}. ` +
        "The operation responds 204 No Content on success.",
      method: "PATCH",
      path: VAULT_STORAGE_CONFIG_PATH,
      operationId: "BackupStorageConfigs_Update",
      inputSchema: vaultStorageConfigUpdateSchema,
      handler: (input) =>
        run(vaultStorageConfigUpdateSchema, input, async (parsed): Promise<void> =>
          client.backupStorageConfigsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            vaultName: parsed.vaultName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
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
