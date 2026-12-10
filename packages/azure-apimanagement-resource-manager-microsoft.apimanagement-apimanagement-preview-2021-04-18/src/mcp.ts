import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ReportCollection,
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

/** Semantic MCP server exposing every operation of the API Management reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-18";
const SERVER_VERSION = "2021-04-01-preview";
const REPORTS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const pathFields = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id (falls back to client default)"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group (falls back to client default)"),
  serviceName: z.string().min(1).optional().describe("API Management service name (falls back to client default)"),
  apiVersion: z.string().min(1).optional().describe("ARM api-version, defaults to 2021-04-01-preview"),
};

const queryFields = {
  filter: z.string().min(1).describe("OData $filter expression, required by the reports service"),
  top: z.number().int().nonnegative().optional().describe("OData $top page size"),
  skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
  orderby: z.string().min(1).optional().describe("OData $orderby expression"),
};

const reportSchema = z.object({ ...pathFields, ...queryFields }).strict();

const timeReportSchema = z
  .object({
    ...pathFields,
    ...queryFields,
    interval: z.string().min(1).describe("Aggregation interval as ISO 8601 duration, e.g. PT15M"),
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

interface ReportArgs {
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
  apiVersion?: string;
  filter: string;
  top?: number;
  skip?: number;
  orderby?: string;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "reports_list_by_api",
      description: "List API Management report records aggregated by API (Reports_ListByApi).",
      method: "GET",
      path: `${REPORTS_BASE}/byApi`,
      operationId: "Reports_ListByApi",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsByApi(parsed)
        ),
    },
    {
      name: "reports_list_by_user",
      description: "List API Management report records aggregated by user (Reports_ListByUser).",
      method: "GET",
      path: `${REPORTS_BASE}/byUser`,
      operationId: "Reports_ListByUser",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsByUser(parsed)
        ),
    },
    {
      name: "reports_list_by_operation",
      description: "List API Management report records aggregated by operation (Reports_ListByOperation).",
      method: "GET",
      path: `${REPORTS_BASE}/byOperation`,
      operationId: "Reports_ListByOperation",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsByOperation(parsed)
        ),
    },
    {
      name: "reports_list_by_product",
      description: "List API Management report records aggregated by product (Reports_ListByProduct).",
      method: "GET",
      path: `${REPORTS_BASE}/byProduct`,
      operationId: "Reports_ListByProduct",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsByProduct(parsed)
        ),
    },
    {
      name: "reports_list_by_geo",
      description: "List API Management report records aggregated by geography (Reports_ListByGeo).",
      method: "GET",
      path: `${REPORTS_BASE}/byGeo`,
      operationId: "Reports_ListByGeo",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsByGeo(parsed)
        ),
    },
    {
      name: "reports_list_by_subscription",
      description: "List API Management report records aggregated by subscription (Reports_ListBySubscription).",
      method: "GET",
      path: `${REPORTS_BASE}/bySubscription`,
      operationId: "Reports_ListBySubscription",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsBySubscription(parsed)
        ),
    },
    {
      name: "reports_list_by_time",
      description: "List API Management report records aggregated by time interval (Reports_ListByTime).",
      method: "GET",
      path: `${REPORTS_BASE}/byTime`,
      operationId: "Reports_ListByTime",
      inputSchema: timeReportSchema,
      handler: (input) =>
        run(timeReportSchema, input, async (parsed: ReportArgs & { interval: string }): Promise<ReportCollection> =>
          client.reportsByTime(parsed)
        ),
    },
    {
      name: "reports_list_by_request",
      description: "List API Management report records aggregated by request (Reports_ListByRequest).",
      method: "GET",
      path: `${REPORTS_BASE}/byRequest`,
      operationId: "Reports_ListByRequest",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, async (parsed: ReportArgs): Promise<ReportCollection> =>
          client.reportsByRequest(parsed)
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

export type { ClientOptions, ReportCollection };
