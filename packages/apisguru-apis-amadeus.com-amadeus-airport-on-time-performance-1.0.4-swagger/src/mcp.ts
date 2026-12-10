import { z } from "zod";
import {
  AirportOnTimePerformanceClient,
  type ClientOptions,
  type Prediction,
} from "./client.js";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be an ISO 8601 date (YYYY-MM-DD)");

export const OnTimePredictionInput = z
  .object({
    airportCode: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .describe("IATA airport code, e.g. JFK for New York John F. Kennedy."),
    date: isoDate.describe("Date of departure from the given airport (ISO 8601 YYYY-MM-DD), e.g. 2023-11-12."),
  })
  .strict();

export type OnTimePredictionInput = z.infer<typeof OnTimePredictionInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createAirportOnTimePredictionTool(
  options: ClientOptions = {}
): McpTool<OnTimePredictionInput, Prediction> {
  return {
    name: "get_airport_on_time_prediction",
    description:
      "Returns a percentage of on-time flight departures from a given airport, with the forecast probability and result for the requested departure date.",
    method: "GET",
    path: "/airport/predictions/on-time",
    operationId: "getAirportOnTimePrediction",
    inputSchema: OnTimePredictionInput,
    handler: async (input: OnTimePredictionInput): Promise<Prediction> => {
      const parsed = OnTimePredictionInput.parse(input);
      const client = new AirportOnTimePerformanceClient(options);
      return client.getAirportOnTimePrediction(parsed);
    },
  };
}

type AnyMcpTool = McpTool<OnTimePredictionInput, Prediction>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createAirportOnTimePredictionTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
