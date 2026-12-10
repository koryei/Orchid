import { z } from "zod";
import {
  AirportCitySearchClient,
  type ClientOptions,
  type LocationCollection,
  type LocationResponse,
} from "./client.js";

export const SearchLocationsInput = z
  .object({
    subType: z
      .array(z.enum(["AIRPORT", "CITY"]))
      .min(1)
      .describe("Sub type of the location, one or more of AIRPORT and CITY."),
    keyword: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9./:()'"-]+$/)
      .describe("Keyword that should represent the start of a word in a city or airport name or code."),
    countryCode: z
      .string()
      .min(2)
      .optional()
      .describe("Country code of the location using ISO 3166-1 alpha-2 code format (e.g. US)."),
    pageLimit: z.number().int().min(1).optional().describe("Maximum items in one page."),
    pageOffset: z.number().int().min(0).optional().describe("Start index of the requested page."),
    sort: z
      .enum(["analytics.travelers.score"])
      .optional()
      .describe("Attribute used for sorting, sorted by travelers score when provided."),
    view: z
      .enum(["LIGHT", "FULL"])
      .optional()
      .describe("Level of information of the reply: LIGHT or FULL."),
  })
  .strict();

export type SearchLocationsInput = z.infer<typeof SearchLocationsInput>;

export const GetLocationInput = z
  .object({
    locationId: z.string().min(1).describe("Identifier of the location, for example CMUC."),
  })
  .strict();

export type GetLocationInput = z.infer<typeof GetLocationInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createSearchLocationsTool(
  options: ClientOptions = {}
): McpTool<SearchLocationsInput, LocationCollection> {
  return {
    name: "search_locations",
    description:
      "Returns a list of airports and cities matching a given keyword, optionally filtered by country code and paginated.",
    method: "GET",
    path: "/reference-data/locations",
    operationId: "getAirportCitySearch",
    inputSchema: SearchLocationsInput,
    handler: async (input: SearchLocationsInput): Promise<LocationCollection> => {
      const parsed = SearchLocationsInput.parse(input);
      const client = new AirportCitySearchClient(options);
      return client.searchLocations(parsed);
    },
  };
}

export function createGetLocationTool(options: ClientOptions = {}): McpTool<GetLocationInput, LocationResponse> {
  return {
    name: "get_location",
    description: "Returns a specific airport or city based on its location identifier.",
    method: "GET",
    path: "/reference-data/locations/{locationId}",
    operationId: "getAirportCity",
    inputSchema: GetLocationInput,
    handler: async (input: GetLocationInput): Promise<LocationResponse> => {
      const parsed = GetLocationInput.parse(input);
      const client = new AirportCitySearchClient(options);
      return client.getLocation(parsed);
    },
  };
}

type AnyMcpTool = McpTool<SearchLocationsInput, LocationCollection> | McpTool<GetLocationInput, LocationResponse>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createSearchLocationsTool(),
  createGetLocationTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
