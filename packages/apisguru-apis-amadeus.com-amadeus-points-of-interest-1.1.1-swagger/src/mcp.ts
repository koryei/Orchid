import { z } from "zod";
import {
  PointsOfInterestClient,
  type ClientOptions,
  type PointOfInterestResponse,
  type PointsOfInterestCollection,
} from "./client.js";

const CategoriesSchema = z
  .array(z.enum(["SIGHTS", "NIGHTLIFE", "RESTAURANT", "SHOPPING"]))
  .optional()
  .describe(
    "Category of the location. Multiple values can be selected, they are sent as a comma separated list i.e. SIGHTS,SHOPPING."
  );

const PageSchema = {
  pageLimit: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Maximum items in one page (default 10)."),
  pageOffset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Start index of the requested page (default 0)."),
  categories: CategoriesSchema,
};

export const GetPointsOfInterestInput = z
  .object({
    latitude: z.number().min(-90).max(90).describe("Latitude (decimal coordinates)."),
    longitude: z.number().min(-180).max(180).describe("Longitude (decimal coordinates)."),
    radius: z
      .number()
      .int()
      .min(0)
      .max(20)
      .optional()
      .describe("Radius of the search in Kilometer. Can be from 0 to 20, default value is 1 Km."),
    ...PageSchema,
  })
  .strict();

export type GetPointsOfInterestInput = z.infer<typeof GetPointsOfInterestInput>;

export const GetPointsOfInterestBySquareInput = z
  .object({
    north: z.number().min(-90).max(90).describe("Latitude north of bounding box (decimal coordinates)."),
    west: z.number().min(-180).max(180).describe("Longitude west of bounding box (decimal coordinates)."),
    south: z.number().min(-90).max(90).describe("Latitude south of bounding box (decimal coordinates)."),
    east: z.number().min(-180).max(180).describe("Longitude east of bounding box (decimal coordinates)."),
    ...PageSchema,
  })
  .strict();

export type GetPointsOfInterestBySquareInput = z.infer<typeof GetPointsOfInterestBySquareInput>;

export const GetPointOfInterestInput = z
  .object({
    poisId: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9_-]+$/)
      .describe("Identifier of the point of interest, e.g. 9CB40CB5D0."),
  })
  .strict();

export type GetPointOfInterestInput = z.infer<typeof GetPointOfInterestInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetPointsOfInterestTool(
  options: ClientOptions = {}
): McpTool<GetPointsOfInterestInput, PointsOfInterestCollection> {
  return {
    name: "get_points_of_interest",
    description:
      "Returns points of interest (sights, restaurants, nightlife, shopping) for a given latitude/longitude and radius in kilometers, with optional paging and category filters.",
    method: "GET",
    path: "/reference-data/locations/pois",
    operationId: "getPointsOfInterest",
    inputSchema: GetPointsOfInterestInput,
    handler: async (input: GetPointsOfInterestInput): Promise<PointsOfInterestCollection> => {
      const parsed = GetPointsOfInterestInput.parse(input);
      return new PointsOfInterestClient(options).getPointsOfInterest(parsed);
    },
  };
}

export function createGetPointsOfInterestBySquareTool(
  options: ClientOptions = {}
): McpTool<GetPointsOfInterestBySquareInput, PointsOfInterestCollection> {
  return {
    name: "get_points_of_interest_by_square",
    description:
      "Returns points of interest inside a bounding box defined by north/west/south/east decimal coordinates, with optional paging and category filters.",
    method: "GET",
    path: "/reference-data/locations/pois/by-square",
    operationId: "getPointsOfInterestBySquare",
    inputSchema: GetPointsOfInterestBySquareInput,
    handler: async (
      input: GetPointsOfInterestBySquareInput
    ): Promise<PointsOfInterestCollection> => {
      const parsed = GetPointsOfInterestBySquareInput.parse(input);
      return new PointsOfInterestClient(options).getPointsOfInterestBySquare(parsed);
    },
  };
}

export function createGetPointOfInterestTool(
  options: ClientOptions = {}
): McpTool<GetPointOfInterestInput, PointOfInterestResponse> {
  return {
    name: "get_point_of_interest",
    description: "Retrieves a single point of interest by its identifier.",
    method: "GET",
    path: "/reference-data/locations/pois/{poisId}",
    operationId: "getPointOfInterest",
    inputSchema: GetPointOfInterestInput,
    handler: async (input: GetPointOfInterestInput): Promise<PointOfInterestResponse> => {
      const parsed = GetPointOfInterestInput.parse(input);
      return new PointsOfInterestClient(options).getPointOfInterest(parsed.poisId);
    },
  };
}

type AnyTool = McpTool<never, unknown> | McpTool<GetPointsOfInterestInput, PointsOfInterestCollection>;

export const MCP_TOOLS: readonly [
  McpTool<GetPointsOfInterestInput, PointsOfInterestCollection>,
  McpTool<GetPointsOfInterestBySquareInput, PointsOfInterestCollection>,
  McpTool<GetPointOfInterestInput, PointOfInterestResponse>,
] = [
  createGetPointsOfInterestTool(),
  createGetPointsOfInterestBySquareTool(),
  createGetPointOfInterestTool(),
];

export function findTool(
  name: string
): AnyTool | undefined {
  for (const tool of MCP_TOOLS) {
    if (tool.name === name) {
      return tool as AnyTool;
    }
  }
  return undefined;
}
