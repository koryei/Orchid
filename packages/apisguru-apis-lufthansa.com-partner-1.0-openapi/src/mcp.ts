/**
 * Semantic MCP (Model Context Protocol) server surface for the Lufthansa Partner API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link LufthansaClient}.
 */
import { z } from "zod";
import { LufthansaClient } from "./client";

/** A single MCP tool exposing one Partner API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: LufthansaClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: LufthansaClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: LufthansaClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const accept = z
  .enum(["application/json", "application/xml"])
  .describe("Response content type requested through the Accept header");

const optionalAccept = accept.optional().describe("Optional Accept header, defaults to application/json server-side");

const searchID = z.string().min(1).max(64).describe("Bag tag number, PNR, boarding card or FQTV ID");
const origin = z.string().min(1).max(16).describe("Journey origin, 3-letter IATA airport or city code");
const destination = z.string().min(1).max(16).describe("Journey destination, 3-letter IATA airport or city code");
const catalogues = z.string().min(1).max(64).describe("Semicolon separated carrier catalogues, e.g. '4U;OS;LH'");
const travelDate = z.string().min(1).max(32).describe("Journey travel date, YYYY-MM-DD");
const returnDate = z.string().min(1).max(32).describe("Journey return date, YYYY-MM-DD");
const cabinClass = z
  .string()
  .max(32)
  .describe("Cabin class: economy, premium economy, business or first")
  .optional();
const travelers = z.string().max(128).describe("Type and number of travelers, e.g. '(adult=2;child=2)'").optional();
const fareFamily = z.string().max(32).describe("Fare family: basic, smart, best, smartflex, bestflex").optional();
const trackingid = z.string().max(64).describe("Web tracking id used in deep links").optional();
const partnerid = z.string().max(64).describe("Deep link partner id, e.g. '1247'").optional();
const encryptionKey = z.string().max(256).describe("Deep link encryption key").optional();
const country = z.string().max(8).describe("2-letter ISO 3166-1 country code").optional();
const lang = z.string().min(1).max(8).describe("2-letter ISO 639-1 language code");

// ---- tool definitions -----------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "baggage_trip_and_contact",
    description: "Retrieves passenger trip, contact and baggage details for a bag tag, PNR, boarding card or FQTV ID.",
    method: "GET",
    path: "/baggage/baggagetripandcontact/{searchID}",
    inputSchema: z.object({ searchID, accept }).strict(),
    handler: (input, client) => client.baggageTripAndContact({ searchID: input.searchID, accept: input.accept }),
  }),
  defineTool({
    name: "all_fares",
    description: "Retrieves all available fares for an origin and destination pair on a given date.",
    method: "GET",
    path: "/offers/fares/allfares",
    inputSchema: z
      .object({
        catalogues,
        origin,
        destination,
        travelDate,
        returnDate: returnDate.optional(),
        cabinClass,
        travelers,
        fareFamily,
        trackingid,
        accept: optionalAccept,
      })
      .strict(),
    handler: (input, client) =>
      client.allFares({
        catalogues: input.catalogues,
        origin: input.origin,
        destination: input.destination,
        travelDate: input.travelDate,
        returnDate: input.returnDate,
        cabinClass: input.cabinClass,
        travelers: input.travelers,
        fareFamily: input.fareFamily,
        trackingid: input.trackingid,
        accept: input.accept,
      }),
  }),
  defineTool({
    name: "best_fares",
    description: "Retrieves best fares for a journey across multiple days or months.",
    method: "GET",
    path: "/offers/fares/bestfares",
    inputSchema: z
      .object({
        catalogues,
        origin,
        destination,
        travelDate,
        tripDuration: z.string().min(1).max(8).describe("Trip duration in days, e.g. '7'"),
        range: z.enum(["byday", "bymonth"]).describe("Fare range granularity"),
        accept,
        cabinClass,
        country,
        trackingid,
        fareFamily,
      })
      .strict(),
    handler: (input, client) =>
      client.bestFares({
        catalogues: input.catalogues,
        origin: input.origin,
        destination: input.destination,
        travelDate: input.travelDate,
        tripDuration: input.tripDuration,
        range: input.range,
        accept: input.accept,
        cabinClass: input.cabinClass,
        country: input.country,
        trackingid: input.trackingid,
        fareFamily: input.fareFamily,
      }),
  }),
  defineTool({
    name: "deep_link",
    description: "Returns valid deep links for the supplied journey and fare parameters.",
    method: "GET",
    path: "/offers/fares/deeplink",
    inputSchema: z
      .object({
        catalogues,
        trackingid: z.string().min(1).max(64).describe("Deep link tracking id"),
        country: z.string().min(1).max(8).describe("2-letter ISO 3166-1 country code"),
        lang,
        accept,
        origin: origin.optional(),
        originName: z.string().max(64).describe("Origin airport or city name").optional(),
        destination: destination.optional(),
        destinationName: z.string().max(64).describe("Destination airport or city name").optional(),
        travelDate: travelDate.optional(),
        returnDate,
        cabinClass,
        outboundSegments: z.string().max(256).describe("Outbound segments, e.g. 'LH096;LH480'").optional(),
        returnSegments: z.string().max(256).describe("Return segments, e.g. 'LH7465;LH431'").optional(),
        travelers,
        fare: z.string().max(32).describe("Travel fare, e.g. '1341.45'").optional(),
        netFare: z.string().max(32).describe("Travel net fare").optional(),
        fareCurrency: z.string().max(8).describe("Fare currency, e.g. 'EUR'").optional(),
        partnerid,
        encryptionKey,
      })
      .strict(),
    handler: (input, client) =>
      client.deepLink({
        catalogues: input.catalogues,
        trackingid: input.trackingid,
        country: input.country,
        lang: input.lang,
        accept: input.accept,
        origin: input.origin,
        originName: input.originName,
        destination: input.destination,
        destinationName: input.destinationName,
        travelDate: input.travelDate,
        returnDate: input.returnDate,
        cabinClass: input.cabinClass,
        outboundSegments: input.outboundSegments,
        returnSegments: input.returnSegments,
        travelers: input.travelers,
        fare: input.fare,
        netFare: input.netFare,
        fareCurrency: input.fareCurrency,
        partnerid: input.partnerid,
        encryptionKey: input.encryptionKey,
      }),
  }),
  defineTool({
    name: "deep_link_ffp",
    description: "Returns LH deep links that open the flight selection screen on LH.COM (FFP).",
    method: "GET",
    path: "/offers/fares/deeplink/ffp",
    inputSchema: z
      .object({
        catalogues,
        origin,
        destination,
        travelDate,
        trackingid: z.string().min(1).max(64).describe("Deep link tracking id"),
        country: z.string().min(1).max(8).describe("2-letter ISO 3166-1 country code"),
        lang,
        accept,
        returnDate,
        cabinClass,
        travelers,
        partnerid,
        encryptionKey,
      })
      .strict(),
    handler: (input, client) =>
      client.deepLinkFfp({
        catalogues: input.catalogues,
        origin: input.origin,
        destination: input.destination,
        travelDate: input.travelDate,
        trackingid: input.trackingid,
        country: input.country,
        lang: input.lang,
        accept: input.accept,
        returnDate: input.returnDate,
        cabinClass: input.cabinClass,
        travelers: input.travelers,
        partnerid: input.partnerid,
        encryptionKey: input.encryptionKey,
      }),
  }),
  defineTool({
    name: "deep_link_itco",
    description: "Returns LH deep links that open the shopping cart on LH.COM (ITCO).",
    method: "GET",
    path: "/offers/fares/deeplink/itco",
    inputSchema: z
      .object({
        catalogues,
        origin,
        destination,
        travelDate,
        outboundSegments: z.string().min(1).max(256).describe("Outbound segments, e.g. 'LH096;LH480'"),
        fare: z.string().min(1).max(32).describe("Travel fare, e.g. '1341.45'"),
        fareCurrency: z.string().min(1).max(8).describe("Fare currency, e.g. 'EUR'"),
        trackingid: z.string().min(1).max(64).describe("Deep link tracking id"),
        country: z.string().min(1).max(8).describe("2-letter ISO 3166-1 country code"),
        lang,
        accept,
        returnDate,
        cabinClass,
        returnSegments: z.string().max(256).describe("Return segments, e.g. 'LH7465;LH431'").optional(),
        travelers,
        netFare: z.string().max(32).describe("Travel net fare").optional(),
        partnerid,
        encryptionKey,
      })
      .strict(),
    handler: (input, client) =>
      client.deepLinkItco({
        catalogues: input.catalogues,
        origin: input.origin,
        destination: input.destination,
        travelDate: input.travelDate,
        outboundSegments: input.outboundSegments,
        fare: input.fare,
        fareCurrency: input.fareCurrency,
        trackingid: input.trackingid,
        country: input.country,
        lang: input.lang,
        accept: input.accept,
        returnDate: input.returnDate,
        cabinClass: input.cabinClass,
        returnSegments: input.returnSegments,
        travelers: input.travelers,
        netFare: input.netFare,
        partnerid: input.partnerid,
        encryptionKey: input.encryptionKey,
      }),
  }),
  defineTool({
    name: "fares",
    description: "Retrieves all available fares per fare family for a specific origin and destination on a given date.",
    method: "GET",
    path: "/offers/fares/fares",
    inputSchema: z
      .object({
        catalogues,
        segments: z
          .string()
          .min(1)
          .max(512)
          .describe("Journey details, e.g. (origin=TXL;destination=CGN;travel-date=2016-12-15)"),
        carriers: z.string().min(1).max(64).describe("Carriers to include fares for, e.g. '4U;LH'"),
        accept,
        travelers,
        fareTypes: z.string().max(64).describe("Fare families: basic, smart, best, smartflex, bestflex").optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.fares({
        catalogues: input.catalogues,
        segments: input.segments,
        carriers: input.carriers,
        accept: input.accept,
        travelers: input.travelers,
        fareTypes: input.fareTypes,
      }),
  }),
  defineTool({
    name: "lowest_fares",
    description: "Retrieves the lowest fare for an origin and destination pair on a given date.",
    method: "GET",
    path: "/offers/fares/lowestfares",
    inputSchema: z
      .object({
        catalogues,
        origin,
        destination,
        travelDate,
        accept,
        returnDate,
        cabinClass,
        travelers,
        fareFamily,
        country,
      })
      .strict(),
    handler: (input, client) =>
      client.lowestFares({
        catalogues: input.catalogues,
        origin: input.origin,
        destination: input.destination,
        travelDate: input.travelDate,
        accept: input.accept,
        returnDate: input.returnDate,
        cabinClass: input.cabinClass,
        travelers: input.travelers,
        fareFamily: input.fareFamily,
        country: input.country,
      }),
  }),
  defineTool({
    name: "fares_subscriptions",
    description: "Creates a subscription for an origin and destination pair to receive lowest fare updates.",
    method: "GET",
    path: "/offers/fares/subscriptions",
    inputSchema: z
      .object({
        origin,
        destination,
        cabinClass: z.string().min(1).max(32).describe("Cabin class for the subscription"),
        tripDuration: z.string().min(1).max(8).describe("Trip duration in days, e.g. '7'"),
        email: z.string().min(3).max(320).describe("Email address receiving the updates"),
        lang,
        accept,
        country,
        trackingid,
      })
      .strict(),
    handler: (input, client) =>
      client.faresSubscriptions({
        origin: input.origin,
        destination: input.destination,
        cabinClass: input.cabinClass,
        tripDuration: input.tripDuration,
        email: input.email,
        lang: input.lang,
        accept: input.accept,
        country: input.country,
        trackingid: input.trackingid,
      }),
  }),
  defineTool({
    name: "ond_route",
    description: "Returns LH route origin and destination information, optionally paginated.",
    method: "GET",
    path: "/offers/ond/route/{origin}/{destination}",
    inputSchema: z
      .object({
        origin: z.string().min(1).max(16).describe("Origin city or country code, '*' for all"),
        destination: z.string().min(1).max(16).describe("Destination city or country code, '*' for all"),
        accept,
        catalogues: catalogues.optional(),
        limit: z.string().max(8).describe("Records per page, maximum 100").optional(),
        offset: z.string().max(8).describe("Records to skip").optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.ondRoute({
        origin: input.origin,
        destination: input.destination,
        accept: input.accept,
        catalogues: input.catalogues,
        limit: input.limit,
        offset: input.offset,
      }),
  }),
  defineTool({
    name: "ond_status",
    description: "Returns LH network route status information about recently added or retired routes.",
    method: "GET",
    path: "/offers/ond/status",
    inputSchema: z
      .object({
        accept,
        catalogues: catalogues.optional(),
        newRoutes: z.enum(["true", "false"]).describe("Include newly added routes").optional(),
        oldRoutes: z.enum(["true", "false"]).describe("Include deleted routes").optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.ondStatus({
        accept: input.accept,
        catalogues: input.catalogues,
        newRoutes: input.newRoutes,
        oldRoutes: input.oldRoutes,
      }),
  }),
  defineTool({
    name: "top_ond",
    description: "Returns LH top routes per country or across all countries.",
    method: "GET",
    path: "/offers/ond/top",
    inputSchema: z
      .object({
        accept,
        catalogues: catalogues.optional(),
        origin: z.string().max(16).describe("Origin country code, e.g. 'DE'").optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.topOnd({ accept: input.accept, catalogues: input.catalogues, origin: input.origin }),
  }),
  defineTool({
    name: "orders",
    description: "Retrieves an order by its identifier and the traveller surname.",
    method: "GET",
    path: "/orders/orders/{orderID}/{name}",
    inputSchema: z
      .object({
        orderID: z.string().min(1).max(64).describe("Unique order identifier"),
        name: z.string().min(1).max(128).describe("Surname of the traveller"),
        accept,
      })
      .strict(),
    handler: (input, client) => client.orders({ orderID: input.orderID, name: input.name, accept: input.accept }),
  }),
  defineTool({
    name: "auto_check_in",
    description: "Triggers an automatic check-in for a ticket number and notifies the given email address.",
    method: "PUT",
    path: "/preflight/autocheckin/{ticketnumber}",
    inputSchema: z
      .object({
        ticketnumber: z.string().min(1).max(32).describe("Ticket number"),
        emailAddress: z.string().min(3).max(320).describe("Email address for the check-in confirmation"),
        accept,
      })
      .strict(),
    handler: (input, client) =>
      client.autoCheckIn({
        ticketnumber: input.ticketnumber,
        emailAddress: input.emailAddress,
        accept: input.accept,
      }),
  }),
  defineTool({
    name: "price_offers",
    description: "Retrieves a best price offer given an origin and destination.",
    method: "GET",
    path: "/promotions/priceoffers/flights/ond/{origin}/{destination}",
    inputSchema: z
      .object({
        origin: z.string().min(1).max(16).describe("Departure city, 3-letter IATA city code"),
        destination: z.string().min(1).max(16).describe("Destination city, 3-letter IATA city code"),
        departureDate: z.string().min(1).max(32).describe("Departure date in local time, YYYY-MM-DD"),
        returnDate: z.string().min(1).max(32).describe("Return date in local time, YYYY-MM-DD"),
        service: z.string().max(64).describe("Optional service selector").optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.priceOffers({
        origin: input.origin,
        destination: input.destination,
        departureDate: input.departureDate,
        returnDate: input.returnDate,
        service: input.service,
      }),
  }),
  defineTool({
    name: "seat_details",
    description: "Describes available seat details for an aircraft type and cabin code.",
    method: "GET",
    path: "/references/seatdetails/{aircraftCode}/{cabinCode}",
    inputSchema: z
      .object({
        aircraftCode: z.string().min(1).max(16).describe("Aircraft type, 3-character IATA equipment code"),
        cabinCode: z.enum(["M", "E", "C", "F"]).describe("Cabin class code"),
        accept,
        lang: lang.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.seatDetails({
        aircraftCode: input.aircraftCode,
        cabinCode: input.cabinCode,
        accept: input.accept,
        lang: input.lang,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: LufthansaClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
