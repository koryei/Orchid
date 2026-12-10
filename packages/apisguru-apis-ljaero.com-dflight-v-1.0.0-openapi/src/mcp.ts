import { z } from "zod";
import {
  ASPTYPES,
  DFlightClient,
  WXTYPES,
  type AirspaceResponse,
  type ClientOptions,
  type FeaturesResponse,
} from "./client.js";

const GeometrySchema = z
  .record(z.string(), z.unknown())
  .describe("GeoJSON geometry object, for example {type: 'Polygon', coordinates: [...]}.");

const DistanceFields = {
  latitude: z.number().min(-90).max(90).describe("WGS84 latitude in decimal degrees."),
  longitude: z.number().min(-180).max(180).describe("WGS84 longitude in decimal degrees."),
  distance: z
    .number()
    .positive()
    .max(25000)
    .describe("Search radius in meters. Maximum allowed value is 25000."),
};

export const DistanceInput = z.object(DistanceFields).strict();

export const PolygonInput = z
  .object({
    poly: GeometrySchema.describe("GeoJSON Polygon defining the area of interest."),
  })
  .strict();

export const RouteInput = z
  .object({
    route: GeometrySchema.describe("GeoJSON LineString defining the route."),
  })
  .strict();

export const AirspaceDistanceInput = z
  .object({
    ...DistanceFields,
    asptypes: z
      .array(z.enum(ASPTYPES))
      .min(1)
      .describe("Airspace types to retrieve: CAS, SUA, MAA or MTR."),
  })
  .strict();

export const AirspacePolygonInput = z
  .object({
    poly: GeometrySchema.describe("GeoJSON Polygon defining the area of interest."),
    asptypes: z
      .array(z.enum(ASPTYPES))
      .min(1)
      .describe("Airspace types to retrieve: CAS, SUA, MAA or MTR."),
  })
  .strict();

export const AirspaceRouteInput = z
  .object({
    route: GeometrySchema.describe("GeoJSON LineString defining the route."),
    asptypes: z
      .array(z.enum(ASPTYPES))
      .min(1)
      .describe("Airspace types to retrieve: CAS, SUA, MAA or MTR."),
  })
  .strict();

const WxFields = {
  wxtypes: z
    .array(z.enum(WXTYPES))
    .min(1)
    .describe(
      "Weather elements to retrieve: CIG, DEWPT, SKY, TEMP, VIS, WINDDIR, WINDGUST or WINDSPEED.",
    ),
  hours: z
    .number()
    .int()
    .min(1)
    .max(24)
    .describe("Number of hourly forecasts to return (1-24)."),
};

export const WxDistanceInput = z.object({ ...DistanceFields, ...WxFields }).strict();

export const WxPolygonInput = z
  .object({
    poly: GeometrySchema.describe("GeoJSON Polygon defining the area of interest."),
    ...WxFields,
  })
  .strict();

export const WxRouteInput = z
  .object({
    route: GeometrySchema.describe("GeoJSON LineString defining the route."),
    ...WxFields,
  })
  .strict();

export type DistanceInput = z.infer<typeof DistanceInput>;
export type PolygonInput = z.infer<typeof PolygonInput>;
export type RouteInput = z.infer<typeof RouteInput>;
export type AirspaceDistanceInput = z.infer<typeof AirspaceDistanceInput>;
export type AirspacePolygonInput = z.infer<typeof AirspacePolygonInput>;
export type AirspaceRouteInput = z.infer<typeof AirspaceRouteInput>;
export type WxDistanceInput = z.infer<typeof WxDistanceInput>;
export type WxPolygonInput = z.infer<typeof WxPolygonInput>;
export type WxRouteInput = z.infer<typeof WxRouteInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/** Runtime-validating view over any MCP tool, used for registries and name lookups. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function defineTool<TInput, TOutput>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  options: ClientOptions;
  call: (client: DFlightClient, input: TInput) => Promise<TOutput>;
}): McpTool<TInput, TOutput> {
  const { options, call, inputSchema } = config;
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = inputSchema.parse(input);
      return call(new DFlightClient(options), parsed);
    },
  };
}

function toDescriptor<TInput, TOutput>(tool: McpTool<TInput, TOutput>): McpToolDescriptor {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: async (input: unknown): Promise<unknown> =>
      tool.handler(tool.inputSchema.parse(input)),
  };
}

interface FeatureToolConfig<TInput> {
  name: string;
  description: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  call: (client: DFlightClient, input: TInput) => Promise<FeaturesResponse>;
}

interface AirspaceToolConfig<TInput> {
  name: string;
  description: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  call: (client: DFlightClient, input: TInput) => Promise<AirspaceResponse>;
}

function featureTool<TInput>(
  options: ClientOptions,
  config: FeatureToolConfig<TInput>,
): McpTool<TInput, FeaturesResponse> {
  return defineTool<TInput, FeaturesResponse>({ ...config, method: "POST", options });
}

function airspaceTool<TInput>(
  options: ClientOptions,
  config: AirspaceToolConfig<TInput>,
): McpTool<TInput, AirspaceResponse> {
  return defineTool<TInput, AirspaceResponse>({ ...config, method: "POST", options });
}

const GEOMETRY_HINT = "Max area 1000 km^2 for polygons, max length 50 km for routes.";

export function createAerodromesTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "aerodromes_by_distance",
        description: `Aerodromes within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/aerodromes/distance-query",
        operationId: "aerodromes_by_distance_us_v1_aerodromes_distance_query_post",
        inputSchema: DistanceInput,
        call: (client, input) => client.aerodromesByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "aerodromes_by_polygon",
        description: `Aerodromes located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/aerodromes/polygon-query",
        operationId: "aerodromes_by_poly_us_v1_aerodromes_polygon_query_post",
        inputSchema: PolygonInput,
        call: (client, input) => client.aerodromesByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "aerodromes_by_route",
        description: `Aerodromes found along a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/aerodromes/route-query",
        operationId: "aerodromes_by_route_us_v1_aerodromes_route_query_post",
        inputSchema: RouteInput,
        call: (client, input) => client.aerodromesByRoute(input),
      }),
    ),
  ];
}

export function createAirspaceTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      airspaceTool(options, {
        name: "airspace_by_distance",
        description: `Controlled, special use, miscellaneous activity and military training airspace within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/airspace/distance-query",
        operationId: "asp_by_distance_us_v1_airspace_distance_query_post",
        inputSchema: AirspaceDistanceInput,
        call: (client, input) => client.airspaceByDistance(input),
      }),
    ),
    toDescriptor(
      airspaceTool(options, {
        name: "airspace_by_polygon",
        description: `Requested airspace types located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/airspace/polygon-query",
        operationId: "asp_by_poly_us_v1_airspace_polygon_query_post",
        inputSchema: AirspacePolygonInput,
        call: (client, input) => client.airspaceByPolygon(input),
      }),
    ),
    toDescriptor(
      airspaceTool(options, {
        name: "airspace_by_route",
        description: `Requested airspace types traversed by a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/airspace/route-query",
        operationId: "asp_by_route_us_v1_airspace_route_query_post",
        inputSchema: AirspaceRouteInput,
        call: (client, input) => client.airspaceByRoute(input),
      }),
    ),
  ];
}

export function createObstacleTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "obstacles_by_distance",
        description: `Surface obstacles (towers, buildings, stacks) within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/obstacles/distance-query",
        operationId: "obstacles_by_distance_us_v1_obstacles_distance_query_post",
        inputSchema: DistanceInput,
        call: (client, input) => client.obstaclesByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "obstacles_by_polygon",
        description: `Surface obstacles located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/obstacles/polygon-query",
        operationId: "obstacles_by_poly_us_v1_obstacles_polygon_query_post",
        inputSchema: PolygonInput,
        call: (client, input) => client.obstaclesByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "obstacles_by_route",
        description: `Surface obstacles found along a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/obstacles/route-query",
        operationId: "obstacles_by_route_us_v1_obstacles_route_query_post",
        inputSchema: RouteInput,
        call: (client, input) => client.obstaclesByRoute(input),
      }),
    ),
  ];
}

export function createRestrictionTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "restrictions_by_distance",
        description: `Temporary flight restrictions applicable within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/restrictions/distance-query",
        operationId: "tfr_by_distance_us_v1_restrictions_distance_query_post",
        inputSchema: DistanceInput,
        call: (client, input) => client.restrictionsByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "restrictions_by_polygon",
        description: `Temporary flight restrictions located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/restrictions/polygon-query",
        operationId: "tfr_by_poly_us_v1_restrictions_polygon_query_post",
        inputSchema: PolygonInput,
        call: (client, input) => client.restrictionsByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "restrictions_by_route",
        description: `Temporary flight restrictions applicable along a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/restrictions/route-query",
        operationId: "tfr_by_route_us_v1_restrictions_route_query_post",
        inputSchema: RouteInput,
        call: (client, input) => client.restrictionsByRoute(input),
      }),
    ),
  ];
}

export function createSpecialSecurityAreaTools(
  options: ClientOptions = {},
): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "special_security_areas_by_distance",
        description: `Special security areas (FDC NOTAM 1/0488) within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/ssa/distance-query",
        operationId: "ssa_by_distance_us_v1_ssa_distance_query_post",
        inputSchema: DistanceInput,
        call: (client, input) => client.specialSecurityAreasByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "special_security_areas_by_polygon",
        description: `Special security areas located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/ssa/polygon-query",
        operationId: "ssa_by_poly_us_v1_ssa_polygon_query_post",
        inputSchema: PolygonInput,
        call: (client, input) => client.specialSecurityAreasByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "special_security_areas_by_route",
        description: `Special security areas intersected by a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/ssa/route-query",
        operationId: "ssa_by_route_us_v1_ssa_route_query_post",
        inputSchema: RouteInput,
        call: (client, input) => client.specialSecurityAreasByRoute(input),
      }),
    ),
  ];
}

export function createUasOperatingAreaTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "uas_operating_areas_by_distance",
        description: `UAS Operating Areas (NOTAM-published drone activity) within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/uoa/distance-query",
        operationId: "uoa_by_distance_us_v1_uoa_distance_query_post",
        inputSchema: DistanceInput,
        call: (client, input) => client.uasOperatingAreasByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "uas_operating_areas_by_polygon",
        description: `UAS Operating Areas located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/uoa/polygon-query",
        operationId: "uoa_by_poly_us_v1_uoa_polygon_query_post",
        inputSchema: PolygonInput,
        call: (client, input) => client.uasOperatingAreasByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "uas_operating_areas_by_route",
        description: `UAS Operating Areas found along a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/uoa/route-query",
        operationId: "uoa_by_route_us_v1_uoa_route_query_post",
        inputSchema: RouteInput,
        call: (client, input) => client.uasOperatingAreasByRoute(input),
      }),
    ),
  ];
}

export function createVenueTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "venues_by_distance",
        description: `Restricted public venues (parks, stadiums, raceways) within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/venues/distance-query",
        operationId: "ven_by_distance_us_v1_venues_distance_query_post",
        inputSchema: DistanceInput,
        call: (client, input) => client.venuesByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "venues_by_polygon",
        description: `Restricted public venues located inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/venues/polygon-query",
        operationId: "ven_by_poly_us_v1_venues_polygon_query_post",
        inputSchema: PolygonInput,
        call: (client, input) => client.venuesByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "venues_by_route",
        description: `Restricted public venues intersected by a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/venues/route-query",
        operationId: "ven_by_route_us_v1_venues_route_query_post",
        inputSchema: RouteInput,
        call: (client, input) => client.venuesByRoute(input),
      }),
    ),
  ];
}

export function createWeatherTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    toDescriptor(
      featureTool(options, {
        name: "weather_by_distance",
        description: `Hourly weather forecasts for selected elements within a distance of a point. ${GEOMETRY_HINT}`,
        path: "/us/v1/wx-forecast/distance-query",
        operationId: "wx_by_distance_us_v1_wx_forecast_distance_query_post",
        inputSchema: WxDistanceInput,
        call: (client, input) => client.weatherByDistance(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "weather_by_polygon",
        description: `Hourly weather forecasts for selected elements inside a GeoJSON polygon. ${GEOMETRY_HINT}`,
        path: "/us/v1/wx-forecast/polygon-query",
        operationId: "wx_by_poly_us_v1_wx_forecast_polygon_query_post",
        inputSchema: WxPolygonInput,
        call: (client, input) => client.weatherByPolygon(input),
      }),
    ),
    toDescriptor(
      featureTool(options, {
        name: "weather_by_route",
        description: `Hourly weather forecasts for selected elements along a GeoJSON LineString route. ${GEOMETRY_HINT}`,
        path: "/us/v1/wx-forecast/route-query",
        operationId: "wx_by_route_us_v1_wx_forecast_route_query_post",
        inputSchema: WxRouteInput,
        call: (client, input) => client.weatherByRoute(input),
      }),
    ),
  ];
}

export function createMcpTools(options: ClientOptions = {}): McpToolDescriptor[] {
  return [
    ...createAerodromesTools(options),
    ...createAirspaceTools(options),
    ...createObstacleTools(options),
    ...createRestrictionTools(options),
    ...createSpecialSecurityAreaTools(options),
    ...createUasOperatingAreaTools(options),
    ...createVenueTools(options),
    ...createWeatherTools(options),
  ];
}

/** Every MCP tool with its strict Zod schema and executable handler (100% endpoint coverage). */
export const MCP_TOOLS: readonly McpToolDescriptor[] = createMcpTools();

export function findTool(name: string): McpToolDescriptor | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
