import { z } from "zod";
import { PlaceKitClient, type ClientOptions, type SearchResults } from "./client.js";

const languageSchema = z
  .enum(["en", "fr"])
  .describe("Two-letter ISO 639-1 language code used to translate results when available.");

const typesSchema = z
  .array(
    z
      .enum([
        "airport",
        "-airport",
        "bus",
        "-bus",
        "city",
        "-city",
        "country",
        "-country",
        "street",
        "-street",
        "tourism",
        "-tourism",
        "townhall",
        "-townhall",
        "train",
        "-train",
      ])
      .describe("Entity type to include, or exclude when prefixed with a dash.")
  )
  .describe("Types of record to return. All types are returned by default.");

const queryParameters = {
  coordinates: z
    .string()
    .regex(/^-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?$/, "Expected \"latitude, longitude\"")
    .optional()
    .describe("GPS coordinates as \"latitude, longitude\" used to improve relevancy around an area."),
  countries: z
    .array(z.string().min(2).max(2).describe("Two-letter ISO 3166-1 alpha-2 country code."))
    .optional()
    .describe("Restrict results to the given countries. A single country gives the best accuracy."),
  countryByIP: z
    .boolean()
    .optional()
    .describe("Automatically select the country from the caller IP location; countries acts as fallback."),
  language: languageSchema.optional(),
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe("Maximum number of results to return (1 to 20, defaults to 5)."),
  types: typesSchema.optional(),
};

export const ReverseInput = z
  .object({
    ...queryParameters,
    countryByIP: z
      .boolean()
      .optional()
      .describe(
        "Automatically select the country to search in from the caller IP location. Defaults to true; countries acts as fallback."
      ),
  })
  .strict();

export type ReverseInput = z.infer<typeof ReverseInput>;

export const SearchInput = z
  .object({
    ...queryParameters,
    query: z
      .string()
      .optional()
      .describe("Search query terms, for example \"42 avenue Champs Elysees Paris\"."),
  })
  .strict();

export type SearchInput = z.infer<typeof SearchInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<SearchResults>;
}

export function createReverseTool(options: ClientOptions = {}): McpTool<ReverseInput> {
  return {
    name: "reverse_geocode",
    description:
      "Find the closest addresses around GPS coordinates, or around the caller IP location when coordinates are omitted.",
    method: "POST",
    path: "/reverse",
    operationId: "reverse",
    inputSchema: ReverseInput,
    handler: async (input: ReverseInput): Promise<SearchResults> => {
      const parsed = ReverseInput.parse(input);
      const client = new PlaceKitClient(options);
      return client.reverse(parsed);
    },
  };
}

export function createSearchTool(options: ClientOptions = {}): McpTool<SearchInput> {
  return {
    name: "search_addresses",
    description:
      "Forward geocode a textual address query and return the best matching entities ranked by relevance.",
    method: "POST",
    path: "/search",
    operationId: "search",
    inputSchema: SearchInput,
    handler: async (input: SearchInput): Promise<SearchResults> => {
      const parsed = SearchInput.parse(input);
      const client = new PlaceKitClient(options);
      return client.search(parsed);
    },
  };
}

export type PlaceKitTool = McpTool<ReverseInput> | McpTool<SearchInput>;

export const MCP_TOOLS: readonly PlaceKitTool[] = [
  createReverseTool() as PlaceKitTool,
  createSearchTool() as PlaceKitTool,
];

export function findTool(name: string): PlaceKitTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
