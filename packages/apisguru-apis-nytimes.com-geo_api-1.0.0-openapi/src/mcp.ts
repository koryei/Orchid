import { z } from "zod";
import { GeoClient, type ClientOptions, type QueryResult } from "./client.js";

export const QueryInput = z
  .object({
    apiKey: z.string().min(1).optional().describe("New York Times API key sent as the api-key query parameter."),
    name: z.string().min(1).optional().describe("A displayable name for the specified place."),
    latitude: z.string().min(1).optional().describe("The latitude of the specified place."),
    longitude: z.string().min(1).optional().describe("The longitude of the specified place."),
    elevation: z.number().int().optional().describe("The elevation of the specified place, in meters."),
    sw: z
      .string()
      .min(1)
      .optional()
      .describe("Southwest corner of a bounding box as `latitude,longitude`. Requires ne semantics on the server."),
    query: z
      .string()
      .min(1)
      .optional()
      .describe("Search keywords applied to web_description, event_name and venue_name."),
    filter: z.string().min(1).optional().describe("Filters search results based on the facets provided."),
    dateRange: z
      .string()
      .min(1)
      .optional()
      .describe("Start date to end date in the format YYYY-MM-DD:YYYY-MM-DD."),
    facets: z
      .union([z.literal(0), z.literal(1)])
      .optional()
      .describe("When set to 1 a count of all facets is included in the response."),
    sort: z
      .string()
      .min(1)
      .optional()
      .describe("Sorts results, for example `sort_value1+asc,sort_value2+desc`."),
    limit: z.number().int().positive().optional().describe("Limits the number of results returned."),
    offset: z.number().int().nonnegative().optional().describe("Sets the starting point of the result set."),
  })
  .strict();

export type QueryInput = z.infer<typeof QueryInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<QueryResult>;
}

export function createQueryTool(options: ClientOptions = {}): McpTool<QueryInput> {
  return {
    name: "query_geocodes",
    description:
      "Search the New York Times Geographic API for geocoded places and events, returning matching event records.",
    method: "GET",
    path: "/query.json",
    operationId: "get_query_json",
    inputSchema: QueryInput,
    handler: async (input: QueryInput): Promise<QueryResult> => {
      const parsed = QueryInput.parse(input);
      const client = new GeoClient(options);
      return client.query(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<QueryInput>[] = [createQueryTool()];

export function findTool(name: string): McpTool<QueryInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
