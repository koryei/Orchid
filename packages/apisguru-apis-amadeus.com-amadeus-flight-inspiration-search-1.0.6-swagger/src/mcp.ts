import { z } from "zod";
import {
  FlightInspirationSearchClient,
  type ClientOptions,
  type FlightDestinations,
} from "./client.js";

export const FlightDestinationsInput = z
  .object({
    origin: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .describe("IATA code of the city from which the flight will depart, e.g. MAD for Madrid."),
    departureDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}(,\d{4}-\d{2}-\d{2})?$/)
      .optional()
      .describe(
        "The date, or inclusive range of dates (YYYY-MM-DD,YYYY-MM-DD), on which the flight departs. At most 180 days in the future."
      ),
    oneWay: z
      .boolean()
      .optional()
      .describe("When true only one-way flights are considered, otherwise only round-trip flights are."),
    duration: z
      .string()
      .regex(/^\d{1,2}(,\d{1,2})?$/)
      .optional()
      .describe(
        "Exact travel duration or inclusive range in days (1 to 15). Must not be set when oneWay is true."
      ),
    nonStop: z
      .boolean()
      .optional()
      .describe("When true only flights with no stop between origin and destination are considered."),
    maxPrice: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Price limit for each returned offer, a positive number without decimals."),
    viewBy: z
      .enum(["COUNTRY", "DATE", "DESTINATION", "DURATION", "WEEK"])
      .optional()
      .describe(
        "Granularity of the result: COUNTRY, DATE, DESTINATION, DURATION or WEEK. DATE defaults when oneWay is true, DURATION otherwise."
      ),
  })
  .strict()
  .describe("Query parameters of the Flight Inspiration Search endpoint.");

export type FlightDestinationsInput = z.infer<typeof FlightDestinationsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createFlightDestinationsTool(
  options: ClientOptions = {}
): McpTool<FlightDestinationsInput, FlightDestinations> {
  return {
    name: "get_flight_destinations",
    description:
      "Find the cheapest destinations where you can fly to from an origin city, optionally constrained by departure dates, travel duration, stops and price.",
    method: "GET",
    path: "/shopping/flight-destinations",
    operationId: "getFlightDestinations",
    inputSchema: FlightDestinationsInput,
    handler: async (input: FlightDestinationsInput): Promise<FlightDestinations> => {
      const parsed = FlightDestinationsInput.parse(input);
      const client = new FlightInspirationSearchClient(options);
      return client.getFlightDestinations(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<FlightDestinationsInput, FlightDestinations>[] = [
  createFlightDestinationsTool(),
];

export function findTool(name: string): McpTool<FlightDestinationsInput, FlightDestinations> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
