import { z } from "zod";
import {
  ApiError,
  ApiManagementReportsClient,
  type ClientOptions,
  type ReportCollection,
  type RequestReportCollection,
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

/** Semantic MCP server exposing every operation of the reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-21";
const SERVER_VERSION = "2022-09-01-preview";

/** Resource names are restricted to the characters Azure accepts in ARM paths. */
const resourceName = (label: string, example: string, pattern: RegExp): z.ZodString =>
  z
    .string()
    .min(1)
    .max(256)
    .regex(pattern, `${label} contains unsupported characters`)
    .describe(`${label} (example: ${example})`);

const scopeShape = {
  subscriptionId: resourceName("subscriptionId", "00000000-0000-0000-0000-000000000000", /^[A-Za-z0-9][A-Za-z0-9-]*$/),
  resourceGroupName: resourceName("resourceGroupName", "rg-apim", /^[A-Za-z0-9][A-Za-z0-9._-]*$/),
  serviceName: resourceName("serviceName", "apim-contoso", /^[A-Za-z0-9][A-Za-z0-9._-]*$/),
};

const filterField = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => !/[\r\n]/.test(value), "filter must not contain line breaks")
  .describe("OData $filter expression, e.g. timestamp ge datetime'2024-01-01T00:00:00'");

const pageFields = {
  top: z.number().int().min(1).max(1000).optional().describe("$top page size"),
  skip: z.number().int().min(0).optional().describe("$skip offset"),
  orderby: z.string().min(1).max(512).optional().describe("OData $orderby expression"),
};

const reportSchema = z
  .object({ ...scopeShape, filter: filterField, ...pageFields })
  .strict();

const byTimeSchema = z
  .object({
    ...scopeShape,
    filter: filterField,
    interval: z
      .string()
      .min(2)
      .max(64)
      .regex(/^P(?=\d|T)[0-9A-Z]*$/, "interval must be an ISO 8601 duration like PT15M")
      .describe("Aggregation interval, a multiple of 15 minutes (ISO 8601 duration)"),
    ...pageFields,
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

function scopeOf(input: ReportInput): {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
} {
  return {
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

function queryOf(input: ReportInput): {
  filter: string;
  top?: number;
  skip?: number;
  orderby?: string;
} {
  return { filter: input.filter, top: input.top, skip: input.skip, orderby: input.orderby };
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

const REPORTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementReportsClient): readonly McpTool[] {
  const reportTool = (
    name: string,
    description: string,
    path: string,
    operationId: string,
    call: (input: ReportInput) => Promise<ReportCollection>
  ): McpTool<typeof reportSchema> => ({
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema: reportSchema,
    handler: (input) => run(reportSchema, input, call),
  });

  return [
    reportTool(
      "reports_list_by_api",
      "List API Management report records aggregated per API from GET .../reports/byApi.",
      `${REPORTS_BASE}/byApi`,
      "Reports_ListByApi",
      (input) => client.listReportsByApi(scopeOf(input), queryOf(input))
    ),
    reportTool(
      "reports_list_by_user",
      "List API Management report records aggregated per user from GET .../reports/byUser.",
      `${REPORTS_BASE}/byUser`,
      "Reports_ListByUser",
      (input) => client.listReportsByUser(scopeOf(input), queryOf(input))
    ),
    reportTool(
      "reports_list_by_operation",
      "List API Management report records aggregated per operation from GET .../reports/byOperation.",
      `${REPORTS_BASE}/byOperation`,
      "Reports_ListByOperation",
      (input) => client.listReportsByOperation(scopeOf(input), queryOf(input))
    ),
    reportTool(
      "reports_list_by_product",
      "List API Management report records aggregated per product from GET .../reports/byProduct.",
      `${REPORTS_BASE}/byProduct`,
      "Reports_ListByProduct",
      (input) => client.listReportsByProduct(scopeOf(input), queryOf(input))
    ),
    reportTool(
      "reports_list_by_geo",
      "List API Management report records aggregated per geography from GET .../reports/byGeo.",
      `${REPORTS_BASE}/byGeo`,
      "Reports_ListByGeo",
      (input) => client.listReportsByGeo(scopeOf(input), queryOf(input))
    ),
    reportTool(
      "reports_list_by_subscription",
      "List API Management report records aggregated per subscription from GET .../reports/bySubscription.",
      `${REPORTS_BASE}/bySubscription`,
      "Reports_ListBySubscription",
      (input) => client.listReportsBySubscription(scopeOf(input), queryOf(input))
    ),
    {
      name: "reports_list_by_time",
      description:
        "List API Management report records aggregated over a time interval from GET .../reports/byTime.",
      method: "GET",
      path: `${REPORTS_BASE}/byTime`,
      operationId: "Reports_ListByTime",
      inputSchema: byTimeSchema,
      handler: (input) =>
        run(byTimeSchema, input, (parsed: ByTimeInput): Promise<ReportCollection> =>
          client.listReportsByTime(scopeOf(parsed), { ...queryOf(parsed), interval: parsed.interval })
        ),
    },
    {
      name: "reports_list_by_request",
      description: "List API Management report records per request from GET .../reports/byRequest.",
      method: "GET",
      path: `${REPORTS_BASE}/byRequest`,
      operationId: "Reports_ListByRequest",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed: ReportInput): Promise<RequestReportCollection> =>
          client.listReportsByRequest(scopeOf(parsed), queryOf(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementReportsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementReportsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementReportsClient());

export type { ClientOptions };
