import { z } from "zod";
import {
  ApiError,
  CARGO_PRODUCT_CODES,
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type Json,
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

/** Semantic MCP server exposing every operation of the Lufthansa Public API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-lufthansa.com-public-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const acceptField = z
  .string()
  .min(1)
  .optional()
  .describe('Accept header: "application/json" (default) or "application/xml"');
const limitField = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .describe("Number of records returned per request (default 20, maximum 100)");
const offsetField = z
  .string()
  .regex(/^\d+$/)
  .optional()
  .describe("Number of records skipped (default 0)");
const langField = z.string().min(2).optional().describe("2-letter ISO 3166-1 language code");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve(errorResult(parsed.error));
  }
  return execute(parsed.data).then(textResult, errorResult);
}

function defineTool<Schema extends z.ZodTypeAny>(config: {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(config.inputSchema, input, (parsed) => config.execute(parsed)),
  };
}

const cargoRouteSchema = z
  .object({
    origin: z.string().length(3).describe("Departure airport IATA code, e.g. FRA"),
    destination: z.string().length(3).describe("Arrival airport IATA code, e.g. HKG"),
    fromDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Departure date in the local time of the departure airport (yyyy-MM-dd)"),
    productCode: z.enum(CARGO_PRODUCT_CODES).describe("Cargo product code, e.g. YNZ"),
    accept: acceptField,
  })
  .strict();

const cargoTrackingSchema = z
  .object({
    aWBPrefix: z
      .string()
      .regex(/^\d{3}$/)
      .describe('Airline owner of the AWB, e.g. "020" for Lufthansa Cargo'),
    aWBNumber: z.string().regex(/^\d{8}$/).describe("Air Waybill number, e.g. 08002050"),
    accept: acceptField,
  })
  .strict();

const loungesSchema = z
  .object({
    location: z.string().min(3).describe("3-letter IATA airport or city code, e.g. ZRH"),
    cabinClass: z.enum(["M", "E", "C", "F"]).optional().describe("Cabin class: M, E, C or F"),
    tierCode: z
      .enum(["FTL", "SGC", "SEN", "HON"])
      .optional()
      .describe("Frequent flyer level: FTL, SGC, SEN or HON"),
    lang: langField,
    accept: acceptField,
  })
  .strict();

const seatmapsSchema = z
  .object({
    flightNumber: z.string().min(3).describe("Flight number including carrier code, e.g. LH2037"),
    origin: z.string().length(3).describe("Departure airport IATA code, e.g. TXL"),
    destination: z.string().length(3).describe("Destination airport IATA code, e.g. MUC"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Departure date (YYYY-MM-DD)"),
    cabinClass: z.enum(["M", "E", "C", "F"]).describe("Cabin class: M, E, C or F"),
    accept: acceptField,
  })
  .strict();

const airportWindowSchema = z
  .object({
    airportCode: z.string().length(3).describe("3-letter IATA airport code, e.g. ZRH"),
    fromDateTime: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
      .describe("Start of the time range in the airport local time (YYYY-MM-DDTHH:mm)"),
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const routeStatusSchema = z
  .object({
    origin: z.string().length(3).describe("3-letter IATA origin airport code, e.g. FRA"),
    destination: z.string().length(3).describe("3-letter IATA destination airport code, e.g. JFK"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Departure date (YYYY-MM-DD)"),
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const flightStatusSchema = z
  .object({
    flightNumber: z.string().min(3).describe("Flight number including carrier code, e.g. LH400"),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Departure date (YYYY-MM-DD)"),
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const schedulesSchema = z
  .object({
    origin: z.string().length(3).describe("Departure airport IATA code, e.g. ZRH"),
    destination: z.string().length(3).describe("Destination airport IATA code, e.g. FRA"),
    fromDateTime: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/)
      .describe("Local departure date (YYYY-MM-DD) or date and time (YYYY-MM-DDTHH:mm)"),
    directFlights: z.boolean().optional().describe("Show only direct flights (false=0, true=1)"),
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const aircraftSchema = z
  .object({
    aircraftCode: z.string().min(1).describe("3-character IATA aircraft code, e.g. 33P"),
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const airlinesSchema = z
  .object({
    airlineCode: z.string().min(2).describe("2-character IATA airline/carrier code, e.g. LH"),
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const nearestSchema = z
  .object({
    latitude: z.number().int().min(-90).max(90).describe("Latitude in decimal degrees"),
    longitude: z.number().int().min(-180).max(180).describe("Longitude in decimal degrees"),
    lang: langField,
    accept: acceptField,
  })
  .strict();

const airportsSchema = z
  .object({
    airportCode: z.string().length(3).describe("3-letter IATA airport code, e.g. TXL"),
    lang: langField,
    limit: limitField,
    offset: offsetField,
    LHoperated: z.boolean().optional().describe("Restrict to locations with flights operated by LH"),
    accept: acceptField,
  })
  .strict();

const citiesSchema = z
  .object({
    cityCode: z.string().length(3).describe("3-letter IATA city code, e.g. BER"),
    lang: langField,
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

const countriesSchema = z
  .object({
    countryCode: z.string().length(2).describe("2-letter ISO 3166-1 country code, e.g. DK"),
    lang: langField,
    limit: limitField,
    offset: offsetField,
    accept: acceptField,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    defineTool({
      name: "cargo_get_route",
      description:
        "Retrieve all possible direct and connecting cargo flights between two airports on a date from GET /cargo/getRoute/{origin}-{destination}/{fromDate}/{productCode}.",
      method: "GET",
      path: "/cargo/getRoute/{origin}-{destination}/{fromDate}/{productCode}",
      operationId: "CargoGetRouteFromDateProductCodeByOriginAndDestinationGet",
      inputSchema: cargoRouteSchema,
      execute: (parsed) =>
        client.cargoGetRoute(
          {
            origin: parsed.origin,
            destination: parsed.destination,
            fromDate: parsed.fromDate,
            productCode: parsed.productCode,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "cargo_shipment_tracking",
      description:
        "Retrieve shipment or flight status information for an air waybill from GET /cargo/shipmentTracking/{aWBPrefix}-{aWBNumber}.",
      method: "GET",
      path: "/cargo/shipmentTracking/{aWBPrefix}-{aWBNumber}",
      operationId: "CargoShipmentTrackingByAWBPrefixAndAWBNumberGet",
      inputSchema: cargoTrackingSchema,
      execute: (parsed) =>
        client.cargoShipmentTracking(
          { aWBPrefix: parsed.aWBPrefix, aWBNumber: parsed.aWBNumber },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "offers_lounges",
      description: "Lounge information for an airport or city from GET /offers/lounges/{location}.",
      method: "GET",
      path: "/offers/lounges/{location}",
      operationId: "OffersLoungesByLocationGet",
      inputSchema: loungesSchema,
      execute: (parsed) =>
        client.lounges(
          {
            location: parsed.location,
            cabinClass: parsed.cabinClass,
            tierCode: parsed.tierCode,
            lang: parsed.lang,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "offers_seatmaps",
      description:
        "Cabin layout and seat characteristics for a flight from GET /offers/seatmaps/{flightNumber}/{origin}/{destination}/{date}/{cabinClass}.",
      method: "GET",
      path: "/offers/seatmaps/{flightNumber}/{origin}/{destination}/{date}/{cabinClass}",
      operationId: "OffersSeatmapsDestinationDateCabinClassByFlightNumberAndOriginGet",
      inputSchema: seatmapsSchema,
      execute: (parsed) =>
        client.seatmaps(
          {
            flightNumber: parsed.flightNumber,
            origin: parsed.origin,
            destination: parsed.destination,
            date: parsed.date,
            cabinClass: parsed.cabinClass,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "flight_status_arrivals",
      description:
        "Status of all arrivals at an airport up to four hours from a date time from GET /operations/flightstatus/arrivals/{airportCode}/{fromDateTime}.",
      method: "GET",
      path: "/operations/flightstatus/arrivals/{airportCode}/{fromDateTime}",
      operationId: "OperationsFlightstatusArrivalsByAirportCodeAndFromDateTimeGet",
      inputSchema: airportWindowSchema,
      execute: (parsed) =>
        client.flightStatusArrivals(
          {
            airportCode: parsed.airportCode,
            fromDateTime: parsed.fromDateTime,
            limit: parsed.limit,
            offset: parsed.offset,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "flight_status_departures",
      description:
        "Status of all departures from an airport up to four hours from a date time from GET /operations/flightstatus/departures/{airportCode}/{fromDateTime}.",
      method: "GET",
      path: "/operations/flightstatus/departures/{airportCode}/{fromDateTime}",
      operationId: "OperationsFlightstatusDeparturesByAirportCodeAndFromDateTimeGet",
      inputSchema: airportWindowSchema,
      execute: (parsed) =>
        client.flightStatusDepartures(
          {
            airportCode: parsed.airportCode,
            fromDateTime: parsed.fromDateTime,
            limit: parsed.limit,
            offset: parsed.offset,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "flight_status_route",
      description:
        "Status of flights between two airports on a date from GET /operations/flightstatus/route/{origin}/{destination}/{date}.",
      method: "GET",
      path: "/operations/flightstatus/route/{origin}/{destination}/{date}",
      operationId: "OperationsFlightstatusRouteDateByOriginAndDestinationGet",
      inputSchema: routeStatusSchema,
      execute: (parsed) =>
        client.flightStatusRoute(
          {
            origin: parsed.origin,
            destination: parsed.destination,
            date: parsed.date,
            limit: parsed.limit,
            offset: parsed.offset,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "flight_status",
      description:
        "Status of a particular flight (boarding, delayed, etc.) from GET /operations/flightstatus/{flightNumber}/{date}.",
      method: "GET",
      path: "/operations/flightstatus/{flightNumber}/{date}",
      operationId: "OperationsFlightstatusByFlightNumberAndDateGet",
      inputSchema: flightStatusSchema,
      execute: (parsed) =>
        client.flightStatus(
          {
            flightNumber: parsed.flightNumber,
            date: parsed.date,
            limit: parsed.limit,
            offset: parsed.offset,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "operations_schedules",
      description:
        "Scheduled flights between two airports on a date from GET /operations/schedules/{origin}/{destination}/{fromDateTime}.",
      method: "GET",
      path: "/operations/schedules/{origin}/{destination}/{fromDateTime}",
      operationId: "OperationsSchedulesFromDateTimeByOriginAndDestinationGet",
      inputSchema: schedulesSchema,
      execute: (parsed) =>
        client.schedules(
          {
            origin: parsed.origin,
            destination: parsed.destination,
            fromDateTime: parsed.fromDateTime,
            directFlights: parsed.directFlights,
            limit: parsed.limit,
            offset: parsed.offset,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "references_aircraft",
      description: "List all aircraft types or one specific type from GET /references/aircraft/{aircraftCode}.",
      method: "GET",
      path: "/references/aircraft/{aircraftCode}",
      operationId: "ReferencesAircraftByAircraftCodeGet",
      inputSchema: aircraftSchema,
      execute: (parsed) =>
        client.aircraft(
          { aircraftCode: parsed.aircraftCode, limit: parsed.limit, offset: parsed.offset },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "references_airlines",
      description: "List all airlines or one specific airline from GET /references/airlines/{airlineCode}.",
      method: "GET",
      path: "/references/airlines/{airlineCode}",
      operationId: "ReferencesAirlinesByAirlineCodeGet",
      inputSchema: airlinesSchema,
      execute: (parsed) =>
        client.airlines(
          { airlineCode: parsed.airlineCode, limit: parsed.limit, offset: parsed.offset },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "references_airports_nearest",
      description:
        "The five closest airports to a latitude/longitude from GET /references/airports/nearest/{latitude},{longitude}.",
      method: "GET",
      path: "/references/airports/nearest/{latitude},{longitude}",
      operationId: "ReferencesAirportsNearestByLatitudeAndLongitudeGet",
      inputSchema: nearestSchema,
      execute: (parsed) =>
        client.airportsNearest(
          { latitude: parsed.latitude, longitude: parsed.longitude, lang: parsed.lang },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "references_airports",
      description: "List all airports or one specific airport from GET /references/airports/{airportCode}.",
      method: "GET",
      path: "/references/airports/{airportCode}",
      operationId: "ReferencesAirportsByAirportCodeGet",
      inputSchema: airportsSchema,
      execute: (parsed) =>
        client.airports(
          {
            airportCode: parsed.airportCode,
            lang: parsed.lang,
            limit: parsed.limit,
            offset: parsed.offset,
            LHoperated: parsed.LHoperated,
          },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "references_cities",
      description: "List all cities or one specific city from GET /references/cities/{cityCode}.",
      method: "GET",
      path: "/references/cities/{cityCode}",
      operationId: "ReferencesCitiesByCityCodeGet",
      inputSchema: citiesSchema,
      execute: (parsed) =>
        client.cities(
          { cityCode: parsed.cityCode, lang: parsed.lang, limit: parsed.limit, offset: parsed.offset },
          { accept: parsed.accept }
        ),
    }),
    defineTool({
      name: "references_countries",
      description: "List all countries or one specific country from GET /references/countries/{countryCode}.",
      method: "GET",
      path: "/references/countries/{countryCode}",
      operationId: "ReferencesCountriesByCountryCodeGet",
      inputSchema: countriesSchema,
      execute: (parsed) =>
        client.countries(
          {
            countryCode: parsed.countryCode,
            lang: parsed.lang,
            limit: parsed.limit,
            offset: parsed.offset,
          },
          { accept: parsed.accept }
        ),
    }),
  ];
  return tools;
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

export type { CallOptions, ClientOptions, Json };
