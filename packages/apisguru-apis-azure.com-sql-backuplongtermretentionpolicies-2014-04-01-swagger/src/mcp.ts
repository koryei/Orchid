import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BackupLongTermRetentionPolicy,
  type BackupLongTermRetentionPolicyInput,
  type BackupLongTermRetentionPolicyListResult,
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

/** Semantic MCP server exposing every operation of the retention policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-backuplongtermretentionpolicies-2014-04-01-swagger";
const SERVER_VERSION = "2014-04-01";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupLongTermRetentionPolicies";
const ITEM_PATH = `${COLLECTION_PATH}/{backupLongTermRetentionPolicyName}`;

const databaseScopeShape = {
  subscriptionId: z.string().min(1).describe("The subscription ID that identifies an Azure subscription."),
  resourceGroupName: z
    .string()
    .min(1)
    .describe("The name of the resource group that contains the resource."),
  serverName: z.string().min(1).describe("The name of the server."),
  databaseName: z.string().min(1).describe("The name of the database."),
};

const policyScopeShape = {
  ...databaseScopeShape,
  backupLongTermRetentionPolicyName: z
    .string()
    .min(1)
    .describe("The name of the backup long term retention policy (Azure defines `Default`)."),
};

const listByDatabaseSchema = z.object(databaseScopeShape).strict();

const getSchema = z.object(policyScopeShape).strict();

const policyPropertiesSchema = z
  .object({
    state: z
      .enum(["Disabled", "Enabled"])
      .describe("The status of the backup long term retention policy."),
    recoveryServicesBackupPolicyResourceId: z
      .string()
      .min(1)
      .describe("The azure recovery services backup protection policy resource id."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...policyScopeShape,
    location: z.string().min(1).optional().describe("The geo-location where the resource lives."),
    properties: policyPropertiesSchema.describe("The policy properties to persist."),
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
      name: "backup_long_term_retention_policies_list_by_database",
      description: `Returns the backup long term retention policies of a database from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "BackupLongTermRetentionPolicies_ListByDatabase",
      inputSchema: listByDatabaseSchema,
      handler: (input) =>
        run(
          listByDatabaseSchema,
          input,
          async (parsed): Promise<BackupLongTermRetentionPolicyListResult> =>
            client.listByDatabase(parsed)
        ),
    },
    {
      name: "backup_long_term_retention_policies_get",
      description: `Returns a single database backup long term retention policy from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "BackupLongTermRetentionPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<BackupLongTermRetentionPolicy> =>
          client.get(parsed)
        ),
    },
    {
      name: "backup_long_term_retention_policies_create_or_update",
      description: `Creates or updates a database backup long term retention policy via PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "BackupLongTermRetentionPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<BackupLongTermRetentionPolicy> => {
            const body: BackupLongTermRetentionPolicyInput =
              parsed.location === undefined
                ? { properties: parsed.properties }
                : { location: parsed.location, properties: parsed.properties };
            return client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
                backupLongTermRetentionPolicyName: parsed.backupLongTermRetentionPolicyName,
              },
              body
            );
          }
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
