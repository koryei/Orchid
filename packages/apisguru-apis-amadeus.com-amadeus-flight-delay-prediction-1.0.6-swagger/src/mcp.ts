import { z } from "zod";
import {
  FlightDelayPredictionClient,
  type ClientOptions,
  type Prediction,
} from "./client.js";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be an ISO 8601 date (YYYY-MM-DD)");

const isoTime = z
  .string()
  .regex(/^\d{2}:\d{2}:\d{2}$/, "must be an ISO 8601 time (HH:MM:SS)");

export const FlightDelayPredictionInput = z
  .object({
    originLocationCode: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .describe("IATA code of the city/airport the traveler is departing from, e.g. NCE."),
    destinationLocationCode: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .describe("IATA code of the city/airport the traveler is going to, e.g. IST."),
    departureDate: isoDate.describe("Date of departure from the origin (ISO 8601 YYYY-MM-DD)."),
    departureTime: isoTime.describe("Local departure time relative to originLocationCode (HH:MM:SS)."),
    arrivalDate: isoDate.describe("Date of arrival at the destination (ISO 8601 YYYY-MM-DD)."),
    arrivalTime: isoTime.describe("Local arrival time relative to destinationLocationCode (HH:MM:SS)."),
    aircraftCode: z
      .string()
      .regex(/^[a-zA-Z0-9]{3}$/)
      .describe("IATA aircraft code, e.g. 321."),
    carrierCode: z.string().min(1).max(2).describe("Airline / carrier code, e.g. TK."),
    flightNumber: z.string().min(1).max(4).describe("Flight number as assigned by the carrier, e.g. 1816."),
    duration: z
      .string()
      .regex(/^P(?=\d|T\d)(\d+Y)?(\d+M)?(\d+W)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+S)?)?$/, "must be an ISO 8601 duration")
      .describe("Flight duration in ISO 8601 PnYnMnDTnHnMnS format, e.g. PT31H10M."),
  })
  .strict();

export type FlightDelayPredictionInput = z.infer<typeof FlightDelayPredictionInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createFlightDelayPredictionTool(
  options: ClientOptions = {}
): McpTool<FlightDelayPredictionInput, Prediction> {
  return {
    name: "get_flight_delay_prediction",
    description:
      "Returns the delay segment where the flight is likely to lay, with probabilities for each delay bucket.",
    method: "GET",
    path: "/travel/predictions/flight-delay",
    operationId: "getFlightDelayPrediction",
    inputSchema: FlightDelayPredictionInput,
    handler: async (input: FlightDelayPredictionInput): Promise<Prediction> => {
      const parsed = FlightDelayPredictionInput.parse(input);
      const client = new FlightDelayPredictionClient(options);
      return client.getFlightDelayPrediction(parsed);
    },
  };
}

type AnyMcpTool = McpTool<FlightDelayPredictionInput, Prediction>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createFlightDelayPredictionTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
