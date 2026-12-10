import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the BC Route Planner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gov.bc.ca-router-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const outputFormat = z
  .enum(["json", "kml", "html"])
  .describe("Format of representation of the response");

const pairOutputFormat = z
  .enum(["json", "html"])
  .describe("Format of representation of the between-pairs response");

const outputSRS = z
  .union([
    z.literal(4326),
    z.literal(4269),
    z.literal(3005),
    z.literal(26907),
    z.literal(26908),
    z.literal(26909),
    z.literal(26910),
    z.literal(26911),
  ])
  .describe("EPSG code of the spatial reference system used for output geometries (default 4326)");

const criteria = z
  .enum(["shortest", "fastest"])
  .describe("Routing criteria to optimize (default shortest)");

const distanceUnit = z.enum(["km", "mi"]).describe("Distance unit of measure (default km)");

const departure = z
  .string()
  .min(1)
  .describe("Departure date and time as an RFC 3339 timestamp, e.g. 2019-02-28T11:36:00-08:00");

const disable = z
  .string()
  .min(1)
  .describe(
    "Comma-separated time-related modules to disable: sc (ferry schedules), tf (historic traffic), ev (road events), td (time-dependency), tr (turn restrictions), tc (turn costs). Default sc,tf,ev,td"
  );

const routeDescription = z
  .string()
  .min(1)
  .describe("Human readable route description echoed in the response");

const points = z
  .string()
  .min(1)
  .describe("Comma-separated route points in start to end order, e.g. -123.70794,48.77869,-123.53785,48.38200");

const shared = {
  outputSRS: outputSRS.optional(),
  criteria: criteria.optional(),
  distanceUnit: distanceUnit.optional(),
  departure: departure.optional(),
  correctSide: z
    .boolean()
    .optional()
    .describe("If true the route starts and ends on the same side of the road as the start and end points"),
  disable: disable.optional(),
  routeDescription: routeDescription.optional(),
};

const routeSchema = z
  .object({
    outputFormat,
    points,
    roundTrip: z.boolean().optional().describe("If true the route ends at the start point"),
    ...shared,
  })
  .strict();

const truckRouteSchema = z
  .object({
    outputFormat,
    points,
    roundTrip: z.boolean().optional().describe("If true the route ends at the start point"),
    truckRouteMultiplier: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Multiplier applied to the cost of roads that are not truck routes (default 9)"),
    partition: z
      .string()
      .optional()
      .describe("Comma-separated partition values: isTruckRoute, isFerry, locality"),
    ...shared,
  })
  .strict();

const pairSchema = z
  .object({
    outputFormat: pairOutputFormat,
    fromPoints: z.string().min(1).describe("Comma-separated list of origin points"),
    toPoints: z.string().min(1).describe("Comma-separated list of destination points"),
    maxPairs: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Maximum number of pairs returned for each toPoint, ordered by distance/time"),
    outputSRS: shared.outputSRS,
    criteria: shared.criteria,
    distanceUnit: shared.distanceUnit,
    departure: shared.departure,
    correctSide: shared.correctSide,
    disable: shared.disable,
    routeDescription: shared.routeDescription,
  })
  .strict();

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
}

function pair(
  name: string,
  summary: string,
  path: string,
  getOp: string,
  postOp: string,
  schema: z.ZodTypeAny
): ToolDef[] {
  return [
    { name: `get_${name}`, description: `${summary} (GET ${path})`, method: "GET", path, operationId: getOp, schema },
    {
      name: `post_${name}`,
      description: `${summary} (POST ${path})`,
      method: "POST",
      path,
      operationId: postOp,
      schema,
    },
  ];
}

const TOOL_DEFS: readonly ToolDef[] = [
  ...pair(
    "directions",
    "Turn-by-turn directions, geometry, distance and travel time between a series of geographic points",
    "/directions.{outputFormat}",
    "getDirections",
    "postDirections",
    routeSchema
  ),
  ...pair(
    "distance",
    "Distance and travel time between a series of geographic points",
    "/distance.{outputFormat}",
    "getDistance",
    "postDistance",
    routeSchema
  ),
  ...pair(
    "distance_between_pairs",
    "Distance and travel time between every pair of fromPoints and toPoints",
    "/distance/betweenPairs.{outputFormat}",
    "getDistanceBetweenPairs",
    "postDistanceBetweenPairs",
    pairSchema
  ),
  ...pair(
    "optimal_directions",
    "Turn-by-turn directions, geometry, distance and travel time with reordered end points to minimize distance or time",
    "/optimalDirections.{outputFormat}",
    "getOptimalDirections",
    "postOptimalDirections",
    routeSchema
  ),
  ...pair(
    "optimal_route",
    "Optimal path, distance and travel time between a start point and reordered end points",
    "/optimalRoute.{outputFormat}",
    "getOptimalRoute",
    "postOptimalRoute",
    routeSchema
  ),
  ...pair(
    "route",
    "Path, distance and travel time between a series of geographic points",
    "/route.{outputFormat}",
    "getRoute",
    "postRoute",
    routeSchema
  ),
  ...pair(
    "truck_directions",
    "Turn-by-turn directions, geometry, distance and travel time for a commercial vehicle",
    "/truck/directions.{outputFormat}",
    "getTruckDirections",
    "postTruckDirections",
    truckRouteSchema
  ),
  ...pair(
    "truck_distance",
    "Distance and travel time for a commercial vehicle",
    "/truck/distance.{outputFormat}",
    "getTruckDistance",
    "postTruckDistance",
    truckRouteSchema
  ),
  ...pair(
    "truck_distance_between_pairs",
    "Distance and travel time between every pair of fromPoints and toPoints for a commercial vehicle",
    "/truck/distance/betweenPairs.{outputFormat}",
    "getTruckDistanceBetweenPairs",
    "postTruckDistanceBetweenPairs",
    pairSchema
  ),
  ...pair(
    "truck_optimal_directions",
    "Turn-by-turn directions for a commercial vehicle with end points reordered to minimize distance or time",
    "/truck/optimalDirections.{outputFormat}",
    "getTruckOptimalDirections",
    "postTruckOptimalDirections",
    truckRouteSchema
  ),
  ...pair(
    "truck_optimal_route",
    "Optimal path for a commercial vehicle between a start point and reordered end points",
    "/truck/optimalRoute.{outputFormat}",
    "getTruckOptimalRoute",
    "postTruckOptimalRoute",
    truckRouteSchema
  ),
  ...pair(
    "truck_route",
    "Path, distance and travel time for a commercial vehicle",
    "/truck/route.{outputFormat}",
    "getTruckRoute",
    "postTruckRoute",
    truckRouteSchema
  ),
];

function toParams(parsed: Record<string, unknown>): Record<string, QueryValue> {
  const params: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      params[key] = value;
    }
  }
  return params;
}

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

async function invoke(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${issues.join("; ")}` }], isError: true };
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) =>
      invoke(def.schema, input, async (parsed) => client.call(def.operationId, toParams(parsed))),
  }));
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
