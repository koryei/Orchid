import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ReportCollection,
  type ReportKind,
  type ReportParams,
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

/** Semantic MCP server exposing every operation of the Azure API Management Reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-16";
const SERVER_VERSION = "0.0.1";

const scopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id"),
  resourceGroupName: z.string().min(1).describe("Azure resource group name"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const queryShape = {
  filter: z.string().min(1).describe("OData $filter expression (required by the API)"),
  orderby: z.string().min(1).optional().describe("OData $orderby expression"),
  top: z.number().int().positive().optional().describe("Maximum number of records to return"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip"),
  apiVersion: z.string().min(1).optional().describe("API version override"),
};

function reportSchema(extra: z.ZodRawShape = {}): z.ZodObject<z.ZodRawShape> {
  return z.object({ ...scopeShape, ...queryShape, ...extra }).strict();
}

const byTimeSchema = reportSchema({
  interval: z
    .string()
    .min(1)
    .describe("ISO 8601 duration for the aggregation interval, e.g. PT15M"),
});

const REPORT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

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

interface ReportToolSpec {
  readonly name: string;
  readonly kind: ReportKind;
  readonly operationId: string;
  readonly description: string;
  readonly schema: z.ZodObject<z.ZodRawShape>;
  readonly invoke: (client: OrchidClient, params: ReportParams) => Promise<ReportCollection>;
}

const REPORT_TOOLS: readonly ReportToolSpec[] = [
  {
    name: "reports_list_by_api",
    kind: "byApi",
    operationId: "Reports_ListByApi",
    description: "Lists API Management report records aggregated by API.",
    schema: reportSchema(),
    invoke: (client, params) => client.listByApi(params),
  },
  {
    name: "reports_list_by_user",
    kind: "byUser",
    operationId: "Reports_ListByUser",
    description: "Lists API Management report records aggregated by user.",
    schema: reportSchema(),
    invoke: (client, params) => client.listByUser(params),
  },
  {
    name: "reports_list_by_operation",
    kind: "byOperation",
    operationId: "Reports_ListByOperation",
    description: "Lists API Management report records aggregated by API operation.",
    schema: reportSchema(),
    invoke: (client, params) => client.listByOperation(params),
  },
  {
    name: "reports_list_by_product",
    kind: "byProduct",
    operationId: "Reports_ListByProduct",
    description: "Lists API Management report records aggregated by product.",
    schema: reportSchema(),
    invoke: (client, params) => client.listByProduct(params),
  },
  {
    name: "reports_list_by_geo",
    kind: "byGeo",
    operationId: "Reports_ListByGeo",
    description: "Lists API Management report records aggregated by geography.",
    schema: reportSchema(),
    invoke: (client, params) => client.listByGeo(params),
  },
  {
    name: "reports_list_by_subscription",
    kind: "bySubscription",
    operationId: "Reports_ListBySubscription",
    description: "Lists API Management report records aggregated by subscription.",
    schema: reportSchema(),
    invoke: (client, params) => client.listBySubscription(params),
  },
  {
    name: "reports_list_by_time",
    kind: "byTime",
    operationId: "Reports_ListByTime",
    description: "Lists API Management report records aggregated by time interval.",
    schema: byTimeSchema,
    invoke: (client, params) => client.listByTime(params),
  },
  {
    name: "reports_list_by_request",
    kind: "byRequest",
    operationId: "Reports_ListByRequest",
    description: "Lists API Management report records aggregated by request.",
    schema: reportSchema(),
    invoke: (client, params) => client.listByRequest(params),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return REPORT_TOOLS.map((spec) => ({
    name: spec.name,
    description: `${spec.description} (GET ${REPORT_PATH}/reports/${spec.kind})`,
    method: "GET",
    path: `${REPORT_PATH}/reports/${spec.kind}`,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) =>
      run(spec.schema, input, async (parsed) => spec.invoke(client, parsed as ReportParams)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions, ReportCollection, ReportKind, ReportParams };
