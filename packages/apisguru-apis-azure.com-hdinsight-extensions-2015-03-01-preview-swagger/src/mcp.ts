import { z } from "zod";
import {
  ApiError,
  HdInsightExtensionsClient,
  type ClusterMonitoringRequest,
  type ClusterMonitoringResponse,
  type Extension,
  type OperationResult,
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

/** Semantic MCP server exposing every operation of the HDInsight extensions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-extensions-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const clusterNameSchema = z.string().min(1).describe("The name of the cluster.");
const extensionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the cluster extension (for example `clustermonitoring`).");

const clusterScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  clusterName: clusterNameSchema,
};

const clusterMonitoringRequestSchema: z.ZodType<ClusterMonitoringRequest> = z
  .object({
    primaryKey: z
      .string()
      .optional()
      .describe("The Operations Management Suite (OMS) workspace key."),
    workspaceId: z
      .string()
      .optional()
      .describe("The Operations Management Suite (OMS) workspace ID."),
  })
  .strict();

const extensionSchema: z.ZodType<Extension> = z
  .object({
    primaryKey: z.string().optional().describe("The certificate for the cluster monitoring extensions."),
    workspaceId: z.string().optional().describe("The workspace ID for the cluster monitoring extension."),
  })
  .strict();

const monitoringScopeSchema = z.object(clusterScopeShape).strict();

const enableMonitoringSchema = z
  .object({
    ...clusterScopeShape,
    body: clusterMonitoringRequestSchema.describe("The Operations Management Suite (OMS) workspace parameters."),
  })
  .strict();

const extensionScopeSchema = z
  .object({
    ...clusterScopeShape,
    extensionName: extensionNameSchema,
  })
  .strict();

const createExtensionSchema = z
  .object({
    ...clusterScopeShape,
    extensionName: extensionNameSchema,
    body: extensionSchema.describe("The cluster extensions create request."),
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
export function createMcpTools(client: HdInsightExtensionsClient): readonly McpTool[] {
  return [
    {
      name: "extension_disable_monitoring",
      description: "Disables the Operations Management Suite (OMS) on the HDInsight cluster.",
      method: "DELETE",
      path: `${CLUSTER_PATH}/extensions/clustermonitoring`,
      operationId: "Extension_DisableMonitoring",
      inputSchema: monitoringScopeSchema,
      handler: (input) =>
        run(
          monitoringScopeSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.disableMonitoring(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "extension_get_monitoring_status",
      description: "Gets the status of Operations Management Suite (OMS) on the HDInsight cluster.",
      method: "GET",
      path: `${CLUSTER_PATH}/extensions/clustermonitoring`,
      operationId: "Extension_GetMonitoringStatus",
      inputSchema: monitoringScopeSchema,
      handler: (input) =>
        run(
          monitoringScopeSchema,
          input,
          async (parsed): Promise<ClusterMonitoringResponse> =>
            client.getMonitoringStatus(parsed.subscriptionId, parsed.resourceGroupName, parsed.clusterName)
        ),
    },
    {
      name: "extension_enable_monitoring",
      description: "Enables the Operations Management Suite (OMS) on the HDInsight cluster.",
      method: "PUT",
      path: `${CLUSTER_PATH}/extensions/clustermonitoring`,
      operationId: "Extension_EnableMonitoring",
      inputSchema: enableMonitoringSchema,
      handler: (input) =>
        run(
          enableMonitoringSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.enableMonitoring(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.body
            )
        ),
    },
    {
      name: "extension_delete",
      description: "Deletes the specified extension for the HDInsight cluster.",
      method: "DELETE",
      path: `${CLUSTER_PATH}/extensions/{extensionName}`,
      operationId: "Extension_Delete",
      inputSchema: extensionScopeSchema,
      handler: (input) =>
        run(
          extensionScopeSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.deleteExtension(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.extensionName
            )
        ),
    },
    {
      name: "extension_get",
      description: "Gets the extension properties for the specified HDInsight cluster extension.",
      method: "GET",
      path: `${CLUSTER_PATH}/extensions/{extensionName}`,
      operationId: "Extension_Get",
      inputSchema: extensionScopeSchema,
      handler: (input) =>
        run(
          extensionScopeSchema,
          input,
          async (parsed): Promise<Extension> =>
            client.getExtension(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.extensionName
            )
        ),
    },
    {
      name: "extension_create",
      description: "Creates an HDInsight cluster extension.",
      method: "PUT",
      path: `${CLUSTER_PATH}/extensions/{extensionName}`,
      operationId: "Extension_Create",
      inputSchema: createExtensionSchema,
      handler: (input) =>
        run(
          createExtensionSchema,
          input,
          async (parsed): Promise<OperationResult> =>
            client.createExtension(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.clusterName,
              parsed.extensionName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HdInsightExtensionsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HdInsightExtensionsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HdInsightExtensionsClient());
