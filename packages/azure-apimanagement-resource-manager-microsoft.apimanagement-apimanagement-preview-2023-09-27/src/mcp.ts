import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ReportCollection } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-27";
const SERVER_VERSION = "0.0.1";
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const pathFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service name"),
};

const queryFields = {
  filter: z.string().min(1).describe("OData filter expression, e.g. timestamp ge 2024-01-01"),
  top: z.number().int().min(1).optional().describe("Maximum number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  orderby: z.string().min(1).optional().describe("OData order-by expression"),
};

const reportSchema = z.object({ ...pathFields, ...queryFields }).strict();

const byTimeSchema = z
  .object({
    ...pathFields,
    ...queryFields,
    interval: z.string().min(1).describe("ISO 8601 duration, a multiple of 15 minutes"),
  })
  .strict();

type ReportInput = z.infer<typeof reportSchema>;
type ByTimeInput = z.infer<typeof byTimeSchema>;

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

function queryOf(parsed: ReportInput): { filter: string; top?: number; skip?: number; orderby?: string } {
  const query: { filter: string; top?: number; skip?: number; orderby?: string } = { filter: parsed.filter };
  if (parsed.top !== undefined) {
    query.top = parsed.top;
  }
  if (parsed.skip !== undefined) {
    query.skip = parsed.skip;
  }
  if (parsed.orderby !== undefined) {
    query.orderby = parsed.orderby;
  }
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const reportTool = (
    name: string,
    segment: string,
    operationId: string,
    description: string,
    execute: (parsed: ReportInput) => Promise<ReportCollection>
  ): McpTool<typeof reportSchema> => ({
    name,
    description,
    method: "GET",
    path: `${SERVICE_PREFIX}/${segment}`,
    operationId,
    inputSchema: reportSchema,
    handler: (input) => run(reportSchema, input, execute),
  });

  return [
    reportTool(
      "reports_list_by_api",
      "byApi",
      "Reports_ListByApi",
      "Lists report records by API from GET reports/byApi.",
      (parsed) =>
        client.listReportsByApi({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
    reportTool(
      "reports_list_by_user",
      "byUser",
      "Reports_ListByUser",
      "Lists report records by user from GET reports/byUser.",
      (parsed) =>
        client.listReportsByUser({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
    reportTool(
      "reports_list_by_operation",
      "byOperation",
      "Reports_ListByOperation",
      "Lists report records by API operation from GET reports/byOperation.",
      (parsed) =>
        client.listReportsByOperation({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
    reportTool(
      "reports_list_by_product",
      "byProduct",
      "Reports_ListByProduct",
      "Lists report records by product from GET reports/byProduct.",
      (parsed) =>
        client.listReportsByProduct({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
    reportTool(
      "reports_list_by_geo",
      "byGeo",
      "Reports_ListByGeo",
      "Lists report records by geography from GET reports/byGeo.",
      (parsed) =>
        client.listReportsByGeo({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
    reportTool(
      "reports_list_by_subscription",
      "bySubscription",
      "Reports_ListBySubscription",
      "Lists report records by subscription from GET reports/bySubscription.",
      (parsed) =>
        client.listReportsBySubscription({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
    {
      name: "reports_list_by_time",
      description: "Lists report records by time interval from GET reports/byTime.",
      method: "GET",
      path: `${SERVICE_PREFIX}/byTime`,
      operationId: "Reports_ListByTime",
      inputSchema: byTimeSchema,
      handler: (input) =>
        run(byTimeSchema, input, (parsed: ByTimeInput) =>
          client.listReportsByTime({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            interval: parsed.interval,
            ...queryOf(parsed),
          })
        ),
    },
    reportTool(
      "reports_list_by_request",
      "byRequest",
      "Reports_ListByRequest",
      "Lists report records by request from GET reports/byRequest.",
      (parsed) =>
        client.listReportsByRequest({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          ...queryOf(parsed),
        })
    ),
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
