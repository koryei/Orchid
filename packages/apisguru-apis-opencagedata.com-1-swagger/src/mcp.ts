import { z } from "zod";
import { OpenCageClient, type ClientOptions, type GeocodePayload } from "./client.js";

export const GeocodeInput = z
  .object({
    q: z
      .string()
      .min(1)
      .describe("Forward geocoding query string, or a 'lat,lng' pair for reverse geocoding."),
    key: z.string().min(1).describe("OpenCage application API key."),
    version: z.number().int().positive().optional().describe("API version. Defaults to 1."),
    format: z
      .enum(["json", "xml", "map"])
      .optional()
      .describe("Response format: 'json', 'xml' or 'map'. Defaults to 'json'."),
    abbrv: z.boolean().optional().describe("Abbreviate the formatted field of results."),
    address_only: z.boolean().optional().describe("Include only address details in formatted."),
    add_request: z.boolean().optional().describe("Include the originating request in the response."),
    bounds: z
      .string()
      .min(1)
      .optional()
      .describe("Bounding box as min long, min lat, max long, max lat."),
    countrycode: z
      .string()
      .length(2)
      .optional()
      .describe("Two letter ISO 3166-1 Alpha 2 country code limiting results."),
    jsonp: z.string().min(1).optional().describe("Wrap the returned JSON with a function name."),
    language: z.string().min(1).optional().describe("IETF language code such as 'es' or 'pt-BR'."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum results to return."),
    min_confidence: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe("Only return results with at least this confidence (1-10)."),
    no_annotations: z.boolean().optional().describe("Omit annotations from results."),
    no_dedupe: z.boolean().optional().describe("Do not deduplicate results."),
    no_record: z.boolean().optional().describe("Do not log the query content."),
    pretty: z.boolean().optional().describe("Pretty print the results."),
    proximity: z.string().min(1).optional().describe("'lat,lng' pair used to bias results."),
    roadinfo: z.boolean().optional().describe("Match the nearest road and add roadinfo."),
  })
  .strict();

export type GeocodeInput = z.infer<typeof GeocodeInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGeocodeTool(options: ClientOptions = {}): McpTool<GeocodeInput, GeocodePayload> {
  return {
    name: "geocode",
    description:
      "Worldwide forward and reverse geocoding: resolve a place name or a 'lat,lng' pair into formatted addresses, components, bounds, confidence and annotations.",
    method: "GET",
    path: "/v{version}/{format}",
    operationId: "geocode",
    inputSchema: GeocodeInput,
    handler: async (input: GeocodeInput): Promise<GeocodePayload> => {
      const parsed = GeocodeInput.parse(input);
      const client = new OpenCageClient(options);
      return client.geocode(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GeocodeInput, GeocodePayload>[] = [createGeocodeTool()];

export function findTool(name: string): McpTool<GeocodeInput, GeocodePayload> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
