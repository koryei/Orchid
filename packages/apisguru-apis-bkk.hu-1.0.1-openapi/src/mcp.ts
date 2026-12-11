import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiVersion,
  type ClientOptions,
  type Dialect,
  type OnboardDepartPosition,
  type OptimizeType,
  type ReferencesSchema,
  type TraverseMode,
  type WalkProfile,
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

/** Semantic MCP server exposing every operation of the BKK FUTAR API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bkk.hu-1.0.1-openapi";
const SERVER_VERSION = "1.0.1";

const MAX_TEXT_LENGTH = 256;
const MAX_ARRAY_LENGTH = 100;
const MAX_INPUT_DEPTH = 12;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Bounded, control-character-free text: the only string shape tools accept. */
const safeText = z
  .string()
  .min(1)
  .max(MAX_TEXT_LENGTH)
  .refine((value) => !CONTROL_CHARS.test(value), {
    message: "Control characters are not allowed",
  });

const safeTextList = z.array(safeText).max(MAX_ARRAY_LENGTH);

const finiteNumber = z.number().finite();
const boundedInt = z.number().int().finite();

const dialectSchema = z.enum(["otp", "mobile"]).describe("Reference dialect path segment");
const apiVersionSchema = z.enum(["2", "3", "4"]).describe("API version");
const referencesSchema = z
  .enum(["true", "false", "compact", "agencies", "routes", "trips", "stops", "alerts", "stations"])
  .describe("Which references to include in the response");
const traverseModeSchema = z.enum([
  "WALK",
  "BICYCLE",
  "CAR",
  "TRAM",
  "SUBWAY",
  "RAIL",
  "BUS",
  "FERRY",
  "CABLE_CAR",
  "GONDOLA",
  "FUNICULAR",
  "TRANSIT",
  "AIRPLANE",
  "TROLLEYBUS",
  "MONORAIL",
  "SUBURBAN_RAILWAY",
  "COACH",
]);
const walkProfileSchema = z.enum(["SLOW", "MID", "FAST"]);
const optimizeSchema = z.enum(["BEST", "WALK", "TRANSFERS"]);

const commonShape = {
  dialect: dialectSchema,
  appVersion: safeText.optional().describe("Client application version"),
  version: apiVersionSchema.optional(),
  includeReferences: z.array(referencesSchema).max(MAX_ARRAY_LENGTH).optional(),
  apiKey: safeText.optional().describe("Per-call API key overriding the client key"),
};

const latitude = finiteNumber.min(-90).max(90);
const longitude = finiteNumber.min(-180).max(180);
const span = finiteNumber.min(0).max(360);

const locationShape = {
  lat: latitude.optional().describe("Latitude of the search centre"),
  lon: longitude.optional().describe("Longitude of the search centre"),
  latSpan: span.optional().describe("Latitude span of the search area"),
  lonSpan: span.optional().describe("Longitude span of the search area"),
  radius: boundedInt.min(0).max(1_000_000).optional().describe("Radius in metres when spans are omitted"),
  query: safeText.optional().describe("Free-text filter"),
  minResult: boundedInt.min(0).max(10_000).optional().describe("Minimum number of returned items"),
};

const conditionalShape = {
  ifModifiedSince: boundedInt.optional().describe("Unix timestamp in seconds"),
  ifModifiedSinceHeader: safeText
    .optional()
    .describe("If-Modified-Since header value, e.g. Fri, 21 Jan 2022 09:48:43 GMT+01:00"),
};

const stopIdListSchema = safeTextList.optional();
const routeIdListSchema = safeTextList.optional();

const alertSearchSchema = z
  .object({
    ...commonShape,
    query: safeText.optional().describe("Alert header, description or id to match"),
    start: boundedInt.optional().describe("Interval start in epoch seconds"),
    end: boundedInt.optional().describe("Interval end in epoch seconds"),
    minResult: boundedInt.min(0).max(10_000).optional(),
  })
  .strict();

const arrivalsForLocationSchema = z
  .object({
    ...commonShape,
    ...locationShape,
    groupLimit: boundedInt.min(0).max(1_000).optional(),
    clientLon: longitude.optional(),
    clientLat: latitude.optional(),
    minutesBefore: boundedInt.min(0).max(1440).optional(),
    minutesAfter: boundedInt.min(0).max(1440).optional(),
    stopId: stopIdListSchema,
    includeRouteId: routeIdListSchema,
    time: boundedInt.optional(),
    onlyDepartures: z.boolean().optional(),
    limit: boundedInt.min(0).max(10_000).optional(),
  })
  .strict();

const arrivalsForStopSchema = z
  .object({
    ...commonShape,
    ...locationShape,
    minutesBefore: boundedInt.min(0).max(1440).optional(),
    minutesAfter: boundedInt.min(0).max(1440).optional(),
    stopId: stopIdListSchema,
    includeRouteId: routeIdListSchema,
    time: boundedInt.optional(),
    onlyDepartures: z.boolean().optional(),
    limit: boundedInt.min(0).max(10_000).optional(),
  })
  .strict();

const bicycleRentalSchema = z.object({ ...commonShape }).strict();

const bookingRedirectSchema = z
  .object({
    dialect: dialectSchema,
    routeId: safeText.optional(),
    directionId: safeText.optional(),
    tripId: safeText.optional(),
    serviceDate: safeText.optional(),
    boardStopId: safeText.optional(),
    alightStopId: safeText.optional(),
    version: apiVersionSchema.optional(),
    appVersion: safeText.optional(),
    apiKey: safeText.optional(),
  })
  .strict();

const metadataSchema = z
  .object({
    ...commonShape,
    time: boundedInt.optional().describe("Evaluation time in epoch seconds"),
  })
  .strict();

const multiRouteDetailsSchema = z
  .object({
    ...commonShape,
    routeId: z.array(safeText).min(1).max(MAX_ARRAY_LENGTH).describe("Route ids to fetch"),
    date: safeText.optional(),
    related: z.boolean().optional(),
  })
  .strict();

const onboardPositionSchema = z
  .object({
    lat: latitude,
    lon: longitude,
    timestamp: boundedInt,
    accuracy: finiteNumber.min(0).nullable().optional(),
    speed: finiteNumber.nullable().optional(),
  })
  .strict();

const onboardDepartSearchSchema = z
  .object({
    ...commonShape,
    positions: z.array(onboardPositionSchema).max(MAX_ARRAY_LENGTH).optional(),
  })
  .strict();

const planShape = {
  ...commonShape,
  date: safeText.optional().describe("Planning date, e.g. 2021-07-09"),
  time: safeText.optional().describe("Planning time, e.g. 11:35"),
  fromPlace: safeText.describe("Origin as name::place"),
  toPlace: safeText.describe("Destination as name::place"),
  mode: z.array(traverseModeSchema).min(1).max(MAX_ARRAY_LENGTH).describe("Traverse modes"),
  shouldBuyTickets: z.boolean().optional(),
  showIntermediateStops: z.boolean().optional(),
  arriveBy: z.boolean().optional(),
  wheelchair: z.boolean().optional(),
  triangleSafetyFactor: finiteNumber.min(0).max(1).optional(),
  triangleSlopeFactor: finiteNumber.min(0).max(1).optional(),
  triangleTimeFactor: finiteNumber.min(0).max(1).optional(),
  optimize: optimizeSchema.optional(),
  walkProfile: walkProfileSchema.optional(),
  numItineraries: boundedInt.min(0).max(100).optional(),
};

const planAccessSchema = z.object({ ...planShape }).strict();
const planTripSchema = z.object({ ...planShape }).strict();

const referencesSchemaTool = z
  .object({
    ...commonShape,
    agencyId: safeTextList.optional(),
    alertId: safeTextList.optional(),
    routeId: safeTextList.optional(),
    stopId: safeTextList.optional(),
  })
  .strict();

const routeDetailsSchema = z
  .object({
    ...commonShape,
    routeId: safeText.describe("Route id, e.g. BKK_3040"),
    date: safeText.optional(),
    related: z.boolean().optional(),
  })
  .strict();

const routeDetailsForStopSchema = z.object({ ...commonShape, stopId: safeText.optional() }).strict();

const scheduleForStopSchema = z
  .object({
    ...commonShape,
    stopId: stopIdListSchema,
    date: safeText.optional(),
    onlyDepartures: z.boolean().optional(),
  })
  .strict();

const searchSchema = z
  .object({
    ...commonShape,
    query: safeText.optional(),
    lat: latitude.optional(),
    lon: longitude.optional(),
    minResult: boundedInt.min(0).max(10_000).optional(),
  })
  .strict();

const statisticsSchema = z.object({ ...commonShape }).strict();

const stopsForLocationSchema = z.object({ ...commonShape, ...locationShape }).strict();

const ticketingSchema = z
  .object({ ...commonShape, ...conditionalShape, full: z.boolean().optional() })
  .strict();

const tripDetailsSchema = z
  .object({
    ...commonShape,
    ...conditionalShape,
    vehicleId: safeText.optional(),
    tripId: safeText.optional(),
    date: safeText.optional(),
  })
  .strict();

const vehicleForTripSchema = z
  .object({
    ...commonShape,
    ...conditionalShape,
    tripId: z.array(safeText).min(1).max(MAX_ARRAY_LENGTH),
    date: safeTextList.optional(),
  })
  .strict();

const vehiclesForLocationSchema = z
  .object({ ...commonShape, ...locationShape, ...conditionalShape })
  .strict();

const vehiclesForRouteSchema = z
  .object({
    ...commonShape,
    ...conditionalShape,
    routeId: z.array(safeText).min(1).max(MAX_ARRAY_LENGTH),
    related: z.boolean().optional(),
  })
  .strict();

const vehiclesForStopSchema = z
  .object({
    ...commonShape,
    ...conditionalShape,
    stopId: safeText,
  })
  .strict();

/**
 * Walk tool input rejecting prototype-polluting keys and hostile nesting
 * depth before Zod ever touches it (bounded work, no recursion overflow).
 */
function inspectInput(value: unknown): { ok: true } | { ok: false; reason: string } {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    if (depth > MAX_INPUT_DEPTH) {
      return { ok: false, reason: "Input nesting exceeds the allowed depth" };
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_ARRAY_LENGTH) {
        return { ok: false, reason: "Input array exceeds the allowed length" };
      }
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node)) {
        if (FORBIDDEN_KEYS.has(key.toLowerCase())) {
          return { ok: false, reason: `Forbidden key in input: ${key}` };
        }
        stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
      }
    }
  }
  return { ok: true };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const detail =
    error instanceof ApiError && error.body !== undefined && typeof error.body !== "object"
      ? ` (${String(error.body)})`
      : "";
  return {
    content: [{ type: "text", text: `${status > 0 ? `${status}: ` : ""}${message}${detail}` }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const inspection = inspectInput(input);
  if (!inspection.ok) {
    return errorResult(new Error(inspection.reason));
  }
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

function defineTool<Schema extends z.ZodTypeAny, Out>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>, options: { signal?: AbortSignal }) => Promise<Out>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, (parsed) => config.execute(parsed, {})),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "search_alerts",
      description: "Search transit alerts by header, description or id (GET alert-search).",
      method: "GET",
      path: "/{dialect}/api/where/alert-search",
      operationId: "searchAlerts",
      inputSchema: alertSearchSchema,
      execute: (parsed) =>
        client.searchAlerts({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          query: parsed.query,
          start: parsed.start,
          end: parsed.end,
          minResult: parsed.minResult,
        }),
    }),
    defineTool({
      name: "get_arrivals_and_departures_for_location",
      description: "Arrivals and departures for a map area or stop cluster (GET arrivals-and-departures-for-location).",
      method: "GET",
      path: "/{dialect}/api/where/arrivals-and-departures-for-location",
      operationId: "getArrivalsAndDeparturesForLocation",
      inputSchema: arrivalsForLocationSchema,
      execute: (parsed) =>
        client.getArrivalsAndDeparturesForLocation({
          ...parsed,
          dialect: parsed.dialect as Dialect,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
        }),
    }),
    defineTool({
      name: "get_arrivals_and_departures_for_stop",
      description: "Arrivals and departures for one or more stops (GET arrivals-and-departures-for-stop).",
      method: "GET",
      path: "/{dialect}/api/where/arrivals-and-departures-for-stop",
      operationId: "getArrivalsAndDeparturesForStop",
      inputSchema: arrivalsForStopSchema,
      execute: (parsed) =>
        client.getArrivalsAndDeparturesForStop({
          ...parsed,
          dialect: parsed.dialect as Dialect,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
        }),
    }),
    defineTool({
      name: "get_bicycle_rental_stations",
      description: "List every bicycle rental station (GET bicycle-rental).",
      method: "GET",
      path: "/{dialect}/api/where/bicycle-rental",
      operationId: "getBicycleRentalStations",
      inputSchema: bicycleRentalSchema,
      execute: (parsed) =>
        client.getBicycleRentalStations({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
        }),
    }),
    defineTool({
      name: "booking_redirect",
      description: "Redirect to the booking page of a trip (GET booking-redirect).",
      method: "GET",
      path: "/{dialect}/api/where/booking-redirect",
      operationId: "bookingRedirect",
      inputSchema: bookingRedirectSchema,
      execute: (parsed) => client.bookingRedirect(parsed),
    }),
    defineTool({
      name: "get_metadata",
      description: "Server metadata including validity period and bounding box (GET metadata).",
      method: "GET",
      path: "/{dialect}/api/where/metadata",
      operationId: "getMetadata",
      inputSchema: metadataSchema,
      execute: (parsed) =>
        client.getMetadata({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          time: parsed.time,
        }),
    }),
    defineTool({
      name: "get_multi_route_details",
      description: "Details for several routes at once (GET multi-route-details).",
      method: "GET",
      path: "/{dialect}/api/where/multi-route-details",
      operationId: "getMultiRouteDetails",
      inputSchema: multiRouteDetailsSchema,
      execute: (parsed) =>
        client.getMultiRouteDetails({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          routeId: parsed.routeId,
          date: parsed.date,
          related: parsed.related,
        }),
    }),
    defineTool({
      name: "search_for_onboard_depart_vehicles",
      description: "Vehicles matching the passenger's onboard route (POST onboard-depart-search).",
      method: "POST",
      path: "/{dialect}/api/where/onboard-depart-search",
      operationId: "searchForOnboardDepartVehicles",
      inputSchema: onboardDepartSearchSchema,
      execute: (parsed) =>
        client.searchForOnboardDepartVehicles({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          positions: parsed.positions as readonly OnboardDepartPosition[] | undefined,
        }),
    }),
    defineTool({
      name: "plan_access",
      description: "Plan an accessible trip between two places (GET plan-access).",
      method: "GET",
      path: "/{dialect}/api/where/plan-access",
      operationId: "planAccess",
      inputSchema: planAccessSchema,
      execute: (parsed) =>
        client.planAccess({
          ...parsed,
          dialect: parsed.dialect as Dialect,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          mode: parsed.mode as readonly TraverseMode[],
          optimize: parsed.optimize as OptimizeType | undefined,
          walkProfile: parsed.walkProfile as WalkProfile | undefined,
        }),
    }),
    defineTool({
      name: "plan_trip",
      description: "Plan a trip between two places with the requested modes (GET plan-trip).",
      method: "GET",
      path: "/{dialect}/api/where/plan-trip",
      operationId: "planTrip",
      inputSchema: planTripSchema,
      execute: (parsed) =>
        client.planTrip({
          ...parsed,
          dialect: parsed.dialect as Dialect,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          mode: parsed.mode as readonly TraverseMode[],
          optimize: parsed.optimize as OptimizeType | undefined,
          walkProfile: parsed.walkProfile as WalkProfile | undefined,
        }),
    }),
    defineTool({
      name: "get_references",
      description: "Resolve ids to full transit references (GET references).",
      method: "GET",
      path: "/{dialect}/api/where/references",
      operationId: "getReferences",
      inputSchema: referencesSchemaTool,
      execute: (parsed) =>
        client.getReferences({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          agencyId: parsed.agencyId,
          alertId: parsed.alertId,
          routeId: parsed.routeId,
          stopId: parsed.stopId,
        }),
    }),
    defineTool({
      name: "get_route_details",
      description: "Details, variants and alerts of one route (GET route-details).",
      method: "GET",
      path: "/{dialect}/api/where/route-details",
      operationId: "getRouteDetails",
      inputSchema: routeDetailsSchema,
      execute: (parsed) =>
        client.getRouteDetails({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          routeId: parsed.routeId,
          date: parsed.date,
          related: parsed.related,
        }),
    }),
    defineTool({
      name: "get_route_details_for_stop",
      description: "Every route serving a stop and its sibling stops (GET route-details-for-stop).",
      method: "GET",
      path: "/{dialect}/api/where/route-details-for-stop",
      operationId: "getRouteDetailsForStop",
      inputSchema: routeDetailsForStopSchema,
      execute: (parsed) =>
        client.getRouteDetailsForStop({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          stopId: parsed.stopId,
        }),
    }),
    defineTool({
      name: "get_schedule_for_stop",
      description: "Timetable of a stop for a given date (GET schedule-for-stop).",
      method: "GET",
      path: "/{dialect}/api/where/schedule-for-stop",
      operationId: "getScheduleForStop",
      inputSchema: scheduleForStopSchema,
      execute: (parsed) =>
        client.getScheduleForStop({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          stopId: parsed.stopId,
          date: parsed.date,
          onlyDepartures: parsed.onlyDepartures,
        }),
    }),
    defineTool({
      name: "search",
      description: "Search alerts, stops and routes by text or map centre (GET search).",
      method: "GET",
      path: "/{dialect}/api/where/search",
      operationId: "search",
      inputSchema: searchSchema,
      execute: (parsed) =>
        client.search({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          query: parsed.query,
          lat: parsed.lat,
          lon: parsed.lon,
          minResult: parsed.minResult,
        }),
    }),
    defineTool({
      name: "get_statistics",
      description: "Simple health probe answering OK (GET statistics).",
      method: "GET",
      path: "/{dialect}/api/where/statistics",
      operationId: "getStatistics",
      inputSchema: statisticsSchema,
      execute: (parsed) =>
        client.getStatistics({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
        }),
    }),
    defineTool({
      name: "get_stops_for_location",
      description: "Stops around a coordinate or inside a bounding box (GET stops-for-location).",
      method: "GET",
      path: "/{dialect}/api/where/stops-for-location",
      operationId: "getStopsForLocation",
      inputSchema: stopsForLocationSchema,
      execute: (parsed) =>
        client.getStopsForLocation({
          ...parsed,
          dialect: parsed.dialect as Dialect,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
        }),
    }),
    defineTool({
      name: "get_ticketing_data",
      description: "Ticketing locations and products, optionally only changed ones (GET ticketing-locations).",
      method: "GET",
      path: "/{dialect}/api/where/ticketing-locations",
      operationId: "getTicketingData",
      inputSchema: ticketingSchema,
      execute: (parsed) =>
        client.getTicketingData({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          ifModifiedSince: parsed.ifModifiedSince,
          ifModifiedSinceHeader: parsed.ifModifiedSinceHeader,
          full: parsed.full,
        }),
    }),
    defineTool({
      name: "get_trip_details",
      description: "Detailed stop times of a trip by id or vehicle (GET trip-details).",
      method: "GET",
      path: "/{dialect}/api/where/trip-details",
      operationId: "getTripDetails",
      inputSchema: tripDetailsSchema,
      execute: (parsed) =>
        client.getTripDetails({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          ifModifiedSince: parsed.ifModifiedSince,
          ifModifiedSinceHeader: parsed.ifModifiedSinceHeader,
          vehicleId: parsed.vehicleId,
          tripId: parsed.tripId,
          date: parsed.date,
        }),
    }),
    defineTool({
      name: "get_vehicle_for_trip",
      description: "Vehicles realising the given trips (GET vehicle-for-trip).",
      method: "GET",
      path: "/{dialect}/api/where/vehicle-for-trip",
      operationId: "getVehicleForTrip",
      inputSchema: vehicleForTripSchema,
      execute: (parsed) =>
        client.getVehicleForTrip({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          ifModifiedSince: parsed.ifModifiedSince,
          ifModifiedSinceHeader: parsed.ifModifiedSinceHeader,
          tripId: parsed.tripId,
          date: parsed.date,
        }),
    }),
    defineTool({
      name: "get_vehicles_for_location",
      description: "Vehicles around a coordinate or inside a bounding box (GET vehicles-for-location).",
      method: "GET",
      path: "/{dialect}/api/where/vehicles-for-location",
      operationId: "getVehiclesForLocation",
      inputSchema: vehiclesForLocationSchema,
      execute: (parsed) =>
        client.getVehiclesForLocation({
          ...parsed,
          dialect: parsed.dialect as Dialect,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
        }),
    }),
    defineTool({
      name: "get_vehicles_for_route",
      description: "Vehicles serving the given routes (GET vehicles-for-route).",
      method: "GET",
      path: "/{dialect}/api/where/vehicles-for-route",
      operationId: "getVehiclesForRoute",
      inputSchema: vehiclesForRouteSchema,
      execute: (parsed) =>
        client.getVehiclesForRoute({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          ifModifiedSince: parsed.ifModifiedSince,
          ifModifiedSinceHeader: parsed.ifModifiedSinceHeader,
          routeId: parsed.routeId,
          related: parsed.related,
        }),
    }),
    defineTool({
      name: "get_vehicles_for_stop",
      description: "Vehicles serving a stop (GET vehicles-for-stop).",
      method: "GET",
      path: "/{dialect}/api/where/vehicles-for-stop",
      operationId: "getVehiclesForStop",
      inputSchema: vehiclesForStopSchema,
      execute: (parsed) =>
        client.getVehiclesForStop({
          dialect: parsed.dialect as Dialect,
          appVersion: parsed.appVersion,
          version: parsed.version as ApiVersion | undefined,
          includeReferences: parsed.includeReferences as readonly ReferencesSchema[] | undefined,
          apiKey: parsed.apiKey,
          ifModifiedSince: parsed.ifModifiedSince,
          ifModifiedSinceHeader: parsed.ifModifiedSinceHeader,
          stopId: parsed.stopId,
        }),
    }),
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
