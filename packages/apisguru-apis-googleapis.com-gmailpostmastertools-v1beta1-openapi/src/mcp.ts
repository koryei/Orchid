import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-gmailpostmastertools-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonQuerySchema = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Arbitrary string used for quota purposes on the server side"),
};

const datePartsSchema = z
  .object({
    day: z.number().int().min(0).max(31).optional().describe("Day of a month (1-31), or 0 when not significant"),
    month: z.number().int().min(0).max(12).optional().describe("Month of a year (1-12), or 0 when not significant"),
    year: z.number().int().min(0).max(9999).optional().describe("Year of the date (1-9999), or 0"),
  })
  .strict();

const listDomainsSchema = z
  .object({
    pageSize: z.number().int().positive().optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("next_page_token from a previous List request"),
    ...commonQuerySchema,
  })
  .strict();

const getTrafficStatsSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Resource name of the traffic statistics, e.g. domains/mymail.mydomain.com/trafficStats/20160807"),
    ...commonQuerySchema,
  })
  .strict();

const listTrafficStatsSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Resource name of the domain, e.g. domains/mymail.mydomain.com"),
    endDate: datePartsSchema.optional().describe("Inclusive end date filter"),
    startDate: datePartsSchema.optional().describe("Inclusive start date filter"),
    pageSize: z.number().int().positive().optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("next_page_token from a previous List request"),
    ...commonQuerySchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_domains",
      description:
        "List the domains registered by the client in Gmail Postmaster Tools from GET /v1beta1/domains.",
      method: "GET",
      path: "/v1beta1/domains",
      operationId: "gmailpostmastertools.domains.list",
      inputSchema: listDomainsSchema,
      handler: (input) =>
        run(listDomainsSchema, input, async (parsed): Promise<ListDomainsResponse> =>
          client.listDomains({
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "get_traffic_stats",
      description:
        "Get traffic statistics for a domain on a specific date from GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "gmailpostmastertools.domains.trafficStats.get",
      inputSchema: getTrafficStatsSchema,
      handler: (input) =>
        run(getTrafficStatsSchema, input, async (parsed): Promise<TrafficStats> =>
          client.getTrafficStats(parsed.name, {
            alt: parsed.alt,
            fields: parsed.fields,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
          })
        ),
    },
    {
      name: "list_traffic_stats",
      description:
        "List traffic statistics for all available days of a domain from GET /v1beta1/{parent}/trafficStats.",
      method: "GET",
      path: "/v1beta1/{parent}/trafficStats",
      operationId: "gmailpostmastertools.domains.trafficStats.list",
      inputSchema: listTrafficStatsSchema,
      handler: (input) =>
        run(listTrafficStatsSchema, input, async (parsed): Promise<ListTrafficStatsResponse> =>
          client.listTrafficStats(parsed.parent, {
            endDate: parsed.endDate,
            startDate: parsed.startDate,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            alt: parsed.alt,
            fields: parsed.fields,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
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
