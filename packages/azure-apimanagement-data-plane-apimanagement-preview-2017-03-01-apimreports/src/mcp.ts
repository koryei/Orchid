import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimreports";
const SERVER_VERSION = "0.0.1";
const INTERVAL_PATTERN = /^P(?=\d|T\d)(?:\d+Y)?(?:\d+M)?(?:\d+D)?(?:T(?:\d+H)?(?:\d+M)?(?:\d+(?:\.\d+)?S)?)?$/;

const filter = z
  .string()
  .min(1)
  .describe(
    "The filter to apply on the operation, e.g. timestamp ge datetime'2017-06-01T00:00:00' and timestamp le datetime'2017-06-04T00:00:00'."
  );
const optionalFilter = z
  .string()
  .min(1)
  .optional()
  .describe("The filter to apply on the operation (OData expression).");
const top = z.number().int().min(1).optional().describe("Number of records to return.");
const skip = z.number().int().min(0).optional().describe("Number of records to skip.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request.");
const interval = z
  .string()
  .min(1)
  .regex(INTERVAL_PATTERN)
  .describe(
    "By time interval. Interval must be multiple of 15 minutes and may not be zero. The value should be in ISO 8601 format."
  );

const filteredSchema = z.object({ filter, top, skip, apiVersion }).strict();
const unfilteredSchema = z.object({ filter: optionalFilter, top, skip, apiVersion }).strict();
const byTimeSchema = z.object({ filter: optionalFilter, top, skip, interval, apiVersion }).strict();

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
    const output = await execute(parsed);
    return textResult(output === undefined ? { status: "ok" } : output);
  } catch (error) {
    return errorResult(error);
  }
}

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "reports_list_by_api",
      description: "Lists report records aggregated by API.",
      ...endpoint("Reports_ListByApi"),
      operationId: "Reports_ListByApi",
      inputSchema: filteredSchema,
      handler: (input) =>
        run(filteredSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listByApi(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_user",
      description: "Lists report records aggregated by user.",
      ...endpoint("Reports_ListByUser"),
      operationId: "Reports_ListByUser",
      inputSchema: filteredSchema,
      handler: (input) =>
        run(filteredSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listByUser(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_operation",
      description: "Lists report records aggregated by API operation.",
      ...endpoint("Reports_ListByOperation"),
      operationId: "Reports_ListByOperation",
      inputSchema: filteredSchema,
      handler: (input) =>
        run(filteredSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listByOperation(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_product",
      description: "Lists report records aggregated by product.",
      ...endpoint("Reports_ListByProduct"),
      operationId: "Reports_ListByProduct",
      inputSchema: filteredSchema,
      handler: (input) =>
        run(filteredSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listByProduct(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_geo",
      description: "Lists report records aggregated by geography.",
      ...endpoint("Reports_ListByGeo"),
      operationId: "Reports_ListByGeo",
      inputSchema: unfilteredSchema,
      handler: (input) =>
        run(unfilteredSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listByGeo(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_subscription",
      description: "Lists report records aggregated by subscription.",
      ...endpoint("Reports_ListBySubscription"),
      operationId: "Reports_ListBySubscription",
      inputSchema: unfilteredSchema,
      handler: (input) =>
        run(unfilteredSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listBySubscription(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "reports_list_by_time",
      description: "Lists report records aggregated in time buckets of the requested interval.",
      ...endpoint("Reports_ListByTime"),
      operationId: "Reports_ListByTime",
      inputSchema: byTimeSchema,
      handler: (input) =>
        run(byTimeSchema, input, async (parsed): Promise<ReportCollection> =>
          client.listByTime(
            { filter: parsed.filter, top: parsed.top, skip: parsed.skip, interval: parsed.interval },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "reports_list_by_request",
      description: "Lists individual request report records.",
      ...endpoint("Reports_ListByRequest"),
      operationId: "Reports_ListByRequest",
      inputSchema: filteredSchema,
      handler: (input) =>
        run(filteredSchema, input, async (parsed): Promise<RequestReportCollection> =>
          client.listByRequest(parsed, { apiVersion: parsed.apiVersion })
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

export type { ClientOptions, ReportCollection, RequestReportCollection };
