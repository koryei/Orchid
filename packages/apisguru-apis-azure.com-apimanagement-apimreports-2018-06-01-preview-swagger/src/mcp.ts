import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  REPORTS_PREFIX_PATHS,
  type ClientOptions,
  type ReportList,
  type RequestReportList,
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

/** Semantic MCP server exposing every operation of the Reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimreports-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const baseParams = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service, e.g. apimService1"),
  filter: z
    .string()
    .min(1)
    .optional()
    .describe("OData filter, e.g. timestamp ge datetime'2017-06-01T00:00:00'"),
  top: z.number().int().min(1).optional().describe("Number of records to return"),
  skip: z.number().int().min(0).optional().describe("Number of records to skip"),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Version of the API to be used with the client request"),
};

const reportSchema = z.object(baseParams).strict();

const reportByTimeSchema = z
  .object({
    ...baseParams,
    interval: z
      .string()
      .min(1)
      .describe("Aggregation interval as an ISO 8601 duration, e.g. PT15M"),
  })
  .strict();

type ReportInput = z.infer<typeof reportSchema>;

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

function reportParams(parsed: ReportInput): {
  resourceGroupName: string;
  serviceName: string;
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
} {
  return {
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
    filter: parsed.filter,
    top: parsed.top,
    skip: parsed.skip,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const paths = REPORTS_PREFIX_PATHS;
  return [
    {
      name: "reports_list_by_api",
      description:
        "Lists report records by API for an Azure API Management service (GET .../reports/byApi).",
      method: "GET",
      path: paths.byApi,
      operationId: "Reports_ListByApi",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<ReportList> => client.reportsListByApi(reportParams(parsed))),
    },
    {
      name: "reports_list_by_geo",
      description:
        "Lists report records by geography for an Azure API Management service (GET .../reports/byGeo).",
      method: "GET",
      path: paths.byGeo,
      operationId: "Reports_ListByGeo",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<ReportList> => client.reportsListByGeo(reportParams(parsed))),
    },
    {
      name: "reports_list_by_operation",
      description:
        "Lists report records by API operation for an Azure API Management service (GET .../reports/byOperation).",
      method: "GET",
      path: paths.byOperation,
      operationId: "Reports_ListByOperation",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<ReportList> =>
          client.reportsListByOperation(reportParams(parsed))
        ),
    },
    {
      name: "reports_list_by_product",
      description:
        "Lists report records by product for an Azure API Management service (GET .../reports/byProduct).",
      method: "GET",
      path: paths.byProduct,
      operationId: "Reports_ListByProduct",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<ReportList> =>
          client.reportsListByProduct(reportParams(parsed))
        ),
    },
    {
      name: "reports_list_by_request",
      description:
        "Lists report records by request for an Azure API Management service (GET .../reports/byRequest).",
      method: "GET",
      path: paths.byRequest,
      operationId: "Reports_ListByRequest",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<RequestReportList> =>
          client.reportsListByRequest(reportParams(parsed))
        ),
    },
    {
      name: "reports_list_by_subscription",
      description:
        "Lists report records by subscription for an Azure API Management service (GET .../reports/bySubscription).",
      method: "GET",
      path: paths.bySubscription,
      operationId: "Reports_ListBySubscription",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<ReportList> =>
          client.reportsListBySubscription(reportParams(parsed))
        ),
    },
    {
      name: "reports_list_by_time",
      description:
        "Lists report records aggregated by time interval for an Azure API Management service (GET .../reports/byTime).",
      method: "GET",
      path: paths.byTime,
      operationId: "Reports_ListByTime",
      inputSchema: reportByTimeSchema,
      handler: (input) =>
        run(reportByTimeSchema, input, (parsed): Promise<ReportList> =>
          client.reportsListByTime({ ...reportParams(parsed), interval: parsed.interval })
        ),
    },
    {
      name: "reports_list_by_user",
      description:
        "Lists report records by user for an Azure API Management service (GET .../reports/byUser).",
      method: "GET",
      path: paths.byUser,
      operationId: "Reports_ListByUser",
      inputSchema: reportSchema,
      handler: (input) =>
        run(reportSchema, input, (parsed): Promise<ReportList> => client.reportsListByUser(reportParams(parsed))),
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
