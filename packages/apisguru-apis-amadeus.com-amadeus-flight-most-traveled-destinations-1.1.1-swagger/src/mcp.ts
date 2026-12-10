import { z } from "zod";
import {
  FlightMostTraveledDestinationsClient,
  type AirTrafficCollection,
  type ClientOptions,
} from "./client.js";

export const GetAirTrafficInput = z
  .object({
    originCityCode: z
      .string()
      .regex(/^[A-Za-z]{3}$/)
      .describe("Origin city IATA code, for example MAD for Madrid."),
    period: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .describe("Travel period in ISO 8601 YYYY-MM format, for example 2017-01. Period ranges are not supported."),
    max: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("Maximum number of destinations in the response. Default is 10, maximum is 50."),
    fields: z
      .string()
      .min(1)
      .optional()
      .describe(
        "Attributes desired in the response, or attributes to remove prefixed with '-'. Attribute names must contain the whole path except the resource name."
      ),
    pageLimit: z.number().int().min(1).optional().describe("Maximum items in one page."),
    pageOffset: z.number().int().min(0).optional().describe("Start index of the requested page."),
    sort: z
      .enum(["analytics.flights.score", "analytics.travelers.score"])
      .optional()
      .describe("Attribute used for sorting: destination by flights score or by travelers score, decreasing."),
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
): McpTool<GetAirTrafficInput, AirTrafficCollection> {
  return {
    name: "get_air_traffic",
    description:
      "Returns a list of air traffic reports for a given origin city and travel period, ranked by flights or travelers score.",
    method: "GET",
    path: "/travel/analytics/air-traffic/traveled",
    operationId: "getAirTraffic",
    inputSchema: GetAirTrafficInput,
    handler: async (input: GetAirTrafficInput): Promise<AirTrafficCollection> => {
      const parsed = GetAirTrafficInput.parse(input);
      const client = new FlightMostTraveledDestinationsClient(options);
      return client.getAirTraffic(parsed);
    },
  };
}

type AnyMcpTool = McpTool<GetAirTrafficInput, AirTrafficCollection>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createGetAirTrafficTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
