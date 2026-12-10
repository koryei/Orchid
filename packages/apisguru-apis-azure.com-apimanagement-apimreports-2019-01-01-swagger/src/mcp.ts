import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PagedResult,
  type ReportRecord,
  type RequestReportRecord,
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

/** Semantic MCP server exposing every operation of the Azure reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimreports-2019-01-01-swagger";
const SERVER_VERSION = "2019-01-01";

const REPORTS_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service.");
const filter = z
  .string()
  .min(1)
  .describe(
    "OData filter, for example timestamp ge datetime'2017-06-01T00:00:00' and timestamp le datetime'2017-06-04T00:00:00'."
  );
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");
const orderby = z.string().min(1).optional().describe("OData order by query option.");
const apiVersion = z.string().min(1).optional().describe("Version of the API to be used with the client request.");

const reportSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, filter, top, skip, orderby, apiVersion })
  .strict();

const requestReportSchema = z
  .object({ subscriptionId, resourceGroupName, serviceName, filter, top, skip, apiVersion })
  .strict();

const timeReportSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    serviceName,
    filter,
    top,
    skip,
    orderby,
    apiVersion,
    interval: z
      .string()
      .min(1)
      .describe("Aggregation interval in ISO 8601 duration format, a multiple of 15 minutes, for example PT15M."),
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

/** The SDK surface the MCP tools depend on. */
export type ReportsClient = Pick<
  OrchidClient,
  | "listByApi"
  | "listByGeo"
  | "listByOperation"
  | "listByProduct"
  | "listByRequest"
  | "listBySubscription"
  | "listByTime"
  | "listByUser"
>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ReportsClient): readonly McpTool[] {
  return [
    {
      name: "reports_list_by_api",
      description: "List analytics report records aggregated by API from GET reports/byApi.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byApi`,
      operationId: "Reports_ListByApi",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listByApi(parsed)),
    },
    {
      name: "reports_list_by_geo",
      description: "List analytics report records aggregated by geography from GET reports/byGeo.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byGeo`,
      operationId: "Reports_ListByGeo",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listByGeo(parsed)),
    },
    {
      name: "reports_list_by_operation",
      description: "List analytics report records aggregated by API operation from GET reports/byOperation.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byOperation`,
      operationId: "Reports_ListByOperation",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listByOperation(parsed)),
    },
    {
      name: "reports_list_by_product",
      description: "List analytics report records aggregated by product from GET reports/byProduct.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byProduct`,
      operationId: "Reports_ListByProduct",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listByProduct(parsed)),
    },
    {
      name: "reports_list_by_request",
      description: "List per-request analytics report records from GET reports/byRequest.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byRequest`,
      operationId: "Reports_ListByRequest",
      inputSchema: requestReportSchema,
      handler: (input) =>
        run(
          requestReportSchema,
          input,
          async (parsed): Promise<PagedResult<RequestReportRecord>> => client.listByRequest(parsed)
        ),
    },
    {
      name: "reports_list_by_subscription",
      description: "List analytics report records aggregated by subscription from GET reports/bySubscription.",
      method: "GET",
      path: `${REPORTS_PREFIX}/bySubscription`,
      operationId: "Reports_ListBySubscription",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listBySubscription(parsed)),
    },
    {
      name: "reports_list_by_time",
      description: "List analytics report records aggregated by time interval from GET reports/byTime.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byTime`,
      operationId: "Reports_ListByTime",
      inputSchema: timeReportSchema,
      handler: (input) =>
        run(timeReportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listByTime(parsed)),
    },
    {
      name: "reports_list_by_user",
      description: "List analytics report records aggregated by developer user from GET reports/byUser.",
      method: "GET",
      path: `${REPORTS_PREFIX}/byUser`,
      operationId: "Reports_ListByUser",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed): Promise<PagedResult<ReportRecord>> => client.listByUser(parsed)),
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
