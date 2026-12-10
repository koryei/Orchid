import { z } from "zod";
import {
  ApiError,
  ScriptActionsClient,
  type RuntimeScriptActionDetail,
  type ScriptActionExecutionHistoryList,
  type ScriptActionsList,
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

/** Semantic MCP server exposing every operation of the HDInsight script actions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-scriptactions-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const clusterNameSchema = z.string().min(1).describe("The name of the HDInsight cluster.");
const scriptNameSchema = z.string().min(1).describe("The name of the persisted script action.");
const scriptExecutionIdSchema = z.string().min(1).describe("The script execution id.");

const clusterKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
  })
  .strict();

const scriptActionKeySchema = clusterKeySchema
  .extend({ scriptName: scriptNameSchema })
  .strict();

const scriptExecutionKeySchema = clusterKeySchema
  .extend({ scriptExecutionId: scriptExecutionIdSchema })
  .strict();

const runtimeScriptActionSchema = z
  .object({
    applicationName: z.string().optional().describe("The application name of the script action, if any."),
    name: z.string().min(1).describe("The name of the script action."),
    parameters: z.string().optional().describe("The parameters for the script."),
    roles: z.array(z.string()).min(1).describe("The list of roles where script will be executed."),
    uri: z.string().min(1).describe("The URI to the script."),
  })
  .strict();

const executeScriptActionsSchema = clusterKeySchema
  .extend({
    persistOnSuccess: z.boolean().describe("Gets or sets if the scripts needs to be persisted."),
    scriptActions: z
      .array(runtimeScriptActionSchema)
      .optional()
      .describe("The list of run time script actions."),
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
export function createMcpTools(client: ScriptActionsClient): readonly McpTool[] {
  return [
    {
      name: "clusters_execute_script_actions",
      description: "Executes script actions on the specified HDInsight cluster.",
      method: "POST",
      path: `${CLUSTER_PATH}/executeScriptActions`,
      operationId: "Clusters_ExecuteScriptActions",
      inputSchema: executeScriptActionsSchema,
      handler: (input) =>
        run(executeScriptActionsSchema, input, async (parsed): Promise<null> => {
          await client.executeScriptActions(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            {
              persistOnSuccess: parsed.persistOnSuccess,
              scriptActions: parsed.scriptActions,
            }
          );
          return null;
        }),
    },
    {
      name: "script_actions_list_persisted",
      description: "Lists all the persisted script actions for the specified cluster.",
      method: "GET",
      path: `${CLUSTER_PATH}/scriptActions`,
      operationId: "ScriptActions_ListPersistedScripts",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<ScriptActionsList> =>
            client.listPersistedScriptActions(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName
            )
        ),
    },
    {
      name: "script_actions_delete",
      description: "Deletes a specified persisted script action of the cluster.",
      method: "DELETE",
      path: `${CLUSTER_PATH}/scriptActions/{scriptName}`,
      operationId: "ScriptActions_Delete",
      inputSchema: scriptActionKeySchema,
      handler: (input) =>
        run(scriptActionKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteScriptAction(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.scriptName
          );
          return null;
        }),
    },
    {
      name: "script_execution_history_list",
      description: "Lists all scripts' execution history for the specified cluster.",
      method: "GET",
      path: `${CLUSTER_PATH}/scriptExecutionHistory`,
      operationId: "ScriptExecutionHistory_List",
      inputSchema: clusterKeySchema,
      handler: (input) =>
        run(
          clusterKeySchema,
          input,
          async (parsed): Promise<ScriptActionExecutionHistoryList> =>
            client.listScriptExecutionHistory(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName
            )
        ),
    },
    {
      name: "script_actions_get_execution_detail",
      description: "Gets the script execution detail for the given script execution ID.",
      method: "GET",
      path: `${CLUSTER_PATH}/scriptExecutionHistory/{scriptExecutionId}`,
      operationId: "ScriptActions_GetExecutionDetail",
      inputSchema: scriptExecutionKeySchema,
      handler: (input) =>
        run(
          scriptExecutionKeySchema,
          input,
          async (parsed): Promise<RuntimeScriptActionDetail> =>
            client.getScriptExecutionDetail(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.scriptExecutionId
            )
        ),
    },
    {
      name: "script_execution_history_promote",
      description: "Promotes the specified ad-hoc script execution to a persisted script.",
      method: "POST",
      path: `${CLUSTER_PATH}/scriptExecutionHistory/{scriptExecutionId}/promote`,
      operationId: "ScriptExecutionHistory_Promote",
      inputSchema: scriptExecutionKeySchema,
      handler: (input) =>
        run(scriptExecutionKeySchema, input, async (parsed): Promise<null> => {
          await client.promoteScriptExecution(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.clusterName,
            parsed.scriptExecutionId
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ScriptActionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ScriptActionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ScriptActionsClient());
