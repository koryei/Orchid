import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ReportCollection,
  type RequestReportCollection,
  type ServiceScope,
  type TimeReportQuery,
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

/** Semantic MCP server exposing every operation of the API Management Reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-18";
const SERVER_VERSION = "0.0.1";
const SERVICE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription id"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const reportQuerySchema = z
  .object({
    filter: z
      .string()
      .min(1)
      .describe("OData $filter expression, e.g. timestamp ge datetime'2023-01-01T00:00:00'"),
    top: z.number().int().positive().optional().describe("OData $top page size"),
    skip: z.number().int().nonnegative().optional().describe("OData $skip offset"),
    orderby: z.string().min(1).optional().describe("OData $orderby expression"),
    apiVersion: z.string().min(1).optional().describe("api-version override, defaults to 2023-03-01-preview"),
  })
  .strict();

const timeReportQuerySchema = reportQuerySchema
  .extend({
    interval: z.string().min(1).describe("ISO 8601 duration (multiple of 15 minutes), e.g. PT1H"),
  })
  .strict();

const signalSchema = z.custom<AbortSignal>().optional().describe("Optional AbortSignal for cancellation");

const baseInputSchema = z
  .object({
    scope: scopeSchema.describe("API Management service scope"),
    query: reportQuerySchema.describe("OData report query options"),
    signal: signalSchema,
  })
  .strict();

const timeInputSchema = z
  .object({
    scope: scopeSchema.describe("API Management service scope"),
    query: timeReportQuerySchema.describe("OData report query options plus a required interval"),
    signal: signalSchema,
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

type ReportExecutor = (
  client: OrchidClient,
  scope: ServiceScope,
  query: z.infer<typeof reportQuerySchema>,
  signal: AbortSignal | undefined
) => Promise<ReportCollection | RequestReportCollection>;

interface ReportToolConfig {
  readonly name: string;
  readonly description: string;
  readonly segment: string;
  readonly operationId: string;
  readonly execute: ReportExecutor;
}

const REPORT_TOOLS: readonly ReportToolConfig[] = [
  {
    name: "reports_list_by_api",
    description: "List API Management report records aggregated by API (GET .../reports/byApi).",
    segment: "byApi",
    operationId: "Reports_ListByApi",
    execute: (client, scope, query, signal) => client.listReportsByApi(scope, query, signal ? { signal } : {}),
  },
  {
    name: "reports_list_by_user",
    description: "List API Management report records aggregated by user (GET .../reports/byUser).",
    segment: "byUser",
    operationId: "Reports_ListByUser",
    execute: (client, scope, query, signal) => client.listReportsByUser(scope, query, signal ? { signal } : {}),
  },
  {
    name: "reports_list_by_operation",
    description: "List API Management report records aggregated by operation (GET .../reports/byOperation).",
    segment: "byOperation",
    operationId: "Reports_ListByOperation",
    execute: (client, scope, query, signal) => client.listReportsByOperation(scope, query, signal ? { signal } : {}),
  },
  {
    name: "reports_list_by_product",
    description: "List API Management report records aggregated by product (GET .../reports/byProduct).",
    segment: "byProduct",
    operationId: "Reports_ListByProduct",
    execute: (client, scope, query, signal) => client.listReportsByProduct(scope, query, signal ? { signal } : {}),
  },
  {
    name: "reports_list_by_geo",
    description: "List API Management report records aggregated by geography (GET .../reports/byGeo).",
    segment: "byGeo",
    operationId: "Reports_ListByGeo",
    execute: (client, scope, query, signal) => client.listReportsByGeo(scope, query, signal ? { signal } : {}),
  },
  {
    name: "reports_list_by_subscription",
    description: "List API Management report records aggregated by subscription (GET .../reports/bySubscription).",
    segment: "bySubscription",
    operationId: "Reports_ListBySubscription",
    execute: (client, scope, query, signal) => client.listReportsBySubscription(scope, query, signal ? { signal } : {}),
  },
  {
    name: "reports_list_by_time",
    description: "List API Management report records aggregated by time interval (GET .../reports/byTime).",
    segment: "byTime",
    operationId: "Reports_ListByTime",
    execute: (client, scope, query, signal) => {
      const interval = typeof query === "object" && query !== null && "interval" in query ? String(query.interval) : "";
      const timeQuery: TimeReportQuery = { ...query, interval };
      return client.listReportsByTime(scope, timeQuery, signal ? { signal } : {});
    },
  },
  {
    name: "reports_list_by_request",
    description: "List API Management request report records (GET .../reports/byRequest).",
    segment: "byRequest",
    operationId: "Reports_ListByRequest",
    execute: (client, scope, query, signal) => client.listReportsByRequest(scope, query, signal ? { signal } : {}),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return REPORT_TOOLS.map((config): McpTool => {
    const isTime = config.operationId === "Reports_ListByTime";
    const schema = isTime ? timeInputSchema : baseInputSchema;
    return {
      name: config.name,
      description: config.description,
      method: "GET",
      path: `${SERVICE_PREFIX}/${config.segment}`,
      operationId: config.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed): Promise<ReportCollection | RequestReportCollection> =>
          config.execute(client, parsed.scope, parsed.query, parsed.signal)
        ),
    };
  });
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
