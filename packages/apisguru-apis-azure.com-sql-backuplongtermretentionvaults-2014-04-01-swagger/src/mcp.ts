import { z } from "zod";
import {
  ApiError,
  BackupLongTermRetentionVaultsClient,
  type BackupLongTermRetentionVault,
  type BackupLongTermRetentionVaultListResult,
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

/** Semantic MCP server exposing every operation of the vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-backuplongtermretentionvaults-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const VAULTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/backupLongTermRetentionVaults";
const VAULT_PATH = `${VAULTS_PATH}/{backupLongTermRetentionVaultName}`;

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the SQL server.");
const vaultNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Azure SQL Server backup LongTermRetention vault, for example RegisteredVault.");

const vaultPropertiesSchema = z
  .object({
    recoveryServicesVaultResourceId: z
      .string()
      .describe("The azure recovery services vault resource id."),
  })
  .strict();

const vaultSchema: z.ZodType<BackupLongTermRetentionVault> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    location: z.string().optional().describe("The geo-location where the resource lives."),
    properties: vaultPropertiesSchema.optional().describe("The vault properties."),
  })
  .strict();

const serverScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const vaultKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    backupLongTermRetentionVaultName: vaultNameSchema,
  })
  .strict();

const vaultCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    backupLongTermRetentionVaultName: vaultNameSchema,
    body: vaultSchema.describe("The required parameters to update a backup long term retention vault."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BackupLongTermRetentionVaultsClient): readonly McpTool[] {
  return [
    {
      name: "backup_long_term_retention_vaults_list_by_server",
      description: "Gets server backup long term retention vaults in a server.",
      method: "GET",
      path: VAULTS_PATH,
      operationId: "BackupLongTermRetentionVaults_ListByServer",
      inputSchema: serverScopeSchema,
      handler: (input) =>
        run(
          serverScopeSchema,
          input,
          async (parsed): Promise<BackupLongTermRetentionVaultListResult> =>
            client.listByServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "backup_long_term_retention_vaults_get",
      description: "Gets a server backup long term retention vault.",
      method: "GET",
      path: VAULT_PATH,
      operationId: "BackupLongTermRetentionVaults_Get",
      inputSchema: vaultKeySchema,
      handler: (input) =>
        run(
          vaultKeySchema,
          input,
          async (parsed): Promise<BackupLongTermRetentionVault> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.backupLongTermRetentionVaultName
            )
        ),
    },
    {
      name: "backup_long_term_retention_vaults_create_or_update",
      description: "Updates a server backup long term retention vault.",
      method: "PUT",
      path: VAULT_PATH,
      operationId: "BackupLongTermRetentionVaults_CreateOrUpdate",
      inputSchema: vaultCreateSchema,
      handler: (input) =>
        run(
          vaultCreateSchema,
          input,
          async (parsed): Promise<BackupLongTermRetentionVault | undefined> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.backupLongTermRetentionVaultName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BackupLongTermRetentionVaultsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BackupLongTermRetentionVaultsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BackupLongTermRetentionVaultsClient());
