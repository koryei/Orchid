import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagedBackupShortTermRetentionPolicy,
  type ManagedBackupShortTermRetentionPolicyListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL retention API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-managedbackupshorttermretention-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}/backupShortTermRetentionPolicies";
const POLICY_PATH = `${COLLECTION_PATH}/{policyName}`;

const databaseScope = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id, defaults to the client value"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the managed instance"),
  managedInstanceName: z.string().min(1).describe("Managed instance name"),
  databaseName: z.string().min(1).describe("Managed database name"),
};

const policyScope = {
  ...databaseScope,
  policyName: z.string().min(1).describe("Policy name, the API currently accepts only 'default'"),
};

const policyBody = z
  .object({
    id: z.string().optional().describe("ARM resource id (read-only in responses)"),
    name: z.string().optional().describe("ARM resource name (read-only in responses)"),
    type: z.string().optional().describe("ARM resource type (read-only in responses)"),
    properties: z
      .object({
        retentionDays: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe("Backup retention period in days, used by point-in-time restore"),
      })
      .strict()
      .optional()
      .describe("Short term retention policy properties"),
  })
  .strict();

const listSchema = z.object(databaseScope).strict();
const getSchema = z.object(policyScope).strict();
const updateSchema = z.object({ ...policyScope, body: policyBody }).strict();
const createOrUpdateSchema = z.object({ ...policyScope, body: policyBody }).strict();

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

async function run<T>(
  schema: z.ZodType<T>,
  input: unknown,
  execute: (parsed: T) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: T;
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
      name: "managed_backup_short_term_retention_policies_list_by_database",
      description:
        "List the short term retention policies of a managed database (GET backupShortTermRetentionPolicies).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ManagedBackupShortTermRetentionPolicies_ListByDatabase",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ManagedBackupShortTermRetentionPolicyListResult> =>
          client.listByDatabase(parsed)
        ),
    },
    {
      name: "managed_backup_short_term_retention_policies_get",
      description: "Get one short term retention policy of a managed database (GET .../{policyName}).",
      method: "GET",
      path: POLICY_PATH,
      operationId: "ManagedBackupShortTermRetentionPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<ManagedBackupShortTermRetentionPolicy> =>
          client.get(parsed)
        ),
    },
    {
      name: "managed_backup_short_term_retention_policies_update",
      description: "Update a managed database short term retention policy (PATCH .../{policyName}).",
      method: "PATCH",
      path: POLICY_PATH,
      operationId: "ManagedBackupShortTermRetentionPolicies_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ManagedBackupShortTermRetentionPolicy> =>
          client.update(parsed, parsed.body)
        ),
    },
    {
      name: "managed_backup_short_term_retention_policies_create_or_update",
      description: "Create or update a managed database short term retention policy (PUT .../{policyName}).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "ManagedBackupShortTermRetentionPolicies_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ManagedBackupShortTermRetentionPolicy> =>
          client.createOrUpdate(parsed, parsed.body)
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
