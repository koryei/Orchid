/**
 * Semantic MCP server for the PTV Timetable API (version 3).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link PtvClient}.
 */
import { z } from "zod";
import {
  PtvClient,
  type ClientConfig,
  type DeparturesResponse,
  type DirectionsResponse,
  type DisruptionModesResponse,
  type DisruptionResponse,
  type DisruptionsResponse,
  type FareEstimate,
  type OutletResponse,
  type RouteResponse,
  type RouteTypesResponse,
  type RunResponse,
  type RunsResponse,
  type SearchResult,
  type StopResponse,
  type StopsByDistanceResponse,
  type StopsOnRouteResponse,
  type StoppingPattern,
} from "./client.js";

const routeType = z
  .union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
  .describe("Transport mode: 0 train, 1 tram, 2 bus, 3 V/Line, 4 night bus.");

const routeTypesList = z
  .array(routeType)
  .describe("Filter by one or more transport modes.")
  .optional();

const stopId = z.number().int().describe("Stop identifier, as returned by the Stops API.");
const routeId = z.number().int().describe("Route identifier, as returned by the Routes API.");
const routeIdString = z.string().min(1).describe("Route identifier (may be alphanumeric on departures endpoints).");
const directionId = z.number().int().describe("Direction of travel identifier, as returned by the Directions API.");
const runRef = z.string().min(1).describe("Alphanumeric trip/service run identifier.");
const disruptionId = z.number().int().describe("Disruption identifier, as returned by the Disruptions API.");
const expand = z
  .array(
    z.enum([
      "All",
      "Stop",
      "Route",
      "Run",
      "Direction",
      "Disruption",
      "VehicleDescriptor",
      "VehiclePosition",
      "None",
    ])
  )
  .describe("Objects to return in full (expanded).");
const disruptionStatus = z.enum(["current", "planned"]).describe("Filter by disruption status.").optional();
const dateUtc = z.string().describe("ISO 8601 UTC date and time.").optional();

const departuresQueryShape = {
  platform_numbers: z.array(z.number().int()).describe("Filter by platform number at the stop.").optional(),
  direction_id: directionId.optional(),
  gtfs: z.boolean().describe("Treat the stop identifier as a GTFS stop id.").optional(),
  date_utc: dateUtc,
  max_results: z.number().int().describe("Maximum number of results returned.").optional(),
  include_cancelled: z.boolean().describe("Include cancelled services (metropolitan train only).").optional(),
  look_backwards: z
    .boolean()
    .describe("Filter runs whose departures arrive before date_utc. Requires max_results > 0.")
    .optional(),
  expand: expand.optional(),
  include_geopath: z.boolean().describe("Include the route geopath in the response.").optional(),
};

const runsQueryShape = {
  expand: expand.optional(),
  date_utc: dateUtc,
  include_geopath: z.boolean().describe("Include geopath data in the response.").optional(),
};

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: PtvClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

function tool<TInput, TOutput>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>,
  handler: (input: TInput, context: McpToolContext) => Promise<TOutput>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input, context) => handler(inputSchema.parse(input), context),
  };
}

export const MCP_TOOLS: readonly McpTool[] = [
  tool(
    "ptv_departuresForStop",
    "View departures for all routes from a stop of a given transport mode.",
    "GET",
    "/v3/departures/route_type/{route_type}/stop/{stop_id}",
    "Departures_GetForStop",
    z.object({ route_type: routeType, stop_id: stopId, ...departuresQueryShape }).strict(),
    (input: { route_type: 0 | 1 | 2 | 3 | 4; stop_id: number } & z.infer<z.ZodObject<typeof departuresQueryShape>>, { client }): Promise<DeparturesResponse> => {
      const { route_type, stop_id, ...query } = input;
      return client.departuresForStop(route_type, stop_id, query);
    }
  ),
  tool(
    "ptv_departuresForStopAndRoute",
    "View departures for a specific route from a stop.",
    "GET",
    "/v3/departures/route_type/{route_type}/stop/{stop_id}/route/{route_id}",
    "Departures_GetForStopAndRoute",
    z.object({ route_type: routeType, stop_id: stopId, route_id: routeIdString, ...departuresQueryShape }).strict(),
    (input: { route_type: 0 | 1 | 2 | 3 | 4; stop_id: number; route_id: string } & z.infer<z.ZodObject<typeof departuresQueryShape>>, { client }): Promise<DeparturesResponse> => {
      const { route_type, stop_id, route_id, ...query } = input;
      return client.departuresForStopAndRoute(route_type, stop_id, route_id, query);
    }
  ),
  tool(
    "ptv_directionsForRoute",
    "View the directions that a route travels in.",
    "GET",
    "/v3/directions/route/{route_id}",
    "Directions_ForRoute",
    z.object({ route_id: routeId }).strict(),
    (input: { route_id: number }, { client }): Promise<DirectionsResponse> => client.directionsForRoute(input.route_id)
  ),
  tool(
    "ptv_directionsForDirection",
    "View all routes that travel in the specified direction.",
    "GET",
    "/v3/directions/{direction_id}",
    "Directions_ForDirection",
    z.object({ direction_id: directionId }).strict(),
    (input: { direction_id: number }, { client }): Promise<DirectionsResponse> =>
      client.directionsForDirection(input.direction_id)
  ),
  tool(
    "ptv_directionsForDirectionAndType",
    "View all routes of a particular type for a direction of travel.",
    "GET",
    "/v3/directions/{direction_id}/route_type/{route_type}",
    "Directions_ForDirectionAndType",
    z.object({ direction_id: directionId, route_type: routeType }).strict(),
    (input: { direction_id: number; route_type: 0 | 1 | 2 | 3 | 4 }, { client }): Promise<DirectionsResponse> =>
      client.directionsForDirectionAndType(input.direction_id, input.route_type)
  ),
  tool(
    "ptv_disruptions",
    "View all disruptions for all route types, optionally filtered.",
    "GET",
    "/v3/disruptions",
    "Disruptions_GetAllDisruptions",
    z
      .object({
        route_types: routeTypesList,
        disruption_modes: z.array(z.number().int()).describe("Filter by disruption mode identifiers.").optional(),
        disruption_status: disruptionStatus,
      })
      .strict(),
    (input: { route_types?: readonly (0 | 1 | 2 | 3 | 4)[]; disruption_modes?: readonly number[]; disruption_status?: "current" | "planned" }, { client }): Promise<DisruptionsResponse> =>
      client.disruptions(input)
  ),
  tool(
    "ptv_disruptionModes",
    "Get all disruption modes.",
    "GET",
    "/v3/disruptions/modes",
    "Disruptions_GetDisruptionModes",
    z.object({}).strict(),
    (_input: Record<string, never>, { client }): Promise<DisruptionModesResponse> => client.disruptionModes()
  ),
  tool(
    "ptv_disruptionsByRoute",
    "View all disruptions for a particular route.",
    "GET",
    "/v3/disruptions/route/{route_id}",
    "Disruptions_GetDisruptionsByRoute",
    z.object({ route_id: routeId, disruption_status: disruptionStatus }).strict(),
    (input: { route_id: number; disruption_status?: "current" | "planned" }, { client }): Promise<DisruptionsResponse> =>
      client.disruptionsForRoute(input.route_id, input.disruption_status)
  ),
  tool(
    "ptv_disruptionsByRouteAndStop",
    "View all disruptions for a particular route and stop.",
    "GET",
    "/v3/disruptions/route/{route_id}/stop/{stop_id}",
    "Disruptions_GetDisruptionsByRouteAndStop",
    z.object({ route_id: routeId, stop_id: stopId, disruption_status: disruptionStatus }).strict(),
    (input: { route_id: number; stop_id: number; disruption_status?: "current" | "planned" }, { client }): Promise<DisruptionsResponse> =>
      client.disruptionsForRouteAndStop(input.route_id, input.stop_id, input.disruption_status)
  ),
  tool(
    "ptv_disruptionsByStop",
    "View all disruptions for a particular stop.",
    "GET",
    "/v3/disruptions/stop/{stop_id}",
    "Disruptions_GetDisruptionsByStop",
    z.object({ stop_id: stopId, disruption_status: disruptionStatus }).strict(),
    (input: { stop_id: number; disruption_status?: "current" | "planned" }, { client }): Promise<DisruptionsResponse> =>
      client.disruptionsForStop(input.stop_id, input.disruption_status)
  ),
  tool(
    "ptv_disruption",
    "View a specific disruption.",
    "GET",
    "/v3/disruptions/{disruption_id}",
    "Disruptions_GetDisruptionById",
    z.object({ disruption_id: disruptionId }).strict(),
    (input: { disruption_id: number }, { client }): Promise<DisruptionResponse> => client.disruption(input.disruption_id)
  ),
  tool(
    "ptv_fareEstimate",
    "Estimate a fare by zone.",
    "GET",
    "/v3/fare_estimate/min_zone/{minZone}/max_zone/{maxZone}",
    "FareEstimate_GetFareEstimateByZone",
    z
      .object({
        minZone: z.number().int().describe("Minimum zone travelled through."),
        maxZone: z.number().int().describe("Maximum zone travelled through."),
        journey_touch_on_utc: z.string().describe("Journey touch on time in ISO 8601 UTC format.").optional(),
        journey_touch_off_utc: z.string().describe("Journey touch off time in ISO 8601 UTC format.").optional(),
        is_journey_in_free_tram_zone: z.boolean().describe("Indicates the journey is inside the free tram zone.").optional(),
        travelled_route_types: z.array(routeType).describe("Transport modes travelled through.").optional(),
      })
      .strict(),
    (input: {
      minZone: number;
      maxZone: number;
      journey_touch_on_utc?: string;
      journey_touch_off_utc?: string;
      is_journey_in_free_tram_zone?: boolean;
      travelled_route_types?: readonly (0 | 1 | 2 | 3 | 4)[];
    }, { client }): Promise<FareEstimate> => {
      const { minZone, maxZone, ...query } = input;
      return client.fareEstimate(minZone, maxZone, query);
    }
  ),
  tool(
    "ptv_outlets",
    "List all myki ticket outlets.",
    "GET",
    "/v3/outlets",
    "Outlets_GetAllOutlets",
    z.object({ max_results: z.number().int().describe("Maximum number of results (default 30).").optional() }).strict(),
    (input: { max_results?: number }, { client }): Promise<OutletResponse> => client.outlets(input.max_results)
  ),
  tool(
    "ptv_outletsByGeolocation",
    "List ticket outlets near a specific location.",
    "GET",
    "/v3/outlets/location/{latitude},{longitude}",
    "Outlets_GetOutletsByGeolocation",
    z
      .object({
        latitude: z.number().describe("Geographic coordinate of latitude."),
        longitude: z.number().describe("Geographic coordinate of longitude."),
        max_distance: z.number().describe("Maximum distance in metres (default 300).").optional(),
        max_results: z.number().int().describe("Maximum number of results (default 30).").optional(),
      })
      .strict(),
    (input: { latitude: number; longitude: number; max_distance?: number; max_results?: number }, { client }): Promise<OutletResponse> =>
      client.outletsNear(input.latitude, input.longitude, input.max_distance, input.max_results)
  ),
  tool(
    "ptv_patternByRun",
    "View the stopping pattern for a specific trip/service run.",
    "GET",
    "/v3/pattern/run/{run_ref}/route_type/{route_type}",
    "Patterns_GetPatternByRun",
    z
      .object({
        run_ref: runRef,
        route_type: routeType,
        expand,
        stop_id: stopId.optional(),
        date_utc: dateUtc,
        include_skipped_stops: z.boolean().describe("Include skipped stops in the pattern.").optional(),
        include_geopath: z.boolean().describe("Include geopath data in the response.").optional(),
      })
      .strict(),
    (input: {
      run_ref: string;
      route_type: 0 | 1 | 2 | 3 | 4;
      expand: readonly ("All" | "Stop" | "Route" | "Run" | "Direction" | "Disruption" | "VehicleDescriptor" | "VehiclePosition" | "None")[];
      stop_id?: number;
      date_utc?: string;
      include_skipped_stops?: boolean;
      include_geopath?: boolean;
    }, { client }): Promise<StoppingPattern> => {
      const { run_ref, route_type, ...query } = input;
      return client.patternForRun(run_ref, route_type, query);
    }
  ),
  tool(
    "ptv_routeTypes",
    "View all route types (transport modes) and their names.",
    "GET",
    "/v3/route_types",
    "RouteTypes_GetRouteTypes",
    z.object({}).strict(),
    (_input: Record<string, never>, { client }): Promise<RouteTypesResponse> => client.routeTypes()
  ),
  tool(
    "ptv_routes",
    "View route names and numbers for all routes, optionally filtered.",
    "GET",
    "/v3/routes",
    "Routes_OneOrMoreRoutes",
    z
      .object({
        route_types: routeTypesList,
        route_name: z.string().describe("Partial route name filter.").optional(),
      })
      .strict(),
    (input: { route_types?: readonly (0 | 1 | 2 | 3 | 4)[]; route_name?: string }, { client }): Promise<RouteResponse> =>
      client.routes(input)
  ),
  tool(
    "ptv_route",
    "View route name and number for a specific route id.",
    "GET",
    "/v3/routes/{route_id}",
    "Routes_RouteFromId",
    z
      .object({
        route_id: routeId,
        include_geopath: z.boolean().describe("Include geopath data in the response.").optional(),
        geopath_utc: z.string().describe("Filter geopaths by ISO 8601 UTC date.").optional(),
      })
      .strict(),
    (input: { route_id: number; include_geopath?: boolean; geopath_utc?: string }, { client }): Promise<RouteResponse> => {
      const { route_id, ...query } = input;
      return client.route(route_id, query);
    }
  ),
  tool(
    "ptv_runsForRoute",
    "View all trip/service runs for a specific route id.",
    "GET",
    "/v3/runs/route/{route_id}",
    "Runs_ForRoute",
    z.object({ route_id: routeId, ...runsQueryShape }).strict(),
    (input: { route_id: number } & z.infer<z.ZodObject<typeof runsQueryShape>>, { client }): Promise<RunsResponse> => {
      const { route_id, ...query } = input;
      return client.runsForRoute(route_id, query);
    }
  ),
  tool(
    "ptv_runsForRouteAndType",
    "View all trip/service runs for a specific route id and route type.",
    "GET",
    "/v3/runs/route/{route_id}/route_type/{route_type}",
    "Runs_ForRouteAndRouteType",
    z.object({ route_id: routeId, route_type: routeType, expand, date_utc: dateUtc }).strict(),
    (input: {
      route_id: number;
      route_type: 0 | 1 | 2 | 3 | 4;
      expand: readonly ("All" | "Stop" | "Route" | "Run" | "Direction" | "Disruption" | "VehicleDescriptor" | "VehiclePosition" | "None")[];
      date_utc?: string;
    }, { client }): Promise<RunsResponse> =>
      client.runsForRouteAndType(input.route_id, input.route_type, { expand: input.expand, date_utc: input.date_utc })
  ),
  tool(
    "ptv_run",
    "View all trip/service run details for a specific run_ref.",
    "GET",
    "/v3/runs/{run_ref}",
    "Runs_ForRun",
    z.object({ run_ref: runRef, expand, date_utc: dateUtc, include_geopath: z.boolean().describe("Include geopath data.").optional() }).strict(),
    (input: {
      run_ref: string;
      expand: readonly ("All" | "Stop" | "Route" | "Run" | "Direction" | "Disruption" | "VehicleDescriptor" | "VehiclePosition" | "None")[];
      date_utc?: string;
      include_geopath?: boolean;
    }, { client }): Promise<RunsResponse> =>
      client.run(input.run_ref, { expand: input.expand, date_utc: input.date_utc, include_geopath: input.include_geopath })
  ),
  tool(
    "ptv_runForType",
    "View the trip/service run for a specific run_ref and route type.",
    "GET",
    "/v3/runs/{run_ref}/route_type/{route_type}",
    "Runs_ForRunAndRouteType",
    z.object({ run_ref: runRef, route_type: routeType, expand, date_utc: dateUtc, include_geopath: z.boolean().describe("Include geopath data.").optional() }).strict(),
    (input: {
      run_ref: string;
      route_type: 0 | 1 | 2 | 3 | 4;
      expand: readonly ("All" | "Stop" | "Route" | "Run" | "Direction" | "Disruption" | "VehicleDescriptor" | "VehiclePosition" | "None")[];
      date_utc?: string;
      include_geopath?: boolean;
    }, { client }): Promise<RunResponse> =>
      client.runForType(input.run_ref, input.route_type, {
        expand: input.expand,
        date_utc: input.date_utc,
        include_geopath: input.include_geopath,
      })
  ),
  tool(
    "ptv_search",
    "View stops, routes and myki ticket outlets that match the search term.",
    "GET",
    "/v3/search/{search_term}",
    "Search_Search",
    z
      .object({
        search_term: z.string().min(1).describe("Search text."),
        route_types: routeTypesList,
        latitude: z.number().describe("Filter by geographic coordinate of latitude.").optional(),
        longitude: z.number().describe("Filter by geographic coordinate of longitude.").optional(),
        max_distance: z.number().describe("Maximum distance in metres from the location.").optional(),
        include_addresses: z.boolean().describe("Placeholder for future development.").optional(),
        include_outlets: z.boolean().describe("Include outlets in the response (default true).").optional(),
        match_stop_by_suburb: z.boolean().describe("Find stops by suburb in the search term.").optional(),
        match_route_by_suburb: z.boolean().describe("Find routes by suburb in the search term.").optional(),
        match_stop_by_gtfs_stop_id: z.boolean().describe("Search stops by GTFS stop id.").optional(),
      })
      .strict(),
    (input: {
      search_term: string;
      route_types?: readonly (0 | 1 | 2 | 3 | 4)[];
      latitude?: number;
      longitude?: number;
      max_distance?: number;
      include_addresses?: boolean;
      include_outlets?: boolean;
      match_stop_by_suburb?: boolean;
      match_route_by_suburb?: boolean;
      match_stop_by_gtfs_stop_id?: boolean;
    }, { client }): Promise<SearchResult> => {
      const { search_term, ...query } = input;
      return client.search(search_term, query);
    }
  ),
  tool(
    "ptv_stopsByGeolocation",
    "View all stops near a specific location.",
    "GET",
    "/v3/stops/location/{latitude},{longitude}",
    "Stops_StopsByGeolocation",
    z
      .object({
        latitude: z.number().describe("Geographic coordinate of latitude."),
        longitude: z.number().describe("Geographic coordinate of longitude."),
        route_types: routeTypesList,
        max_results: z.number().int().describe("Maximum number of results (default 30).").optional(),
        max_distance: z.number().describe("Maximum distance in metres (default 300).").optional(),
        stop_disruptions: z.boolean().describe("Include stop disruption information.").optional(),
      })
      .strict(),
    (input: {
      latitude: number;
      longitude: number;
      route_types?: readonly (0 | 1 | 2 | 3 | 4)[];
      max_results?: number;
      max_distance?: number;
      stop_disruptions?: boolean;
    }, { client }): Promise<StopsByDistanceResponse> => {
      const { latitude, longitude, ...query } = input;
      return client.stopsNear(latitude, longitude, query);
    }
  ),
  tool(
    "ptv_stopsForRoute",
    "View all stops on a specific route.",
    "GET",
    "/v3/stops/route/{route_id}/route_type/{route_type}",
    "Stops_StopsForRoute",
    z
      .object({
        route_id: routeId,
        route_type: routeType,
        direction_id: directionId.optional(),
        stop_disruptions: z.boolean().describe("Include stop disruption information.").optional(),
        include_geopath: z.boolean().describe("Include geopath data.").optional(),
        geopath_utc: z.string().describe("Filter geopaths by ISO 8601 UTC date.").optional(),
      })
      .strict(),
    (input: {
      route_id: number;
      route_type: 0 | 1 | 2 | 3 | 4;
      direction_id?: number;
      stop_disruptions?: boolean;
      include_geopath?: boolean;
      geopath_utc?: string;
    }, { client }): Promise<StopsOnRouteResponse> => {
      const { route_id, route_type, ...query } = input;
      return client.stopsForRoute(route_id, route_type, query);
    }
  ),
  tool(
    "ptv_stopDetails",
    "View facilities at a specific stop (Metro and V/Line stations only).",
    "GET",
    "/v3/stops/{stop_id}/route_type/{route_type}",
    "Stops_StopDetails",
    z
      .object({
        stop_id: stopId,
        route_type: routeType,
        stop_location: z.boolean().describe("Include stop location information.").optional(),
        stop_amenities: z.boolean().describe("Include stop amenity information.").optional(),
        stop_accessibility: z.boolean().describe("Include stop accessibility information.").optional(),
        stop_contact: z.boolean().describe("Include stop contact information.").optional(),
        stop_ticket: z.boolean().describe("Include stop ticket information.").optional(),
        gtfs: z.boolean().describe("Indicates whether stop_id is a GTFS id.").optional(),
        stop_staffing: z.boolean().describe("Include stop staffing information.").optional(),
        stop_disruptions: z.boolean().describe("Include stop disruption information.").optional(),
      })
      .strict(),
    (input: {
      stop_id: number;
      route_type: 0 | 1 | 2 | 3 | 4;
      stop_location?: boolean;
      stop_amenities?: boolean;
      stop_accessibility?: boolean;
      stop_contact?: boolean;
      stop_ticket?: boolean;
      gtfs?: boolean;
      stop_staffing?: boolean;
      stop_disruptions?: boolean;
    }, { client }): Promise<StopResponse> => {
      const { stop_id, route_type, ...query } = input;
      return client.stopDetails(stop_id, route_type, query);
    }
  ),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new PtvClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const found = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`Unknown MCP tool: ${name}`);
  return found.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((entry) => ({
    name: entry.name,
    description: entry.description,
    inputSchema: entry.inputSchema,
  }));
}
