import { z } from "zod";
import {
  LocationScoreClient,
  type CategoryRatedAreasCollection,
  type ClientOptions,
} from "./client.js";

export const GetCategoryRatedAreasInput = z
  .object({
    latitude: z
      .number()
      .min(-90)
      .max(90)
      .describe("Latitude in decimal coordinates (WGS 84), e.g. 41.397158."),
    longitude: z
      .number()
      .min(-180)
      .max(180)
      .describe("Longitude in decimal coordinates (WGS 84), e.g. 2.160873."),
  })
  .strict();

export type GetCategoryRatedAreasInput = z.infer<typeof GetCategoryRatedAreasInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetCategoryRatedAreasTool(
  options: ClientOptions = {}
): McpTool<GetCategoryRatedAreasInput, CategoryRatedAreasCollection> {
  return {
    name: "get_category_rated_areas",
    description:
      "Returns category scores (night life, restaurant, shopping, sight) for the areas around a latitude/longitude coordinate, at several radii in meters.",
    method: "GET",
    path: "/location/analytics/category-rated-areas",
    operationId: "get-category-rated-areas",
    inputSchema: GetCategoryRatedAreasInput,
    handler: async (input: GetCategoryRatedAreasInput): Promise<CategoryRatedAreasCollection> => {
      const parsed = GetCategoryRatedAreasInput.parse(input);
      const client = new LocationScoreClient(options);
      return client.getCategoryRatedAreas(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<GetCategoryRatedAreasInput, CategoryRatedAreasCollection>[] = [
  createGetCategoryRatedAreasTool(),
];

export function findTool(
  name: string
): McpTool<GetCategoryRatedAreasInput, CategoryRatedAreasCollection> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
