import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ReportByTimeParams, type ReportParams } from "./client";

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

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-19";
const SERVER_VERSION = "0.0.1";

const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const reportShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group owning the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
  filter: z.string().min(1).describe("OData $filter expression, e.g. timestamp ge datetime'2024-01-01'"),
  top: z.number().int().nonnegative().optional().describe("Maximum number of records to return ($top)"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
  orderBy: z.string().min(1).optional().describe("OData $orderby expression"),
  apiVersion: z.string().min(1).optional().describe("API version query parameter"),
};

const reportSchema = z.object(reportShape).strict();

const reportByTimeSchema = z
  .object({
    ...reportShape,
    interval: z
      .string()
      .min(1)
      .describe("ISO 8601 duration, a multiple of 15 minutes and non-zero, e.g. PT15M"),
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

function toReportParams(parsed: z.infer<typeof reportSchema>): ReportParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    orderBy: parsed.orderBy,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "reports_list_by_api",
      description: "Lists Azure API Management report records aggregated by API (GET .../reports/byApi).",
      method: "GET",
      path: `${SERVICE_PREFIX}/byApi`,
      operationId: "Reports_ListByApi",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, async (parsed) => client.listReportsByApi(toReportParams(parsed))),
    },
    {
      name: "reports_list_by_user",
      description: "Lists Azure API Management report records aggregated by user (GET .../reports/byUser).",
      method: "GET",
      path: `${SERVICE_PREFIX}/byUser`,
      operationId: "Reports_ListByUser",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, async (parsed) => client.listReportsByUser(toReportParams(parsed))),
    },
    {
      name: "reports_list_by_operation",
      description: "Lists Azure API Management report records aggregated by operation (GET .../reports/byOperation).",
      method: "GET",
      path: `${SERVICE_PREFIX}/byOperation`,
      operationId: "Reports_ListByOperation",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed) => client.listReportsByOperation(toReportParams(parsed))),
    },
    {
      name: "reports_list_by_product",
      description: "Lists Azure API Management report records aggregated by product (GET .../reports/byProduct).",
      method: "GET",
      path: `${SERVICE_PREFIX}/byProduct`,
      operationId: "Reports_ListByProduct",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed) => client.listReportsByProduct(toReportParams(parsed))),
    },
    {
      name: "reports_list_by_geo",
      description: "Lists Azure API Management report records aggregated by geography (GET .../reports/byGeo).",
      method: "GET",
      path: `${SERVICE_PREFIX}/byGeo`,
      operationId: "Reports_ListByGeo",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, async (parsed) => client.listReportsByGeo(toReportParams(parsed))),
    },
    {
      name: "reports_list_by_subscription",
      description:
        "Lists Azure API Management report records aggregated by subscription (GET .../reports/bySubscription).",
      method: "GET",
      path: `${SERVICE_PREFIX}/bySubscription`,
      operationId: "Reports_ListBySubscription",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed) => client.listReportsBySubscription(toReportParams(parsed))),
    },
    {
      name: "reports_list_by_time",
      description:
        "Lists Azure API Management report records grouped by time interval (GET .../reports/byTime); requires interval.",
      method: "GET",
      path: `${SERVICE_PREFIX}/byTime`,
      operationId: "Reports_ListByTime",
      inputSchema: reportByTimeSchema,
      handler: (input) =>
        run(reportByTimeSchema, input, async (parsed) => {
          const params: ReportByTimeParams = { ...toReportParams(parsed), interval: parsed.interval };
          return client.listReportsByTime(params);
        }),
    },
    {
      name: "reports_list_by_request",
      description: "Lists Azure API Management report records aggregated by request (GET .../reports/byRequest).",
      method: "GET",
      path: `${SERVICE_PREFIX}/byRequest`,
      operationId: "Reports_ListByRequest",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed) => client.listReportsByRequest(toReportParams(parsed))),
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

export type { ClientOptions };
