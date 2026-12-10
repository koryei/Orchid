import { z } from "zod";
import {
  TravelRecommendationsClient,
  type ClientOptions,
  type RecommendedLocationsResponse,
} from "./client.js";

export const GetRecommendedLocationsInput = z
  .object({
    cityCodes: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9]+(?:,[A-Za-z0-9]+)*$/)
      .describe(
        "City used by the algorithm to recommend new destinations. Several cities can be specified using comma. City codes follow the IATA standard (e.g. PAR)."
      ),
    travelerCountryCode: z
      .string()
      .length(2)
      .regex(/^[A-Za-z]{2}$/)
      .optional()
      .describe(
        "Origin country of the traveler following ISO 3166-1 alpha-2 code format (e.g. US)."
      ),
    destinationCountryCodes: z
      .string()
      .regex(/^[A-Za-z]{2}(?:,[A-Za-z]{2})*$/)
      .optional()
      .describe(
        "List of countries the traveler wants to visit, separated with comma. Country codes follow ISO 3166-1 alpha-2 code format (e.g. US)."
      ),
  })
  .strict();

export type GetRecommendedLocationsInput = z.infer<typeof GetRecommendedLocationsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetRecommendedLocationsTool(
  options: ClientOptions = {}
): McpTool<GetRecommendedLocationsInput, RecommendedLocationsResponse> {
  return {
    name: "get_recommended_locations",
    description:
      "Returns recommended travel destinations for one or more origin city codes, optionally filtered by traveler country and desired destination countries.",
    method: "GET",
    path: "/reference-data/recommended-locations",
    operationId: "getRecommendedLocation",
    inputSchema: GetRecommendedLocationsInput,
    handler: async (input: GetRecommendedLocationsInput): Promise<RecommendedLocationsResponse> => {
      const parsed = GetRecommendedLocationsInput.parse(input);
      const client = new TravelRecommendationsClient(options);
      return client.getRecommendedLocations(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<
  GetRecommendedLocationsInput,
  RecommendedLocationsResponse
>[] = [createGetRecommendedLocationsTool()];

export function findTool(
  name: string
): McpTool<GetRecommendedLocationsInput, RecommendedLocationsResponse> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
