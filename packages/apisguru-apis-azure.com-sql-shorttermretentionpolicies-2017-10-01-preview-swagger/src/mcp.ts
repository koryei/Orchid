import { z } from "zod";
import {
  ApiError,
  ShortTermRetentionPoliciesClient,
  type BackupShortTermRetentionPolicy,
  type BackupShortTermRetentionPolicyListResult,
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

/** Semantic MCP server exposing every operation of the short term retention policies API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-sql-shorttermretentionpolicies-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/backupShortTermRetentionPolicies";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const policyNameSchema = z
  .literal("default")
  .describe("The policy name. Should always be \"default\".");

const databasePathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
  })
  .strict();

const policyPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    databaseName: databaseNameSchema,
    policyName: policyNameSchema,
  })
  .strict();

const policyPropertiesSchema: z.ZodType<BackupShortTermRetentionPolicy["properties"]> = z
  .object({
    retentionDays: z
      .number()
      .int()
      .optional()
      .describe(
        "The backup retention period in days. This is how many days Point-in-Time Restore will be supported."
      ),
  })
  .strict()
  .optional();

const policySchema: z.ZodType<BackupShortTermRetentionPolicy> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: policyPropertiesSchema,
  })
  .strict();

const updatePolicySchema = policyPathSchema
  .extend({ body: policySchema.describe("The short term retention policy info.") })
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
export function createMcpTools(client: ShortTermRetentionPoliciesClient): readonly McpTool[] {
  return [
    {
      name: "backup_short_term_retention_policies_list_by_database",
      description: "Gets a database's short term retention policy list.",
      method: "GET",
      path: BASE_PATH,
      operationId: "BackupShortTermRetentionPolicies_ListByDatabase",
      inputSchema: databasePathSchema,
      handler: (input) =>
        run(
          databasePathSchema,
          input,
          async (parsed): Promise<BackupShortTermRetentionPolicyListResult> =>
            client.listByDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName
            )
        ),
    },
    {
      name: "backup_short_term_retention_policies_get",
      description: "Gets a database's short term retention policy.",
      method: "GET",
      path: `${BASE_PATH}/{policyName}`,
      operationId: "BackupShortTermRetentionPolicies_Get",
      inputSchema: policyPathSchema,
      handler: (input) =>
        run(
          policyPathSchema,
          input,
          async (parsed): Promise<BackupShortTermRetentionPolicy> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              parsed.policyName
            )
        ),
    },
    {
      name: "backup_short_term_retention_policies_update",
      description: "Updates a database's short term retention policy.",
      method: "PATCH",
      path: `${BASE_PATH}/{policyName}`,
      operationId: "BackupShortTermRetentionPolicies_Update",
      inputSchema: updatePolicySchema,
      handler: (input) =>
        run(
          updatePolicySchema,
          input,
          async (parsed): Promise<BackupShortTermRetentionPolicy> =>
            client.update(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              parsed.policyName,
              parsed.body
            )
        ),
    },
    {
      name: "backup_short_term_retention_policies_create_or_update",
      description: "Updates a database's short term retention policy (create or update).",
      method: "PUT",
      path: `${BASE_PATH}/{policyName}`,
      operationId: "BackupShortTermRetentionPolicies_CreateOrUpdate",
      inputSchema: updatePolicySchema,
      handler: (input) =>
        run(
          updatePolicySchema,
          input,
          async (parsed): Promise<BackupShortTermRetentionPolicy> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.databaseName,
              parsed.policyName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ShortTermRetentionPoliciesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ShortTermRetentionPoliciesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ShortTermRetentionPoliciesClient());
