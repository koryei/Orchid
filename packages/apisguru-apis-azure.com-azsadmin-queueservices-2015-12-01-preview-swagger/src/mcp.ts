import { z } from "zod";
import {
  QUEUE_SERVICE_METRIC_DEFINITIONS_PATH,
  QUEUE_SERVICE_METRICS_PATH,
  QUEUE_SERVICE_PATH,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MetricDefinitionList,
  type MetricList,
  type QueueService,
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

/** Semantic MCP server exposing every operation of the queue services provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-queueservices-2015-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const serviceParams = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription Id, for example 9ad61516-995c-4873-a21f-7e44904f0ed2"),
  resourceGroupName: z.string().min(1).describe("Resource group name, for example System.local"),
  farmId: z.string().min(1).describe("Farm Id, for example 3cf03497-c44a-4e51-a56f-3987d88c70af"),
  serviceType: z.enum(["default"]).optional().describe("The service type, defaults to default"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("REST Api Version, defaults to 2015-12-01-preview"),
};

const queueServicesGetSchema = z.object(serviceParams).strict();
const queueServicesListMetricDefinitionsSchema = z.object(serviceParams).strict();
const queueServicesListMetricsSchema = z.object(serviceParams).strict();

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      name: "queue_services_get",
      description:
        "Returns the queue service of a Storage Admin farm " + `from GET ${QUEUE_SERVICE_PATH}.`,
      method: "GET",
      path: QUEUE_SERVICE_PATH,
      operationId: "QueueServices_Get",
      inputSchema: queueServicesGetSchema,
      handler: (input) =>
        run(queueServicesGetSchema, input, (parsed): Promise<QueueService> =>
          client.queueServicesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            serviceType: parsed.serviceType,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "queue_services_list_metric_definitions",
      description:
        "Returns the list of metric definitions for the queue service " +
        `from GET ${QUEUE_SERVICE_METRIC_DEFINITIONS_PATH}.`,
      method: "GET",
      path: QUEUE_SERVICE_METRIC_DEFINITIONS_PATH,
      operationId: "QueueServices_ListMetricDefinitions",
      inputSchema: queueServicesListMetricDefinitionsSchema,
      handler: (input) =>
        run(
          queueServicesListMetricDefinitionsSchema,
          input,
          (parsed): Promise<MetricDefinitionList> =>
            client.queueServicesListMetricDefinitions({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              farmId: parsed.farmId,
              serviceType: parsed.serviceType,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "queue_services_list_metrics",
      description:
        "Returns a list of metrics for the queue service " + `from GET ${QUEUE_SERVICE_METRICS_PATH}.`,
      method: "GET",
      path: QUEUE_SERVICE_METRICS_PATH,
      operationId: "QueueServices_ListMetrics",
      inputSchema: queueServicesListMetricsSchema,
      handler: (input) =>
        run(queueServicesListMetricsSchema, input, (parsed): Promise<MetricList> =>
          client.queueServicesListMetrics({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            serviceType: parsed.serviceType,
            apiVersion: parsed.apiVersion,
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
