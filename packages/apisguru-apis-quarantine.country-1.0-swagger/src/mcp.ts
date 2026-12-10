import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ReportResponse,
  type SpotsResponse,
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

/** Semantic MCP server exposing every operation of the Coronavirus API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-quarantine.country-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const regionDateSchema = z
  .object({
    region: z.string().min(1).describe("Region short name, e.g. switzerland"),
    date: z.string().min(1).optional().describe("Date to query spots on (defaults to today)"),
  })
  .strict();

const latestSchema = z
  .object({
    date: z.string().min(1).optional().describe("Date of the report (defaults to today)"),
  })
  .strict();

const regionSummarySchema = z
  .object({
    region: z.string().min(1).describe("Region short name, e.g. switzerland"),
    date: z.string().min(1).optional().describe("Date of the report (defaults to today)"),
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
      name: "get_spots_day",
      description: "Resolve the daily change chart for a region from GET /spots/day.",
      method: "GET",
      path: "/spots/day",
      operationId: "getSpotsDay",
      inputSchema: regionDateSchema,
      handler: (input) =>
        run(regionDateSchema, input, async (parsed): Promise<SpotsResponse> =>
          client.getSpotsDay({ region: parsed.region, date: parsed.date })
        ),
    },
    {
      name: "get_spots_month",
      description: "Resolve the monthly change chart for a region from GET /spots/month.",
      method: "GET",
      path: "/spots/month",
      operationId: "getSpotsMonth",
      inputSchema: regionDateSchema,
      handler: (input) =>
        run(regionDateSchema, input, async (parsed): Promise<SpotsResponse> =>
          client.getSpotsMonth({ region: parsed.region, date: parsed.date })
        ),
    },
    {
      name: "get_spots_week",
      description: "Resolve the weekly change chart for a region from GET /spots/week.",
      method: "GET",
      path: "/spots/week",
      operationId: "getSpotsWeek",
      inputSchema: regionDateSchema,
      handler: (input) =>
        run(regionDateSchema, input, async (parsed): Promise<SpotsResponse> =>
          client.getSpotsWeek({ region: parsed.region, date: parsed.date })
        ),
    },
    {
      name: "get_spots_year",
      description: "Resolve the yearly change chart for a region from GET /spots/year.",
      method: "GET",
      path: "/spots/year",
      operationId: "getSpotsYear",
      inputSchema: regionDateSchema,
      handler: (input) =>
        run(regionDateSchema, input, async (parsed): Promise<SpotsResponse> =>
          client.getSpotsYear({ region: parsed.region, date: parsed.date })
        ),
    },
    {
      name: "get_summary_latest",
      description: "Get the latest coronavirus situation report from GET /summary/latest.",
      method: "GET",
      path: "/summary/latest",
      operationId: "getSummaryLatest",
      inputSchema: latestSchema,
      handler: (input) =>
        run(latestSchema, input, async (parsed): Promise<ReportResponse> =>
          client.getSummaryLatest({ date: parsed.date })
        ),
    },
    {
      name: "get_summary_region",
      description: "Resolve the coronavirus situation report for one region from GET /summary/region.",
      method: "GET",
      path: "/summary/region",
      operationId: "getSummaryRegion",
      inputSchema: regionSummarySchema,
      handler: (input) =>
        run(regionSummarySchema, input, async (parsed): Promise<ReportResponse> =>
          client.getSummaryRegion({ region: parsed.region, date: parsed.date })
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
