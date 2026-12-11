/**
 * Semantic MCP server for the Azure API Management reports API.
 * Every tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AzureApiManagementClient,
  OrchidHttpError,
  type ReportKind,
  type ReportQuery,
} from "./client";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/reports";

/** Structured MCP tool result. */
export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<S extends z.ZodTypeAny = z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>) => Promise<McpToolResult>;
}

const baseQueryFields = {
  subscriptionId: z.string().min(1).optional(),
  resourceGroupName: z.string().min(1),
  serviceName: z.string().min(1),
  filter: z.string().min(1),
  top: z.number().int().positive().max(500).optional(),
  skip: z.number().int().nonnegative().optional(),
  orderBy: z.string().min(1).optional(),
};

const reportQuerySchema = z.object(baseQueryFields).strict();

const timeQuerySchema = z
  .object({
    ...baseQueryFields,
    interval: z
      .string()
      .regex(/^P(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+(\.\d+)?S)?)?$/, {
        message: "interval must be an ISO 8601 duration, e.g. PT15M",
      }),
  })
  .strict();

type ReportQueryInput = z.infer<typeof reportQuerySchema>;
type TimeQueryInput = z.infer<typeof timeQuerySchema>;

/** Injects a client factory so tests can point the tools at a mock server. */
export function createMcpTools(client: AzureApiManagementClient): McpTool[] {
  function toQuery(input: ReportQueryInput | TimeQueryInput): ReportQuery {
    return {
      subscriptionId: input.subscriptionId,
      resourceGroupName: input.resourceGroupName,
      serviceName: input.serviceName,
      filter: input.filter,
      top: input.top,
      skip: input.skip,
      orderBy: input.orderBy,
      interval: "interval" in input ? input.interval : undefined,
    };
  }

  async function run(kind: ReportKind, input: ReportQueryInput | TimeQueryInput): Promise<McpToolResult> {
    try {
      const data = await client.getReport(kind, toQuery(input));
      return { content: [{ type: "text", text: JSON.stringify(data ?? {}) }] };
    } catch (error) {
      const message =
        error instanceof OrchidHttpError
          ? `${error.message}: ${error.body}`
          : error instanceof Error
            ? error.message
            : "unknown error";
      return { content: [{ type: "text", text: message }], isError: true };
    }
  }

  const tools: McpTool[] = [
    {
      name: "reports_list_by_api",
      description: "Lists report records aggregated by API.",
      method: "GET",
      path: `${SERVICE_ROOT}/byApi`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("byApi", input),
    },
    {
      name: "reports_list_by_user",
      description: "Lists report records aggregated by user.",
      method: "GET",
      path: `${SERVICE_ROOT}/byUser`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("byUser", input),
    },
    {
      name: "reports_list_by_operation",
      description: "Lists report records aggregated by API operation.",
      method: "GET",
      path: `${SERVICE_ROOT}/byOperation`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("byOperation", input),
    },
    {
      name: "reports_list_by_product",
      description: "Lists report records aggregated by product.",
      method: "GET",
      path: `${SERVICE_ROOT}/byProduct`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("byProduct", input),
    },
    {
      name: "reports_list_by_geo",
      description: "Lists report records aggregated by geography.",
      method: "GET",
      path: `${SERVICE_ROOT}/byGeo`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("byGeo", input),
    },
    {
      name: "reports_list_by_subscription",
      description: "Lists report records aggregated by subscription.",
      method: "GET",
      path: `${SERVICE_ROOT}/bySubscription`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("bySubscription", input),
    },
    {
      name: "reports_list_by_time",
      description: "Lists report records aggregated by time interval (ISO 8601 duration required).",
      method: "GET",
      path: `${SERVICE_ROOT}/byTime`,
      inputSchema: timeQuerySchema,
      handler: (input: TimeQueryInput) => run("byTime", input),
    },
    {
      name: "reports_list_by_request",
      description: "Lists report records for individual requests.",
      method: "GET",
      path: `${SERVICE_ROOT}/byRequest`,
      inputSchema: reportQuerySchema,
      handler: (input: ReportQueryInput) => run("byRequest", input),
    },
  ];
  return tools;
}

/** Default tool set backed by a client built from environment defaults. */
export const MCP_TOOLS: McpTool[] = createMcpTools(new AzureApiManagementClient());

/** Looks up a tool by name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
