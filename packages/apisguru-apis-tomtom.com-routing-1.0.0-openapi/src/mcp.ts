import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  REACHABLE_RANGE_PATH,
  ROUTE_PATH,
  type ClientOptions,
  type ContentType,
  type PostDataParameters,
  type QueryParams,
  type RoutingPayload,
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

/** Semantic MCP server exposing every operation of the TomTom Routing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tomtom.com-routing-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const contentTypeSchema = z
  .enum(["xml", "json", "jsonp"])
  .describe("Response representation: xml, json or jsonp.");

const versionSchema = z
  .number()
  .int()
  .refine((value) => value === 1, { message: "Service version number must be 1" })
  .describe("Service version number. The current value is 1.");

const coordinateSchema = z
  .object({
    latitude: z.union([z.string(), z.number()]),
    longitude: z.union([z.string(), z.number()]),
  })
  .strict();

const avoidAreasSchema = z
  .object({
    rectangles: z
      .array(
        z
          .object({
            northEastCorner: coordinateSchema,
            southWestCorner: coordinateSchema,
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const postDataSchema = z
  .object({
    supportingPoints: z.array(coordinateSchema).optional().describe("Extra points the route should pass near."),
    allowVignette: z.array(z.string()).optional().describe("Countries whose vignettes may be used."),
    avoidVignette: z.array(z.string()).optional().describe("Countries whose vignettes must be avoided."),
    avoidAreas: avoidAreasSchema.optional().describe("Rectangles the route must avoid."),
  })
  .strict();

const commonQueryShape = {
  departureAt: z.string().optional().describe("Departure date-time, or now."),
  arriveAt: z.string().optional().describe("Arrival date-time at the destination."),
  routeType: z.enum(["fastest", "shortest", "eco", "thrilling"]).optional(),
  traffic: z.boolean().optional().describe("Use current traffic in the calculation."),
  travelMode: z
    .enum(["car", "truck", "taxi", "bus", "van", "motorcycle", "bicycle", "pedestrian"])
    .optional(),
  hilliness: z.enum(["low", "normal", "high"]).optional(),
  windingness: z.enum(["low", "normal", "high"]).optional(),
  vehicleMaxSpeed: z.number().int().min(0).optional(),
  vehicleWeight: z.number().int().min(0).optional(),
  vehicleAxleWeight: z.number().int().min(0).optional(),
  vehicleLength: z.number().min(0).optional(),
  vehicleWidth: z.number().min(0).optional(),
  vehicleHeight: z.number().min(0).optional(),
  vehicleCommercial: z.boolean().optional(),
  vehicleLoadType: z.string().optional(),
  vehicleEngineType: z.enum(["combustion", "electric"]).optional(),
  constantSpeedConsumptionInLitersPerHundredkm: z.string().optional(),
  constantSpeedConsumptionInkWhPerHundredkm: z.string().optional(),
  currentFuelInLiters: z.number().min(0).optional(),
  auxiliaryPowerInLitersPerHour: z.number().min(0).optional(),
  fuelEnergyDensityInMJoulesPerLiter: z.number().min(0).optional(),
  accelerationEfficiency: z.number().optional(),
  decelerationEfficiency: z.number().optional(),
  uphillEfficiency: z.number().optional(),
  downhillEfficiency: z.number().optional(),
  callback: z.string().optional().describe("JSONP callback method."),
  report: z.enum(["effectiveSettings"]).optional(),
};

const rangeBudgetShape = {
  fuelBudgetInLiters: z.number().min(0).optional(),
  energyBudgetInkWh: z.number().min(0).optional(),
  timeBudgetInSec: z.number().min(0).optional(),
  avoid: z.string().optional().describe("Road segment type to avoid; may be repeated."),
};

const reachableRangeSchema = z
  .object({
    versionNumber: versionSchema,
    origin: z.string().min(1).describe("Origin point as latitude,longitude."),
    contentType: contentTypeSchema,
    ...rangeBudgetShape,
    ...commonQueryShape,
  })
  .strict();

const reachableRangePostSchema = z
  .object({
    versionNumber: versionSchema,
    origin: z.string().min(1).describe("Origin point as latitude,longitude."),
    contentType: contentTypeSchema,
    ...rangeBudgetShape,
    ...commonQueryShape,
    postData: postDataSchema.optional().describe("POST-only parameters: supportingPoints, vignettes, avoidAreas."),
  })
  .strict();

const routeSchema = z
  .object({
    versionNumber: versionSchema,
    locations: z.string().min(1).describe("Waypoints as latitude,longitude separated by ':'."),
    contentType: contentTypeSchema,
    ...commonQueryShape,
    maxAlternatives: z.number().int().min(0).max(5).optional(),
    alternativeType: z.enum(["anyRoute", "betterRoute"]).optional(),
    minDeviationDistance: z.number().int().min(0).optional(),
    minDeviationTime: z.number().int().min(0).optional(),
    instructionsType: z.enum(["coded", "text", "tagged"]).optional(),
    language: z.string().optional(),
    computeBestOrder: z.boolean().optional(),
    routeRepresentation: z.enum(["polyline", "none"]).optional(),
    computeTravelTimeFor: z.enum(["none", "all"]).optional(),
    vehicleHeading: z.number().int().min(0).max(359).optional(),
    sectionType: z.string().optional(),
    avoid: z.string().optional().describe("Road segment type to avoid; may be repeated."),
  })
  .strict();

const routePostSchema = z
  .object({
    versionNumber: versionSchema,
    locations: z.string().min(1).describe("Waypoints as latitude,longitude separated by ':'."),
    contentType: contentTypeSchema,
    ...commonQueryShape,
    maxAlternatives: z.number().int().min(0).max(5).optional(),
    alternativeType: z.enum(["anyRoute", "betterRoute"]).optional(),
    minDeviationDistance: z.number().int().min(0).optional(),
    minDeviationTime: z.number().int().min(0).optional(),
    instructionsType: z.enum(["coded", "text", "tagged"]).optional(),
    language: z.string().optional(),
    computeBestOrder: z.boolean().optional(),
    routeRepresentation: z.enum(["polyline", "none"]).optional(),
    computeTravelTimeFor: z.enum(["none", "all"]).optional(),
    vehicleHeading: z.number().int().min(0).max(359).optional(),
    sectionType: z.string().optional(),
    avoid: z.string().optional().describe("Road segment type to avoid; may be repeated."),
    postData: postDataSchema.optional().describe("POST-only parameters: supportingPoints, vignettes, avoidAreas."),
  })
  .strict();

type ReachableRangeInput = z.infer<typeof reachableRangeSchema>;
type ReachableRangePostInput = z.infer<typeof reachableRangePostSchema>;
type RouteInput = z.infer<typeof routeSchema>;
type RoutePostInput = z.infer<typeof routePostSchema>;

const RANGE_KEYS = [
  "fuelBudgetInLiters",
  "energyBudgetInkWh",
  "timeBudgetInSec",
  "avoid",
] as const;

const ROUTE_KEYS = [
  "maxAlternatives",
  "alternativeType",
  "minDeviationDistance",
  "minDeviationTime",
  "instructionsType",
  "language",
  "computeBestOrder",
  "routeRepresentation",
  "computeTravelTimeFor",
  "vehicleHeading",
  "sectionType",
  "avoid",
] as const;

const COMMON_KEYS = [
  "departureAt",
  "arriveAt",
  "routeType",
  "traffic",
  "travelMode",
  "hilliness",
  "windingness",
  "vehicleMaxSpeed",
  "vehicleWeight",
  "vehicleAxleWeight",
  "vehicleLength",
  "vehicleWidth",
  "vehicleHeight",
  "vehicleCommercial",
  "vehicleLoadType",
  "vehicleEngineType",
  "constantSpeedConsumptionInLitersPerHundredkm",
  "constantSpeedConsumptionInkWhPerHundredkm",
  "currentFuelInLiters",
  "auxiliaryPowerInLitersPerHour",
  "fuelEnergyDensityInMJoulesPerLiter",
  "accelerationEfficiency",
  "decelerationEfficiency",
  "uphillEfficiency",
  "downhillEfficiency",
  "callback",
  "report",
] as const;

/** Map validated input fields onto TomTom query parameter names. */
function toQuery(input: Record<string, unknown>, extraKeys: readonly string[]): QueryParams {
  const query: Record<string, unknown> = {};
  for (const key of [...extraKeys, ...COMMON_KEYS]) {
    const value = input[key];
    if (value !== undefined) {
      query[key === "departureAt" ? "departAt" : key] = value as string | number | boolean;
    }
  }
  return query as QueryParams;
}

function textResult(data: RoutingPayload): McpToolResult {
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult((await execute(parsed.data as z.infer<Schema>)) as RoutingPayload);
  } catch (error) {
    return errorResult(error);
  }
}

function pathOf(input: { versionNumber: number; contentType: ContentType }): {
  versionNumber: number;
  contentType: ContentType;
} {
  return { versionNumber: input.versionNumber, contentType: input.contentType };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "calculate_reachable_range",
      description:
        "Calculates a set of locations that can be reached from the origin point, subject to a fuel, energy or time budget (GET /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}).",
      method: "GET",
      path: REACHABLE_RANGE_PATH,
      operationId: "calculateReachableRange",
      inputSchema: reachableRangeSchema,
      handler: (input) =>
        run(reachableRangeSchema, input, (parsed: ReachableRangeInput) =>
          client.calculateReachableRange(
            { ...pathOf(parsed), origin: parsed.origin },
            toQuery(parsed as Record<string, unknown>, RANGE_KEYS)
          )
        ),
    },
    {
      name: "calculate_reachable_range_post",
      description:
        "Calculates a reachable range with POST-only parameters (supporting points, vignettes, avoid areas) (POST /routing/{versionNumber}/calculateReachableRange/{origin}/{contentType}).",
      method: "POST",
      path: REACHABLE_RANGE_PATH,
      operationId: "calculateReachableRangePost",
      inputSchema: reachableRangePostSchema,
      handler: (input) =>
        run(reachableRangePostSchema, input, (parsed: ReachableRangePostInput) =>
          client.calculateReachableRangePost(
            { ...pathOf(parsed), origin: parsed.origin },
            (parsed.postData ?? {}) as PostDataParameters,
            toQuery(parsed as Record<string, unknown>, RANGE_KEYS)
          )
        ),
    },
    {
      name: "calculate_route",
      description:
        "Calculates a route between an origin and a destination, optionally via waypoints, honouring traffic, avoidance, departure time and vehicle parameters (GET /routing/{versionNumber}/calculateRoute/{locations}/{contentType}).",
      method: "GET",
      path: ROUTE_PATH,
      operationId: "calculateRoute",
      inputSchema: routeSchema,
      handler: (input) =>
        run(routeSchema, input, (parsed: RouteInput) =>
          client.calculateRoute(
            { ...pathOf(parsed), locations: parsed.locations },
            toQuery(parsed as Record<string, unknown>, ROUTE_KEYS)
          )
        ),
    },
    {
      name: "calculate_route_post",
      description:
        "Calculates a route with POST-only parameters (supporting points, vignettes, avoid areas) (POST /routing/{versionNumber}/calculateRoute/{locations}/{contentType}).",
      method: "POST",
      path: ROUTE_PATH,
      operationId: "calculateRoutePost",
      inputSchema: routePostSchema,
      handler: (input) =>
        run(routePostSchema, input, (parsed: RoutePostInput) =>
          client.calculateRoutePost(
            { ...pathOf(parsed), locations: parsed.locations },
            (parsed.postData ?? {}) as PostDataParameters,
            toQuery(parsed as Record<string, unknown>, ROUTE_KEYS)
          )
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
