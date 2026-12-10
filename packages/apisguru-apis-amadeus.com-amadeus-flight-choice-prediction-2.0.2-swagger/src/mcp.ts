import { z } from "zod";
import {
  FlightChoicePredictionClient,
  type ClientOptions,
  type PredictionReply,
} from "./client.js";

const FlightEndPointInput = z
  .object({
    iataCode: z.string().describe("IATA code of the airport.").optional(),
    terminal: z.string().describe("Terminal name or number.").optional(),
    at: z.string().describe("Local date and time in ISO8601 format.").optional(),
  })
  .strict();

const SegmentInput = z
  .object({
    id: z.string().describe("Id of the segment.").optional(),
    carrierCode: z.string().min(1).max(2).describe("Marketing airline code.").optional(),
    number: z.string().min(1).max(4).describe("Flight number assigned by the carrier.").optional(),
    duration: z.string().describe("Segment duration in ISO8601 duration format.").optional(),
    departure: FlightEndPointInput.optional(),
    arrival: FlightEndPointInput.optional(),
  })
  .strict();

const ItineraryInput = z
  .object({
    duration: z.string().describe("Itinerary duration in ISO8601 duration format.").optional(),
    segments: z.array(SegmentInput).min(1).max(9).describe("Segments composing the itinerary."),
  })
  .strict();

const FlightOfferInput = z
  .object({
    type: z.string().min(1).describe("Resource name, typically flight-offer."),
    id: z.string().min(1).describe("Id of the flight offer."),
    source: z.enum(["GDS", "PYTON"]).describe("Source of the flight offer."),
    itineraries: z.array(ItineraryInput).min(1).max(250).optional(),
    oneWay: z.boolean().optional(),
    numberOfBookableSeats: z.number().min(1).max(9).optional(),
    lastTicketingDate: z.string().optional(),
    instantTicketingRequired: z.boolean().optional(),
    validatingAirlineCodes: z.array(z.string()).min(1).max(9).optional(),
    choiceProbability: z.string().optional(),
  })
  .passthrough();

const FlightOffersSearchReplyInput = z
  .object({
    data: z.array(FlightOfferInput).min(1).describe("Flight offers to score."),
    meta: z
      .object({
        count: z.number().int().optional(),
      })
      .passthrough()
      .optional(),
    dictionaries: z.record(z.unknown()).optional(),
    warnings: z
      .array(
        z
          .object({
            code: z.number().optional(),
            detail: z.string().optional(),
            status: z.number().optional(),
            title: z.string().optional(),
          })
          .passthrough()
      )
      .optional(),
  })
  .strict();

export const PredictFlightChoiceInput = z
  .object({
    body: FlightOffersSearchReplyInput.describe("Flight offers search payload to score."),
    methodOverride: z
      .string()
      .regex(/^[A-Za-z]+$/)
      .optional()
      .describe("HTTP method to apply through the X-HTTP-Method-Override header, defaults to GET."),
  })
  .strict();

export type PredictFlightChoiceInput = z.infer<typeof PredictFlightChoiceInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createPredictFlightChoiceTool(
  options: ClientOptions = {}
): McpTool<PredictFlightChoiceInput, PredictionReply> {
  return {
    name: "predict_flight_choice",
    description:
      "Predicts the choice probability of each flight offer returned by the Flight Offers Search API, ranking offers by likelihood of being selected.",
    method: "POST",
    path: "/shopping/flight-offers/prediction",
    operationId: "getFlightChoicePredict",
    inputSchema: PredictFlightChoiceInput,
    handler: async (input: PredictFlightChoiceInput): Promise<PredictionReply> => {
      const parsed = PredictFlightChoiceInput.parse(input);
      const client = new FlightChoicePredictionClient(options);
      return client.predictFlightChoice({ body: parsed.body, methodOverride: parsed.methodOverride });
    },
  };
}

type AnyMcpTool = McpTool<PredictFlightChoiceInput, PredictionReply>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createPredictFlightChoiceTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
