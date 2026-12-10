import { z } from "zod";
import {
  FlightMostBookedDestinationsClient,
  type AirTrafficReport,
  type ClientOptions,
} from "./client.js";

export const GetAirTrafficInput = z
  .object({
    originCityCode: z
      .string()
      .regex(/^[A-Za-z]{3}$/)
      .describe("Origin city IATA code, 3 letters, for example MAD."),
    period: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .describe(
        "Travel period as a single month in YYYY-MM format between 2011-01 and the previous month. Ranges and future dates are not supported."
      ),
    max: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Maximum number of destinations in the response. Defaults to 10, maximum is 50."),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Attributes desired in the response, using full attribute paths, or attributes to remove when prefixed with '-'."
      ),
    pageLimit: z.number().int().min(0).optional().describe("Maximum items in one page."),
    pageOffset: z.number().int().min(0).optional().describe("Start index of the requested page."),
    sort: z
      .enum(["analytics.flights.score", "analytics.travelers.score"])
      .optional()
      .describe(
        "Attribute used for sorting: analytics.flights.score sorts by flights score, analytics.travelers.score sorts by travelers score. Both sort decreasing."
      ),
  })
  .strict();

export type GetAirTrafficInput = z.infer<typeof GetAirTrafficInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetAirTrafficTool(
  options: ClientOptions = {}
): McpTool<GetAirTrafficInput, AirTrafficReport> {
  return {
    name: "get_air_traffic",
    description:
      "Returns a list of air traffic reports ranking the most booked destinations for an origin city during a travel period, with optional pagination, field selection and sorting.",
    method: "GET",
    path: "/travel/analytics/air-traffic/booked",
    operationId: "getAirTraffic",
    inputSchema: GetAirTrafficInput,
    handler: async (input: GetAirTrafficInput): Promise<AirTrafficReport> => {
      const parsed = GetAirTrafficInput.parse(input);
      const client = new FlightMostBookedDestinationsClient(options);
      return client.getAirTraffic(parsed);
    },
  };
}

type AnyMcpTool = McpTool<GetAirTrafficInput, AirTrafficReport>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createGetAirTrafficTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
