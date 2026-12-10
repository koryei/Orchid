import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-17";
const SERVER_VERSION = "0.0.1";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const scopeFields = {
  subscriptionId: z.string().min(1).optional().describe("Azure subscription id; falls back to the client scope"),
  resourceGroupName: z.string().min(1).optional().describe("Resource group name; falls back to the client scope"),
  serviceName: z.string().min(1).optional().describe("API Management service name; falls back to the client scope"),
  filter: z
    .string()
    .min(1)
    .describe("Required OData filter, e.g. timestamp ge datetime'2021-01-01T00:00:00Z'"),
  top: z.number().int().positive().optional().describe("Maximum number of records to return ($top)"),
  skip: z.number().int().nonnegative().optional().describe("Number of records to skip ($skip)"),
  orderBy: z.string().min(1).optional().describe("OData order-by expression ($orderby)"),
  apiVersion: z.string().min(1).optional().describe("API version, defaults to 2021-01-01-preview"),
};

const reportSchema = z.object(scopeFields).strict();
const timeSchema = z
  .object({
    interval: z.string().min(1).describe("ISO 8601 duration, multiple of 15 minutes, e.g. PT15M"),
    ...scopeFields,
  })
  .strict();

type ReportInput = z.infer<typeof reportSchema>;
type TimeInput = z.infer<typeof timeSchema>;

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

function toQuery(input: ReportInput): {
  filter: string;
  top?: number;
  skip?: number;
  orderBy?: string;
  apiVersion?: string;
  subscriptionId?: string;
  resourceGroupName?: string;
  serviceName?: string;
} {
  return {
    filter: input.filter,
    top: input.top,
    skip: input.skip,
    orderBy: input.orderBy,
    apiVersion: input.apiVersion,
    subscriptionId: input.subscriptionId,
    resourceGroupName: input.resourceGroupName,
    serviceName: input.serviceName,
  };
}

interface ReportDescriptor {
  readonly name: string;
  readonly suffix: string;
  readonly operationId: string;
  readonly description: string;
  readonly call: (client: OrchidClient, input: ReportInput) => Promise<ReportCollection | RequestReportCollection>;
}

const REPORT_DESCRIPTORS: readonly ReportDescriptor[] = [
  {
    name: "reports_list_by_api",
    suffix: "byApi",
    operationId: "Reports_ListByApi",
    description: "Lists analytics report records aggregated by API.",
    call: (client, input) => client.reportsListByApi(toQuery(input)),
  },
  {
    name: "reports_list_by_user",
    suffix: "byUser",
    operationId: "Reports_ListByUser",
    description: "Lists analytics report records aggregated by user.",
    call: (client, input) => client.reportsListByUser(toQuery(input)),
  },
  {
    name: "reports_list_by_operation",
    suffix: "byOperation",
    operationId: "Reports_ListByOperation",
    description: "Lists analytics report records aggregated by API operation.",
    call: (client, input) => client.reportsListByOperation(toQuery(input)),
  },
  {
    name: "reports_list_by_product",
    suffix: "byProduct",
    operationId: "Reports_ListByProduct",
    description: "Lists analytics report records aggregated by product.",
    call: (client, input) => client.reportsListByProduct(toQuery(input)),
  },
  {
    name: "reports_list_by_geo",
    suffix: "byGeo",
    operationId: "Reports_ListByGeo",
    description: "Lists analytics report records aggregated by geography.",
    call: (client, input) => client.reportsListByGeo(toQuery(input)),
  },
  {
    name: "reports_list_by_subscription",
    suffix: "bySubscription",
    operationId: "Reports_ListBySubscription",
    description: "Lists analytics report records aggregated by subscription.",
    call: (client, input) => client.reportsListBySubscription(toQuery(input)),
  },
  {
    name: "reports_list_by_time",
    suffix: "byTime",
    operationId: "Reports_ListByTime",
    description: "Lists analytics report records aggregated by time interval.",
    call: (client, input) =>
      client.reportsListByTime({
        ...toQuery(input),
        interval: "PT15M",
      }),
  },
  {
    name: "reports_list_by_request",
    suffix: "byRequest",
    operationId: "Reports_ListByRequest",
    description: "Lists request-level report records (method, url, response code, timings).",
    call: (client, input) => client.reportsListByRequest(toQuery(input)),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const descriptor of REPORT_DESCRIPTORS) {
    if (descriptor.suffix === "byTime") {
      tools.push({
        name: descriptor.name,
        description: `${descriptor.description} GET ${SERVICE_PATH}/${descriptor.suffix}.`,
        method: "GET",
        path: `${SERVICE_PATH}/${descriptor.suffix}`,
        operationId: descriptor.operationId,
        inputSchema: timeSchema,
        handler: (input) =>
          run<typeof timeSchema, ReportCollection>(
            timeSchema,
            input,
            (parsed: TimeInput) =>
              client.reportsListByTime({
                ...toQuery(parsed),
                interval: parsed.interval,
              })
          ),
      });
      continue;
    }
    tools.push({
      name: descriptor.name,
      description: `${descriptor.description} GET ${SERVICE_PATH}/${descriptor.suffix}.`,
      method: "GET",
      path: `${SERVICE_PATH}/${descriptor.suffix}`,
      operationId: descriptor.operationId,
      inputSchema: reportSchema,
      handler: (input) =>
        run<typeof reportSchema, ReportCollection | RequestReportCollection>(
          reportSchema,
          input,
          (parsed: ReportInput) => descriptor.call(client, parsed)
        ),
    });
  }
  return tools;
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
