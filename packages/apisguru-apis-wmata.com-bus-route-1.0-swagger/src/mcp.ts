import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the WMATA bus route API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wmata.com-bus-route-1.0-swagger";
const SERVER_VERSION = "1.0";

const geoShape = {
  Lat: z.string().min(1).optional().describe("Center point latitude, requires Lon and Radius"),
  Lon: z.string().min(1).optional().describe("Center point longitude, requires Lat and Radius"),
  Radius: z.string().min(1).optional().describe("Search radius, requires Lat and Lon"),
};

const busPositionsSchema = z
  .object({
    RouteID: z.string().min(1).optional().describe("Bus route, e.g. 70 or 10A"),
    ...geoShape,
  })
  .strict();

const stopsSchema = z.object(geoShape).strict();

const routeDetailsSchema = z
  .object({
    RouteID: z.string().min(1).describe("Bus route variant, e.g. 70, 10A, 10Av1"),
    Date: z.string().min(1).optional().describe("Date in YYYY-MM-DD format, defaults to today"),
  })
  .strict();

const routeScheduleSchema = z
  .object({
    RouteID: z.string().min(1).describe("Bus route variant, e.g. 70, 10A, 10Av1"),
    Date: z.string().min(1).optional().describe("Date in YYYY-MM-DD format, defaults to today"),
    IncludingVariations: z
      .boolean()
      .optional()
      .describe("Include all variations of the route (B30v1, B30v2, ...)"),
  })
  .strict();

const stopScheduleSchema = z
  .object({
    StopID: z.string().min(1).describe("7-digit regional stop ID"),
    Date: z.string().min(1).optional().describe("Date in YYYY-MM-DD format, defaults to today"),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: string | JsonValue): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out extends string | JsonValue>(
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
      name: "get_bus_positions",
      description: "Bus positions for a route with an optional center point and radius (XML).",
      method: "GET",
      path: "/BusPositions",
      operationId: "5476362a281d830c946a3d6e",
      inputSchema: busPositionsSchema,
      handler: (input) => run(busPositionsSchema, input, (parsed) => client.getBusPositions(parsed)),
    },
    {
      name: "get_route_details",
      description: "Ordered path points and served stops for a route variant (XML).",
      method: "GET",
      path: "/RouteDetails",
      operationId: "5476362a281d830c946a3d6f",
      inputSchema: routeDetailsSchema,
      handler: (input) => run(routeDetailsSchema, input, (parsed) => client.getRouteDetails(parsed)),
    },
    {
      name: "get_route_schedule",
      description: "Schedules for a route variant on a given date (XML).",
      method: "GET",
      path: "/RouteSchedule",
      operationId: "5476362a281d830c946a3d71",
      inputSchema: routeScheduleSchema,
      handler: (input) => run(routeScheduleSchema, input, (parsed) => client.getRouteSchedule(parsed)),
    },
    {
      name: "get_routes",
      description: "Every bus route variant (pattern) served by WMATA (XML).",
      method: "GET",
      path: "/Routes",
      operationId: "5476362a281d830c946a3d70",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getRoutes()),
    },
    {
      name: "get_stop_schedule",
      description: "Buses scheduled at a stop for a given date (XML).",
      method: "GET",
      path: "/StopSchedule",
      operationId: "5476362a281d830c946a3d72",
      inputSchema: stopScheduleSchema,
      handler: (input) => run(stopScheduleSchema, input, (parsed) => client.getStopSchedule(parsed)),
    },
    {
      name: "get_stops",
      description: "Nearby bus stops for a center point and radius (XML).",
      method: "GET",
      path: "/Stops",
      operationId: "5476362a281d830c946a3d73",
      inputSchema: stopsSchema,
      handler: (input) => run(stopsSchema, input, (parsed) => client.getStops(parsed)),
    },
    {
      name: "get_json_bus_positions",
      description: "Bus positions for a route with an optional center point and radius (JSON).",
      method: "GET",
      path: "/json/jBusPositions",
      operationId: "5476362a281d830c946a3d68",
      inputSchema: busPositionsSchema,
      handler: (input) => run(busPositionsSchema, input, (parsed) => client.getJsonBusPositions(parsed)),
    },
    {
      name: "get_json_route_details",
      description: "Ordered path points and served stops for a route variant (JSON).",
      method: "GET",
      path: "/json/jRouteDetails",
      operationId: "5476362a281d830c946a3d69",
      inputSchema: routeDetailsSchema,
      handler: (input) => run(routeDetailsSchema, input, (parsed) => client.getJsonRouteDetails(parsed)),
    },
    {
      name: "get_json_route_schedule",
      description: "Schedules for a route variant on a given date (JSON).",
      method: "GET",
      path: "/json/jRouteSchedule",
      operationId: "5476362a281d830c946a3d6b",
      inputSchema: routeScheduleSchema,
      handler: (input) =>
        run(routeScheduleSchema, input, (parsed) => client.getJsonRouteSchedule(parsed)),
    },
    {
      name: "get_json_routes",
      description: "Every bus route variant (pattern) served by WMATA (JSON).",
      method: "GET",
      path: "/json/jRoutes",
      operationId: "5476362a281d830c946a3d6a",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getJsonRoutes()),
    },
    {
      name: "get_json_stop_schedule",
      description: "Buses scheduled at a stop for a given date (JSON).",
      method: "GET",
      path: "/json/jStopSchedule",
      operationId: "5476362a281d830c946a3d6c",
      inputSchema: stopScheduleSchema,
      handler: (input) =>
        run(stopScheduleSchema, input, (parsed) => client.getJsonStopSchedule(parsed)),
    },
    {
      name: "get_json_stops",
      description: "Nearby bus stops for a center point and radius (JSON).",
      method: "GET",
      path: "/json/jStops",
      operationId: "5476362a281d830c946a3d6d",
      inputSchema: stopsSchema,
      handler: (input) => run(stopsSchema, input, (parsed) => client.getJsonStops(parsed)),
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
