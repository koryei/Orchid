import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type RuntimeScriptAction,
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

/** Semantic MCP server exposing every operation of the HDInsight script actions RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-scriptactions-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.HDInsight/clusters/{clusterName}";

const EXECUTE_PATH = `${CLUSTER_PREFIX}/executeScriptActions`;
const SCRIPT_ACTIONS_PATH = `${CLUSTER_PREFIX}/scriptActions`;
const SCRIPT_ACTION_PATH = `${CLUSTER_PREFIX}/scriptActions/{scriptName}`;
const HISTORY_PATH = `${CLUSTER_PREFIX}/scriptExecutionHistory`;
const HISTORY_DETAIL_PATH = `${CLUSTER_PREFIX}/scriptExecutionHistory/{scriptExecutionId}`;
const PROMOTE_PATH = `${CLUSTER_PREFIX}/scriptExecutionHistory/{scriptExecutionId}/promote`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The HDInsight client API version query parameter, e.g. 2018-06-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription. " +
      "The subscription ID forms part of the URI for every service call."
  );

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const clusterNameSchema = z.string().min(1).describe("The name of the cluster.");

const scriptNameSchema = z.string().min(1).describe("The name of the script.");

const scriptExecutionIdSchema = z
  .string()
  .min(1)
  .describe("The script execution Id, e.g. 391145124054712");

const clusterObjectShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  clusterName: clusterNameSchema,
  apiVersion: apiVersionSchema,
};

const runtimeScriptActionSchema = z
  .object({
    applicationName: z.string().optional().describe("The application name of the script action, if any."),
    name: z.string().min(1).describe("The name of the script action."),
    parameters: z.string().optional().describe("The parameters for the script."),
    roles: z.array(z.string()).min(1).describe("The list of roles where script will be executed."),
    uri: z.string().min(1).describe("The URI to the script."),
  })
  .strict();

const executeScriptActionsSchema = z
  .object({
    ...clusterObjectShape,
    persistOnSuccess: z.boolean().describe("Gets or sets if the scripts needs to be persisted."),
    scriptActions: z
      .array(runtimeScriptActionSchema)
      .optional()
      .describe("The list of run time script actions."),
  })
  .strict();

const listByClusterSchema = z.object({ ...clusterObjectShape }).strict();

const deleteScriptActionSchema = z
  .object({
    ...clusterObjectShape,
    scriptName: scriptNameSchema,
  })
  .strict();

const historyDetailSchema = z
  .object({
    ...clusterObjectShape,
    scriptExecutionId: scriptExecutionIdSchema,
  })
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
      name: "clusters_execute_script_actions",
      description:
        "Executes script actions on the specified HDInsight cluster via POST " + `${EXECUTE_PATH}.`,
      method: "POST",
      path: EXECUTE_PATH,
      operationId: "Clusters_ExecuteScriptActions",
      inputSchema: executeScriptActionsSchema,
      handler: (input) =>
        run(executeScriptActionsSchema, input, async (parsed): Promise<void> =>
          client.executeScriptActions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            persistOnSuccess: parsed.persistOnSuccess,
            scriptActions: parsed.scriptActions as readonly RuntimeScriptAction[] | undefined,
          })
        ),
    },
    {
      name: "script_actions_list_by_cluster",
      description:
        "Lists all the persisted script actions for the specified cluster via GET " +
        `${SCRIPT_ACTIONS_PATH}.`,
      method: "GET",
      path: SCRIPT_ACTIONS_PATH,
      operationId: "ScriptActions_ListByCluster",
      inputSchema: listByClusterSchema,
      handler: (input) =>
        run(listByClusterSchema, input, async (parsed): Promise<ScriptActionsList> =>
          client.scriptActionsListByCluster({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "script_actions_delete",
      description:
        "Deletes a specified persisted script action of the cluster via DELETE " +
        `${SCRIPT_ACTION_PATH}.`,
      method: "DELETE",
      path: SCRIPT_ACTION_PATH,
      operationId: "ScriptActions_Delete",
      inputSchema: deleteScriptActionSchema,
      handler: (input) =>
        run(deleteScriptActionSchema, input, async (parsed): Promise<void> =>
          client.scriptActionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            scriptName: parsed.scriptName,
          })
        ),
    },
    {
      name: "script_execution_history_list_by_cluster",
      description:
        "Lists all scripts' execution history for the specified cluster via GET " + `${HISTORY_PATH}.`,
      method: "GET",
      path: HISTORY_PATH,
      operationId: "ScriptExecutionHistory_ListByCluster",
      inputSchema: listByClusterSchema,
      handler: (input) =>
        run(listByClusterSchema, input, async (parsed): Promise<ScriptActionExecutionHistoryList> =>
          client.scriptExecutionHistoryListByCluster({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "script_actions_get_execution_detail",
      description:
        "Gets the script execution detail for the given script execution ID via GET " +
        `${HISTORY_DETAIL_PATH}.`,
      method: "GET",
      path: HISTORY_DETAIL_PATH,
      operationId: "ScriptActions_GetExecutionDetail",
      inputSchema: historyDetailSchema,
      handler: (input) =>
        run(historyDetailSchema, input, async (parsed): Promise<RuntimeScriptActionDetail> =>
          client.scriptActionsGetExecutionDetail({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            scriptExecutionId: parsed.scriptExecutionId,
          })
        ),
    },
    {
      name: "script_execution_history_promote",
      description:
        "Promotes the specified ad-hoc script execution to a persisted script via POST " +
        `${PROMOTE_PATH}.`,
      method: "POST",
      path: PROMOTE_PATH,
      operationId: "ScriptExecutionHistory_Promote",
      inputSchema: historyDetailSchema,
      handler: (input) =>
        run(historyDetailSchema, input, async (parsed): Promise<void> =>
          client.scriptExecutionHistoryPromote({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            scriptExecutionId: parsed.scriptExecutionId,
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
