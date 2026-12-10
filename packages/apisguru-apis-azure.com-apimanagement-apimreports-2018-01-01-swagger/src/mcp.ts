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

/** Semantic MCP server exposing every operation of the Reports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimreports-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const BY_API_PATH = `${SERVICE_PATH}/reports/byApi`;
const BY_GEO_PATH = `${SERVICE_PATH}/reports/byGeo`;
const BY_OPERATION_PATH = `${SERVICE_PATH}/reports/byOperation`;
const BY_PRODUCT_PATH = `${SERVICE_PATH}/reports/byProduct`;
const BY_REQUEST_PATH = `${SERVICE_PATH}/reports/byRequest`;
const BY_SUBSCRIPTION_PATH = `${SERVICE_PATH}/reports/bySubscription`;
const BY_TIME_PATH = `${SERVICE_PATH}/reports/byTime`;
const BY_USER_PATH = `${SERVICE_PATH}/reports/byUser`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2018-01-01");

const filterSchema = z
  .string()
  .min(1)
  .describe(
    "OData filter, e.g. timestamp ge datetime'2017-06-01T00:00:00' and timestamp le datetime'2017-06-04T00:00:00'"
  );

const optionalFilterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Optional OData filter applied to the report records");

const topSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Number of records to return");

const skipSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Number of records to skip");

const scopeShape = {
  resourceGroupName: z.string().min(1).describe("The name of the resource group, e.g. rg1"),
  serviceName: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
    .describe("The name of the API Management service, e.g. apimService1"),
  apiVersion: apiVersionSchema,
};

const pagingShape = {
  top: topSchema,
  skip: skipSchema,
};

const filteredReportSchema = z
  .object({ ...scopeShape, filter: filterSchema, ...pagingShape })
  .strict();

const plainReportSchema = z
  .object({ ...scopeShape, filter: optionalFilterSchema, ...pagingShape })
  .strict();

const byTimeReportSchema = z
  .object({
    ...scopeShape,
    filter: optionalFilterSchema,
    ...pagingShape,
    interval: z
      .string()
      .min(1)
      .describe(
        "By time interval, multiple of 15 minutes and non-zero, in ISO 8601 duration format, e.g. PT15M"
      ),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "reports_list_by_api",
      description:
        "Lists report records aggregated by API (GET .../reports/byApi). Requires an OData $filter with a timestamp range.",
      method: "GET",
      path: BY_API_PATH,
      operationId: "Reports_ListByApi",
      inputSchema: filteredReportSchema,
      handler: (input) =>
        run(
          filteredReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListByApi({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_geo",
      description:
        "Lists report records aggregated by geography (GET .../reports/byGeo), including country, region and zip.",
      method: "GET",
      path: BY_GEO_PATH,
      operationId: "Reports_ListByGeo",
      inputSchema: plainReportSchema,
      handler: (input) =>
        run(
          plainReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListByGeo({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_operation",
      description:
        "Lists report records aggregated by API operation (GET .../reports/byOperation). Requires an OData $filter with a timestamp range.",
      method: "GET",
      path: BY_OPERATION_PATH,
      operationId: "Reports_ListByOperation",
      inputSchema: filteredReportSchema,
      handler: (input) =>
        run(
          filteredReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListByOperation({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_product",
      description:
        "Lists report records aggregated by product (GET .../reports/byProduct). Requires an OData $filter with a timestamp range.",
      method: "GET",
      path: BY_PRODUCT_PATH,
      operationId: "Reports_ListByProduct",
      inputSchema: filteredReportSchema,
      handler: (input) =>
        run(
          filteredReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListByProduct({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_request",
      description:
        "Lists per-request report records (GET .../reports/byRequest) with gateway, backend, cache and timing details. Requires an OData $filter.",
      method: "GET",
      path: BY_REQUEST_PATH,
      operationId: "Reports_ListByRequest",
      inputSchema: filteredReportSchema,
      handler: (input) =>
        run(
          filteredReportSchema,
          input,
          async (parsed): Promise<RequestReportCollection> =>
            client.reportsListByRequest({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_subscription",
      description:
        "Lists report records aggregated by subscription (GET .../reports/bySubscription).",
      method: "GET",
      path: BY_SUBSCRIPTION_PATH,
      operationId: "Reports_ListBySubscription",
      inputSchema: plainReportSchema,
      handler: (input) =>
        run(
          plainReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListBySubscription({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_time",
      description:
        "Lists report records aggregated by time interval (GET .../reports/byTime). Requires an ISO 8601 interval such as PT15M.",
      method: "GET",
      path: BY_TIME_PATH,
      operationId: "Reports_ListByTime",
      inputSchema: byTimeReportSchema,
      handler: (input) =>
        run(
          byTimeReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListByTime({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              interval: parsed.interval,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "reports_list_by_user",
      description:
        "Lists report records aggregated by user (GET .../reports/byUser). Requires an OData $filter with a timestamp range.",
      method: "GET",
      path: BY_USER_PATH,
      operationId: "Reports_ListByUser",
      inputSchema: filteredReportSchema,
      handler: (input) =>
        run(
          filteredReportSchema,
          input,
          async (parsed): Promise<ReportCollection> =>
            client.reportsListByUser({
              resourceGroupName: parsed.resourceGroupName,
              serviceName: parsed.serviceName,
              filter: parsed.filter,
              top: parsed.top,
              skip: parsed.skip,
              apiVersion: parsed.apiVersion,
            })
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

export type { ClientOptions };
