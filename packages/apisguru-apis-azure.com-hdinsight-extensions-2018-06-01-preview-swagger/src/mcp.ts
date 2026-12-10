import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ClusterMonitoringRequest,
  type ClusterMonitoringResponse,
  type Extension,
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

/** Semantic MCP server exposing every operation of the HDInsight Extensions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-extensions-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const MONITORING_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/clustermonitoring";
const EXTENSION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HDInsight/clusters/{clusterName}/extensions/{extensionName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("HDInsight client API version query parameter, e.g. 2018-06-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const clusterNameSchema = z.string().min(1).describe("The name of the HDInsight cluster");

const extensionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the cluster extension, e.g. clustermonitoring");

const clusterScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const extensionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    extensionName: extensionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterMonitoringRequestSchema = z
  .object({
    primaryKey: z.string().optional().describe("The Operations Management Suite (OMS) workspace key"),
    workspaceId: z.string().optional().describe("The Operations Management Suite (OMS) workspace ID"),
  })
  .strict();

const enableMonitoringSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
    body: clusterMonitoringRequestSchema.describe("The Operations Management Suite (OMS) workspace parameters"),
  })
  .strict();

const extensionBodySchema = z
  .object({
    primaryKey: z.string().optional().describe("The certificate for the cluster monitoring extensions"),
    workspaceId: z.string().optional().describe("The workspace ID for the cluster monitoring extension"),
  })
  .strict();

const createExtensionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    extensionName: extensionNameSchema,
    apiVersion: apiVersionSchema,
    body: extensionBodySchema.describe("The cluster extensions create request"),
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
      name: "extensions_get_monitoring_status",
      description:
        "Gets the status of the Operations Management Suite (OMS) on the HDInsight cluster from GET " +
        `${MONITORING_PATH}.`,
      method: "GET",
      path: MONITORING_PATH,
      operationId: "Extensions_GetMonitoringStatus",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(
          clusterScopeSchema,
          input,
          async (parsed): Promise<ClusterMonitoringResponse> =>
            client.extensionsGetMonitoringStatus({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "extensions_enable_monitoring",
      description:
        "Enables the Operations Management Suite (OMS) on the HDInsight cluster via PUT " +
        `${MONITORING_PATH}.`,
      method: "PUT",
      path: MONITORING_PATH,
      operationId: "Extensions_EnableMonitoring",
      inputSchema: enableMonitoringSchema,
      handler: (input) =>
        run(enableMonitoringSchema, input, async (parsed): Promise<void> => {
          const body: ClusterMonitoringRequest = {
            primaryKey: parsed.body.primaryKey,
            workspaceId: parsed.body.workspaceId,
          };
          await client.extensionsEnableMonitoring({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "extensions_disable_monitoring",
      description:
        "Disables the Operations Management Suite (OMS) on the HDInsight cluster via DELETE " +
        `${MONITORING_PATH}.`,
      method: "DELETE",
      path: MONITORING_PATH,
      operationId: "Extensions_DisableMonitoring",
      inputSchema: clusterScopeSchema,
      handler: (input) =>
        run(clusterScopeSchema, input, async (parsed): Promise<void> => {
          await client.extensionsDisableMonitoring({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "extensions_get",
      description:
        "Gets the extension properties for the specified HDInsight cluster extension from GET " +
        `${EXTENSION_PATH}.`,
      method: "GET",
      path: EXTENSION_PATH,
      operationId: "Extensions_Get",
      inputSchema: extensionScopeSchema,
      handler: (input) =>
        run(
          extensionScopeSchema,
          input,
          async (parsed): Promise<Extension> =>
            client.extensionsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              extensionName: parsed.extensionName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "extensions_create",
      description: `Creates an HDInsight cluster extension via PUT ${EXTENSION_PATH}.`,
      method: "PUT",
      path: EXTENSION_PATH,
      operationId: "Extensions_Create",
      inputSchema: createExtensionSchema,
      handler: (input) =>
        run(
          createExtensionSchema,
          input,
          async (parsed): Promise<Extension | undefined> =>
            client.extensionsCreate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
              extensionName: parsed.extensionName,
              apiVersion: parsed.apiVersion,
              body: { primaryKey: parsed.body.primaryKey, workspaceId: parsed.body.workspaceId },
            })
        ),
    },
    {
      name: "extensions_delete",
      description: `Deletes the specified extension for the HDInsight cluster via DELETE ${EXTENSION_PATH}.`,
      method: "DELETE",
      path: EXTENSION_PATH,
      operationId: "Extensions_Delete",
      inputSchema: extensionScopeSchema,
      handler: (input) =>
        run(extensionScopeSchema, input, async (parsed): Promise<void> => {
          await client.extensionsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            clusterName: parsed.clusterName,
            extensionName: parsed.extensionName,
            apiVersion: parsed.apiVersion,
          });
        }),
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
