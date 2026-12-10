import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type MetricDefinitionList,
  type MetricList,
  type TableService,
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

/** Semantic MCP server exposing every operation of the table services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-tableservices-2015-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Storage.Admin/farms/{farmId}/tableservices/{serviceType}";

const subscriptionIdSchema = z.string().min(1).describe("Subscription Id.");
const resourceGroupNameSchema = z.string().min(1).describe("Resource group name.");
const farmIdSchema = z.string().min(1).describe("Farm Id.");
const serviceTypeSchema = z.enum(["default"]).describe("The service type.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("REST Api Version query parameter, e.g. 2015-12-01-preview");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    farmId: farmIdSchema,
    serviceType: serviceTypeSchema,
    apiVersion: apiVersionSchema,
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
      name: "table_services_get",
      description: `Returns the table service. GET ${SERVICE_PATH}`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "TableServices_Get",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<TableService> =>
          client.tableServicesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            serviceType: parsed.serviceType,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "table_services_list_metric_definitions",
      description: `Returns a list of metric definitions for table service. GET ${SERVICE_PATH}/metricdefinitions`,
      method: "GET",
      path: `${SERVICE_PATH}/metricdefinitions`,
      operationId: "TableServices_ListMetricDefinitions",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<MetricDefinitionList> =>
          client.tableServicesListMetricDefinitions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            farmId: parsed.farmId,
            serviceType: parsed.serviceType,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "table_services_list_metrics",
      description: `Returns a list of metrics for table service. GET ${SERVICE_PATH}/metrics`,
      method: "GET",
      path: `${SERVICE_PATH}/metrics`,
      operationId: "TableServices_ListMetrics",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed): Promise<MetricList> =>
          client.tableServicesListMetrics({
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

export { scopeSchema };
