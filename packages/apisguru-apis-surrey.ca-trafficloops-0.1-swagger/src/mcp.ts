import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TrafficLoopCount,
  type TrafficLoopsResponse,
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

/** Semantic MCP server exposing every operation of the City of Surrey Traffic Loop API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-surrey.ca-trafficloops-0.1-swagger";
const SERVER_VERSION = "0.1.0";

const loopCountsSchema = z
  .object({
    startdatetime: z
      .union([z.number(), z.string().min(1)])
      .optional()
      .describe(
        "Beginning of the required date/time range in ISO 8601, e.g. 2016-03-24T13:00:00-08 (Pacific Standard Time)."
      ),
    enddatetime: z
      .union([z.number(), z.string().min(1)])
      .optional()
      .describe("End of the required date/time range in ISO 8601; same format as startdatetime."),
  })
  .strict();

const loopsSchema = z
  .object({
    proj_epsg: z
      .union([z.number().int(), z.string().min(1)])
      .optional()
      .describe(
        "Output projection EPSG code. WGS84 is 4326 (default), NAD 83 UTM Zone 10 is 26910. See http://spatialreference.org/."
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
      name: "get_traffic_loop_counts",
      description:
        "Traffic loop counts in 15 minute intervals for a date/time range from GET /TrafficLoopCounts.fmw. LOOP_ID and DATETIME combinations are unique in the output; timestamps carry the -08 (PST) or -07 (PDT) offset.",
      method: "GET",
      path: "/TrafficLoopCounts.fmw",
      operationId: "get_TrafficLoopCounts.fmw",
      inputSchema: loopCountsSchema,
      handler: (input) =>
        run(loopCountsSchema, input, async (parsed): Promise<TrafficLoopCount[]> =>
          client.getTrafficLoopCounts({
            startdatetime: parsed.startdatetime,
            enddatetime: parsed.enddatetime,
          })
        ),
    },
    {
      name: "get_traffic_loops",
      description:
        "All traffic loops maintained by the City of Surrey in GeoJSON from GET /TrafficLoops.fmw. LANE_DIRECTION is the traffic heading (NB, SB, EB, WB), INTERSECTION_ID matches INTID in the intersections dataset and ROAD_FACILITYID matches FACILITYID in the Road Centrelines dataset.",
      method: "GET",
      path: "/TrafficLoops.fmw",
      operationId: "get_TrafficLoops.fmw",
      inputSchema: loopsSchema,
      handler: (input) =>
        run(loopsSchema, input, async (parsed): Promise<TrafficLoopsResponse> =>
          client.getTrafficLoops({ proj_epsg: parsed.proj_epsg })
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
