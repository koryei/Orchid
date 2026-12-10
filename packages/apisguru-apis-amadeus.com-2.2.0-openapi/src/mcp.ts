/**
 * Semantic MCP server for the Amadeus Flight Offers Search API (v2.2.0).
 * Each tool carries a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FlightOffersClient,
  type FlightOffersQuery,
  type FlightOffersResponse,
  type FlightOffersSearchParams,
  type SDKConfig,
} from "./client";

const iataSchema = z
  .string()
  .regex(/^[A-Z]{3}$/, "IATA location codes are three uppercase letters, e.g. SYD")
  .describe("IATA city or airport code.");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates use the ISO 8601 YYYY-MM-DD format")
  .describe("Date in ISO 8601 YYYY-MM-DD format.");

const travelClassSchema = z.enum(["ECONOMY", "PREMIUM_ECONOMY", "BUSINESS", "FIRST"]);

const travelerTypeSchema = z.enum(["ADULT", "CHILD", "SENIOR", "YOUNG", "HELD_INFANT", "SEATED_INFANT", "STUDENT"]);

const dateTimeRangeSchema = z
  .object({
    date: dateSchema,
    dateWindow: z
      .string()
      .regex(/^[MPI][1-3]D$/, "Use IxD, PxD or MxD, e.g. I3D")
      .optional()
      .describe("Extra days around the local date: IxD (+/-), PxD (+), MxD (-)."),
    time: z
      .string()
      .regex(/^\d{2}:\d{2}:\d{2}$/, "Local time uses hh:mm:ss")
      .optional(),
    timeWindow: z
      .string()
      .regex(/^([1-9]|10|11|12)H$/, "Use 1H to 12H")
      .optional()
      .describe("Hours around the local time."),
  })
  .strict();

const originDestinationSchema = z
  .object({
    alternativeDestinationsCodes: z.array(z.string()).min(1).max(2).optional(),
    alternativeOriginsCodes: z.array(z.string()).min(1).max(2).optional(),
    arrivalDateTimeRange: dateTimeRangeSchema.optional(),
    departureDateTimeRange: dateTimeRangeSchema.optional(),
    destinationLocationCode: iataSchema.optional(),
    destinationRadius: z.number().max(300).optional(),
    excludedConnectionPoints: z.array(z.string()).min(1).max(3).optional(),
    id: z.string().optional(),
    includedConnectionPoints: z.array(z.string()).min(1).max(2).optional(),
    originLocationCode: iataSchema.optional(),
    originRadius: z.number().max(300).optional(),
  })
  .strict();

const travelerSchema = z
  .object({
    associatedAdultId: z.string().optional(),
    id: z.string().min(1),
    travelerType: travelerTypeSchema,
  })
  .strict();

const cabinRestrictionSchema = z
  .object({
    cabin: travelClassSchema.optional(),
    coverage: z.enum(["MOST_SEGMENTS", "AT_LEAST_ONE_SEGMENT", "ALL_SEGMENTS"]).optional(),
    originDestinationIds: z.array(z.string()).optional(),
  })
  .strict();

const flightFiltersSchema = z
  .object({
    busSegmentAllowed: z.boolean().optional(),
    cabinRestrictions: z.array(cabinRestrictionSchema).min(1).max(6).optional(),
    carrierRestrictions: z
      .object({
        blacklistedInEUAllowed: z.boolean().optional(),
        excludedCarrierCodes: z.array(z.string()).min(1).max(99).optional(),
        includedCarrierCodes: z.array(z.string()).min(1).max(99).optional(),
      })
      .strict()
      .optional(),
    connectionRestriction: z
      .object({
        airportChangeAllowed: z.boolean().optional(),
        maxNumberOfConnections: z.number().min(0).max(2).optional(),
        technicalStopsAllowed: z.boolean().optional(),
      })
      .strict()
      .optional(),
    crossBorderAllowed: z.boolean().optional(),
    maxFlightTime: z.number().optional(),
    moreOvernightsAllowed: z.boolean().optional(),
    railSegmentAllowed: z.boolean().optional(),
    returnToDepartureAirport: z.boolean().optional(),
  })
  .strict();

const searchCriteriaSchema = z
  .object({
    addOneWayOffers: z.boolean().optional(),
    additionalInformation: z
      .object({
        brandedFares: z.boolean().optional(),
        chargeableCheckedBags: z.boolean().optional(),
      })
      .strict()
      .optional(),
    allowAlternativeFareOptions: z.boolean().optional(),
    excludeAllotments: z.boolean().optional(),
    flightFilters: flightFiltersSchema.optional(),
    maxFlightOffers: z.number().min(1).max(250).optional(),
    maxPrice: z.number().int().min(1).optional(),
    oneFlightOfferPerDay: z.boolean().optional(),
    pricingOptions: z.object({ includedCheckedBagsOnly: z.boolean().optional() }).strict().optional(),
  })
  .strict();

export const getFlightOffersInput = z
  .object({
    originLocationCode: iataSchema.describe("IATA code of the departure city or airport."),
    destinationLocationCode: iataSchema.describe("IATA code of the arrival city or airport."),
    departureDate: dateSchema.describe("Date the traveler departs from the origin."),
    returnDate: dateSchema.optional().describe("Return date; when set only round trips are searched."),
    adults: z.number().int().min(1).max(9).describe("Number of adult travelers."),
    children: z.number().int().min(0).max(9).optional(),
    infants: z.number().int().min(0).max(9).optional(),
    travelClass: travelClassSchema.optional(),
    includedAirlineCodes: z.string().optional().describe("Comma separated IATA airline codes to include."),
    excludedAirlineCodes: z.string().optional().describe("Comma separated IATA airline codes to exclude."),
    nonStop: z.boolean().optional().describe("Only return flights without intermediate stops."),
    currencyCode: z.string().regex(/^[A-Z]{3}$/).optional().describe("Preferred ISO 4217 currency."),
    maxPrice: z.number().int().min(1).optional().describe("Maximum price per traveler."),
    max: z.number().int().min(1).optional().describe("Maximum number of offers to return."),
  })
  .strict();

export const searchFlightOffersInput = z
  .object({
    currencyCode: z.string().optional(),
    originDestinations: z.array(originDestinationSchema).min(1).max(6),
    searchCriteria: searchCriteriaSchema.optional(),
    sources: z.array(z.enum(["GDS"])).min(1),
    travelers: z.array(travelerSchema).min(1).max(18),
    httpMethodOverride: z
      .enum(["GET", "POST"])
      .optional()
      .describe("Value of the required X-HTTP-Method-Override header, default GET."),
  })
  .strict();

export interface MCPTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

function toSearchParams(parsed: z.infer<typeof getFlightOffersInput>): FlightOffersSearchParams {
  return {
    originLocationCode: parsed.originLocationCode,
    destinationLocationCode: parsed.destinationLocationCode,
    departureDate: parsed.departureDate,
    adults: parsed.adults,
    ...(parsed.returnDate ? { returnDate: parsed.returnDate } : {}),
    ...(parsed.children !== undefined ? { children: parsed.children } : {}),
    ...(parsed.infants !== undefined ? { infants: parsed.infants } : {}),
    ...(parsed.travelClass ? { travelClass: parsed.travelClass } : {}),
    ...(parsed.includedAirlineCodes ? { includedAirlineCodes: parsed.includedAirlineCodes } : {}),
    ...(parsed.excludedAirlineCodes ? { excludedAirlineCodes: parsed.excludedAirlineCodes } : {}),
    ...(parsed.nonStop !== undefined ? { nonStop: parsed.nonStop } : {}),
    ...(parsed.currencyCode ? { currencyCode: parsed.currencyCode } : {}),
    ...(parsed.maxPrice !== undefined ? { maxPrice: parsed.maxPrice } : {}),
    ...(parsed.max !== undefined ? { max: parsed.max } : {}),
  };
}

function toQuery(parsed: z.infer<typeof searchFlightOffersInput>): FlightOffersQuery {
  return {
    originDestinations: parsed.originDestinations,
    sources: parsed.sources,
    travelers: parsed.travelers,
    ...(parsed.currencyCode ? { currencyCode: parsed.currencyCode } : {}),
    ...(parsed.searchCriteria ? { searchCriteria: parsed.searchCriteria } : {}),
  };
}

export function createMcpTools(config: SDKConfig = {}): MCPTool[] {
  const client = new FlightOffersClient(config);
  return [
    {
      name: "getFlightOffers",
      description: "Return a list of flight offers for one-way or round-trip itineraries using query parameters.",
      method: "GET",
      path: "/shopping/flight-offers",
      inputSchema: getFlightOffersInput,
      handler: async (input: unknown): Promise<FlightOffersResponse> =>
        client.getFlightOffers(toSearchParams(getFlightOffersInput.parse(input))),
    },
    {
      name: "searchFlightOffers",
      description: "Return a list of flight offers from a posted query with origin/destination, travelers and filters.",
      method: "POST",
      path: "/shopping/flight-offers",
      inputSchema: searchFlightOffersInput,
      handler: async (input: unknown): Promise<FlightOffersResponse> => {
        const parsed = searchFlightOffersInput.parse(input);
        return client.searchFlightOffers(toQuery(parsed), parsed.httpMethodOverride ?? "GET");
      },
    },
  ];
}

export const MCP_TOOLS: readonly MCPTool[] = createMcpTools();

export function findTool(name: string): MCPTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
