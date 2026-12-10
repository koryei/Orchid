import { z } from "zod";
import {
  AirportNearestRelevantClient,
  type AirportCollection,
  type ClientOptions,
} from "./client.js";

export const NearestRelevantAirportsInput = z
  .object({
    latitude: z
      .number()
      .min(-90)
      .max(90)
      .describe("Latitude of the location at the center of the search circle."),
    longitude: z
      .number()
      .min(-180)
      .max(180)
      .describe("Longitude of the location at the center of the search circle."),
    radius: z
      .number()
      .int()
      .min(0)
      .max(500)
      .optional()
      .describe("Radius of the search in kilometers (0 to 500, defaults to 500 on the server)."),
    pageLimit: z.number().int().min(0).optional().describe("Maximum items in one page."),
    pageOffset: z.number().int().min(0).optional().describe("Start index of the requested page."),
    sort: z
      .enum(["relevance", "distance", "analytics.flights.score", "analytics.travelers.score"])
      .optional()
      .describe("Attribute used to sort results from the best option to the worst one."),
  })
  .strict();

export type NearestRelevantAirportsInput = z.infer<typeof NearestRelevantAirportsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createNearestRelevantAirportsTool(
  options: ClientOptions = {}
): McpTool<NearestRelevantAirportsInput, AirportCollection> {
  return {
    name: "get_nearest_relevant_airports",
    description:
      "Returns a list of relevant airports near a given latitude/longitude point, optionally limited by radius, paginated and sorted.",
    method: "GET",
    path: "/reference-data/locations/airports",
    operationId: "getNearestRelevantAirports",
    inputSchema: NearestRelevantAirportsInput,
    handler: async (input: NearestRelevantAirportsInput): Promise<AirportCollection> => {
      const parsed = NearestRelevantAirportsInput.parse(input);
      const client = new AirportNearestRelevantClient(options);
      return client.getNearestRelevantAirports(parsed);
    },
  };
}

export type AnyMcpTool = McpTool<NearestRelevantAirportsInput, AirportCollection>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [createNearestRelevantAirportsTool()];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
