import { z } from "zod";
import {
  SeatmapDisplayClient,
  type ClientOptions,
  type FlightOffer,
  type FlightOfferRequest,
  type SeatMapResponse,
  type Traveler,
} from "./client.js";

export const FlightEndPointInput = z
  .object({
    at: z.string().optional().describe("Local date and time in ISO8601 format, e.g. 2023-08-01T06:45:00."),
    iataCode: z.string().optional().describe("IATA code of the airport or city, e.g. NCE."),
    terminal: z.string().optional().describe("Terminal name or number, e.g. 2."),
  })
  .strict();

export const OperatingFlightInput = z
  .object({
    carrierCode: z.string().optional().describe("Operating airline carrier code."),
    number: z.string().optional().describe("Operating flight number."),
    suffix: z.string().optional().describe("Operating flight number suffix."),
  })
  .strict();

export const SegmentInput = z
  .object({
    id: z.string().optional().describe("Identifier of the segment."),
    carrierCode: z.string().optional().describe("Marketing airline carrier code."),
    number: z.string().optional().describe("Marketing flight number."),
    duration: z.string().optional().describe("Segment duration in ISO8601, e.g. PT1H30M."),
    numberOfStops: z.number().int().optional().describe("Number of stops on the segment."),
    blacklistedInEU: z.boolean().optional().describe("True when a carrier is blacklisted in the EU."),
    aircraft: z
      .object({ code: z.string().optional().describe("IATA aircraft code, e.g. 320.") })
      .strict()
      .optional()
      .describe("Aircraft operated on the segment."),
    departure: FlightEndPointInput.optional().describe("Departure information of the segment."),
    arrival: FlightEndPointInput.optional().describe("Arrival information of the segment."),
    operating: OperatingFlightInput.optional().describe("Operating flight information of the segment."),
  })
  .strict();

export const ItineraryInput = z
  .object({
    duration: z.string().optional().describe("Itinerary duration in ISO8601, e.g. PT1H30M."),
    segments: z.array(SegmentInput).min(1).max(9).describe("Segments composing the itinerary."),
  })
  .strict();

export const FlightOfferInput = z
  .object({
    type: z.string().optional().describe("Resource name, e.g. flight-offer."),
    id: z.string().optional().describe("Identifier of the flight offer."),
    source: z.string().optional().describe("Source of the flight offer, e.g. GDS."),
    instantTicketingRequired: z.boolean().optional().describe("True when ticketing is required at booking."),
    nonHomogeneous: z.boolean().optional().describe("True when the pricing solution yields multiple records."),
    oneWay: z.boolean().optional().describe("True when the offer fulfills a single one-way journey."),
    lastTicketingDate: z.string().optional().describe("Last date the offer can be ticketed, YYYY-MM-DD."),
    numberOfBookableSeats: z
      .number()
      .min(0)
      .max(9)
      .optional()
      .describe("Number of seats bookable in a single request."),
    itineraries: z.array(ItineraryInput).min(1).max(250).optional().describe("Itineraries of the flight offer."),
    price: z.record(z.unknown()).optional().describe("Price information of the flight offer."),
    pricingOptions: z.record(z.unknown()).optional().describe("Pricing options of the flight offer."),
    travelerPricings: z.array(z.unknown()).optional().describe("Fare information per traveler and segment."),
    validatingAirlineCodes: z.array(z.string()).optional().describe("Validating airline codes of the offer."),
    disablePricing: z.boolean().optional().describe("Book without pricing when true."),
    paymentCardRequired: z.boolean().optional().describe("True when a payment card is mandatory."),
    fareRules: z.record(z.unknown()).optional().describe("Fare rules attached to the offer."),
  })
  .strict();

export const TravelerInput = z
  .object({
    id: z.string().optional().describe("Identifier of the traveler."),
    dateOfBirth: z.string().optional().describe("Traveler date of birth in YYYY-MM-DD format."),
    gender: z.enum(["MALE", "FEMALE"]).optional().describe("Gender of the traveler."),
    name: z.record(z.unknown()).optional().describe("Name of the traveler."),
    documents: z.array(z.unknown()).optional().describe("Identity documents of the traveler."),
    contact: z.record(z.unknown()).optional().describe("Contact details of the traveler."),
  })
  .strict();

export const FlightOfferRequestInput = z
  .object({
    data: z.array(FlightOfferInput).min(1).max(6).describe("Flight offers to display seat maps for."),
    included: z
      .object({
        travelers: z
          .record(TravelerInput)
          .optional()
          .describe("Map of travelers referenced by the flight offers."),
      })
      .strict()
      .optional()
      .describe("Additional resources included in the request."),
  })
  .strict();

export const GetSeatMapsFromOrderInput = z
  .object({
    flightOrderId: z
      .string()
      .min(1)
      .optional()
      .describe("Identifier of the order, preferred over the deprecated parameter."),
    flightOrderIdDeprecated: z
      .string()
      .min(1)
      .optional()
      .describe("DEPRECATED identifier of the order, kept for backward compatibility."),
  })
  .strict();

export const GetSeatMapsFromFlightOfferInput = z
  .object({
    body: FlightOfferRequestInput.describe("Flight offer payload to display seat maps for."),
    httpMethodOverride: z
      .enum(["GET"])
      .optional()
      .describe("HTTP method applied through the X-HTTP-Method-Override header, defaults to GET."),
  })
  .strict();

export type GetSeatMapsFromOrderInput = z.infer<typeof GetSeatMapsFromOrderInput>;
export type GetSeatMapsFromFlightOfferInput = z.infer<typeof GetSeatMapsFromFlightOfferInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetSeatMapsFromOrderTool(
  options: ClientOptions = {}
): McpTool<GetSeatMapsFromOrderInput, SeatMapResponse> {
  return {
    name: "get_seatmaps_from_order",
    description:
      "Returns all the seat maps (decks, facilities, seats, traveler pricing, cabin amenities) of a given flight order.",
    method: "GET",
    path: "/shopping/seatmaps",
    operationId: "getSeatmapFromOrder",
    inputSchema: GetSeatMapsFromOrderInput,
    handler: async (input: GetSeatMapsFromOrderInput): Promise<SeatMapResponse> => {
      const parsed = GetSeatMapsFromOrderInput.parse(input);
      const client = new SeatmapDisplayClient(options);
      return client.getSeatMapsFromOrder(parsed);
    },
  };
}

export function createGetSeatMapsFromFlightOfferTool(
  options: ClientOptions = {}
): McpTool<GetSeatMapsFromFlightOfferInput, SeatMapResponse> {
  return {
    name: "get_seatmaps_from_flight_offer",
    description:
      "Returns all the seat maps of a given flight offer, sending up to six offers with optional traveler information.",
    method: "POST",
    path: "/shopping/seatmaps",
    operationId: "getSeatmapFromFlightOffer",
    inputSchema: GetSeatMapsFromFlightOfferInput,
    handler: async (input: GetSeatMapsFromFlightOfferInput): Promise<SeatMapResponse> => {
      const parsed = GetSeatMapsFromFlightOfferInput.parse(input);
      const client = new SeatmapDisplayClient(options);
      return client.getSeatMapsFromFlightOffer({
        body: parsed.body as FlightOfferRequest,
        httpMethodOverride: parsed.httpMethodOverride,
      });
    },
  };
}

type AnyMcpTool =
  | McpTool<GetSeatMapsFromOrderInput, SeatMapResponse>
  | McpTool<GetSeatMapsFromFlightOfferInput, SeatMapResponse>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createGetSeatMapsFromOrderTool(),
  createGetSeatMapsFromFlightOfferTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export type { FlightOffer, FlightOfferRequest, SeatMapResponse, Traveler };
