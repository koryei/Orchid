import { z } from "zod";
import {
  ApiError,
  GmailPostmasterToolsClient,
  type ClientOptions,
  type ListDomainsResponse,
  type ListTrafficStatsResponse,
  type TrafficStats,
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

/** Semantic MCP server exposing every operation of the Gmail Postmaster Tools API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gmailpostmastertools-v1-openapi";
const SERVER_VERSION = "v1";

/**
 * Resource name segment: Google resource names are slash separated
 * (`domains/example.com/trafficStats/20160807`) and never contain CRLF,
 * backslashes or dot-dot segments.
 */
const resourceName = (label: string, example: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(/^[^\\\r\n]+$/, `${label} must not contain backslashes or line breaks`)
    .refine(
      (value) => value.split("/").every((part) => part.length > 0 && part !== "." && part !== ".."),
      { message: `${label} must not contain empty, "." or ".." segments` }
    )
    .describe(`${label} (example: ${example})`);

const pageSizeSchema = z.number().int().positive().max(1000).optional();
const pageTokenSchema = z.string().min(1).optional();

interface DateFilterShape {
  readonly year?: number;
  readonly month?: number;
  readonly day?: number;
}

const dateFilterSchema = (label: string): z.ZodType<DateFilterShape> =>
  z
    .object({
      year: z.number().int().min(0).max(9999).optional(),
      month: z.number().int().min(0).max(12).optional(),
      day: z.number().int().min(0).max(31).optional(),
    })
    .strict()
    .describe(`${label} date filter (year, month, day)`);

const listDomainsSchema = z
  .object({ pageSize: pageSizeSchema, pageToken: pageTokenSchema })
  .strict()
  .describe("Query parameters for domains.list");

const getTrafficStatsSchema = z
  .object({ name: resourceName("name", "domains/example.com/trafficStats/20160807") })
  .strict()
  .describe("Path parameters for domains.trafficStats.get");

const listTrafficStatsSchema = z
  .object({
    parent: resourceName("parent", "domains/example.com"),
    startDate: dateFilterSchema("startDate").optional(),
    endDate: dateFilterSchema("endDate").optional(),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
  })
  .strict()
  .describe("Path and query parameters for domains.trafficStats.list");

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GmailPostmasterToolsClient): readonly McpTool[] {
  return [
    {
      name: "list_domains",
      description:
        "List the domains registered by the client, with optional pagination, via GET /v1/domains.",
      method: "GET",
      path: "/v1/domains",
      operationId: "gmailpostmastertools.domains.list",
      inputSchema: listDomainsSchema,
      handler: (input) =>
        run(
          listDomainsSchema,
          input,
          async (parsed): Promise<ListDomainsResponse> =>
            client.listDomains({
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "get_traffic_stats",
      description:
        "Get traffic statistics for a domain on a specific date from GET /v1/{name}, where name is a resource name such as domains/example.com/trafficStats/20160807.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "gmailpostmastertools.domains.trafficStats.get",
      inputSchema: getTrafficStatsSchema,
      handler: (input) =>
        run(
          getTrafficStatsSchema,
          input,
          async (parsed): Promise<TrafficStats> => client.getTrafficStats(parsed.name)
        ),
    },
    {
      name: "list_traffic_stats",
      description:
        "List traffic statistics for all available days of a domain from GET /v1/{parent}/trafficStats, optionally filtered by startDate and endDate.",
      method: "GET",
      path: "/v1/{parent}/trafficStats",
      operationId: "gmailpostmastertools.domains.trafficStats.list",
      inputSchema: listTrafficStatsSchema,
      handler: (input) =>
        run(
          listTrafficStatsSchema,
          input,
          async (parsed): Promise<ListTrafficStatsResponse> =>
            client.listTrafficStats(parsed.parent, {
              startDate: parsed.startDate,
              endDate: parsed.endDate,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GmailPostmasterToolsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GmailPostmasterToolsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GmailPostmasterToolsClient());

export type { ClientOptions };
