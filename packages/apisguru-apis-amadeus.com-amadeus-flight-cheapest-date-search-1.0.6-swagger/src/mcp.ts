import { z } from "zod";
import {
  FlightCheapestDateSearchClient,
  type ClientOptions,
  type FlightDates,
} from "./client.js";

const iataCode = z
  .string()
  .regex(/^[A-Z]{3}$/, "must be a 3 letter IATA code");

const viewBySchema = z.enum(["DATE", "DURATION", "WEEK"]);

export const FlightDatesInput = z
  .object({
    origin: iataCode.describe("IATA code of the city from which the flight will depart, e.g. MAD."),
    destination: iataCode.describe("IATA code of the city to which the flight is going, e.g. MUC."),
    departureDate: z
      .string()
      .min(1)
      .optional()
      .describe(
        "The date, or range of dates, on which the flight departs from the origin in ISO 8601 YYYY-MM-DD format; ranges are comma separated and inclusive, e.g. 2017-12-25 or 2017-12-25,2017-12-31."
      ),
    oneWay: z
      .boolean()
      .optional()
      .describe(
        "If true only one-way flights are considered; if unset or false only round-trip flights are considered."
      ),
    duration: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Exact duration or range of travel durations in days; ranges are comma separated and inclusive, e.g. 2,8. Must not be set when oneWay is true."
      ),
    nonStop: z
      .boolean()
      .optional()
      .describe("If true only flights without a stop between origin and destination are considered."),
    maxPrice: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Price limit for each returned offer: a positive number without decimals."),
    viewBy: viewBySchema
      .optional()
      .describe(
        "View the flight dates by DATE, DURATION or WEEK. DATE is the default when oneWay is true, DURATION the default when oneWay is false."
      ),
  })
  .strict();

export type FlightDatesInput = z.infer<typeof FlightDatesInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createFlightDatesTool(options: ClientOptions = {}): McpTool<FlightDatesInput, FlightDates> {
  return {
    name: "get_flight_dates",
    description:
      "Find the cheapest flight dates from an origin to a destination, returning the cheapest departure and return dates with prices.",
    method: "GET",
    path: "/shopping/flight-dates",
    operationId: "getFlightDates",
    inputSchema: FlightDatesInput,
    handler: async (input: FlightDatesInput): Promise<FlightDates> => {
      const parsed = FlightDatesInput.parse(input);
      const client = new FlightCheapestDateSearchClient(options);
      return client.getFlightDates(parsed);
    },
  };
}

type AnyMcpTool = McpTool<FlightDatesInput, FlightDates>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createFlightDatesTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
