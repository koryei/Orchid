import { z } from "zod";
import { TripPurposePredictionClient, type ClientOptions, type Prediction } from "./client.js";

export const GetTripPurposePredictionInput = z
  .object({
    originLocationCode: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .describe(
        "IATA city/airport code from which the traveler will depart, for example BOS for Boston."
      ),
    destinationLocationCode: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .describe("IATA city/airport code to which the traveler is going, for example PAR for Paris."),
    departureDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Date on which the traveler departs from the origin, ISO 8601 YYYY-MM-DD."),
    returnDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .describe("Date on which the traveler returns to the origin, ISO 8601 YYYY-MM-DD."),
    searchDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Date on which the traveler performs the search, ISO 8601 YYYY-MM-DD. Defaults to today."),
  })
  .strict();

export type GetTripPurposePredictionInput = z.infer<typeof GetTripPurposePredictionInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetTripPurposePredictionTool(
  options: ClientOptions = {}
): McpTool<GetTripPurposePredictionInput, Prediction> {
  return {
    name: "get_trip_purpose_prediction",
    description:
      "Returns the forecast purpose (BUSINESS or LEISURE) of a trip with its probability, given origin and destination IATA codes plus departure and return dates.",
    method: "GET",
    path: "/travel/predictions/trip-purpose",
    operationId: "getTripPurposePrediction",
    inputSchema: GetTripPurposePredictionInput,
    handler: async (input: GetTripPurposePredictionInput): Promise<Prediction> => {
      const parsed = GetTripPurposePredictionInput.parse(input);
      const client = new TripPurposePredictionClient(options);
      return client.getTripPurposePrediction(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetTripPurposePredictionInput, Prediction>[] = [
  createGetTripPurposePredictionTool(),
];

export function findTool(name: string): McpTool<GetTripPurposePredictionInput, Prediction> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
