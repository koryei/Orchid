import { z } from "zod";
import {
  GeoCalculateClient,
  type ClientOptions,
  type GeoConvertRequest,
  type GeoConvertResponse,
  type GeoDistanceRequest,
  type GeoDistanceResponse,
  type GeoFenceRequest,
  type GeoFenceResponse,
  type GeoSkyRequest,
  type GeoSkyResponse,
} from "./client.js";

export const ConvertInput = z
  .object({
    coordinates: z
      .string()
      .min(1)
      .optional()
      .describe("Comma-separated list of geo coordinates to convert."),
    system: z
      .string()
      .min(1)
      .optional()
      .describe("Output standard coordinate system: latlon | utm | mgrs | ecef | epsg3857 | georef | cartesian."),
    format: z
      .string()
      .min(1)
      .optional()
      .describe("Output format: decimal | degree | minutes | seconds. Default is decimal."),
  })
  .strict();

export const DistanceInput = z
  .object({
    coordinate1: z
      .string()
      .min(1)
      .optional()
      .describe("Geo coordinate 1 to calculate from (latlon | utm | mgrs | ecef | epsg3857 | georef | cartesian)."),
    coordinate2: z
      .string()
      .min(1)
      .optional()
      .describe("Geo coordinate 2 to calculate to (latlon | utm | mgrs | ecef | epsg3857 | georef | cartesian)."),
    useEllipse: z.boolean().optional().describe("Use ellipsoid calculation. Default is false, spherical."),
  })
  .strict();

export const FenceInput = z
  .object({
    fenceCoordinates: z
      .array(z.string().min(1))
      .optional()
      .describe("Array of coordinates that define the fence. First and last should match for polygons."),
    checkCoordinates: z
      .array(z.string().min(1))
      .optional()
      .describe("Array of coordinates to check if in the fence."),
  })
  .strict();

export const SkyInput = z
  .object({
    date: z.string().min(1).optional().describe("Date on which to fetch sky data (ISO-8601 date-time)."),
    coordinate: z.string().min(1).optional().describe("Location coordinate of sky data."),
  })
  .strict();

export type ConvertInput = z.infer<typeof ConvertInput>;
export type DistanceInput = z.infer<typeof DistanceInput>;
export type FenceInput = z.infer<typeof FenceInput>;
export type SkyInput = z.infer<typeof SkyInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export type ConvertTool = McpTool<ConvertInput, GeoConvertResponse>;
export type DistanceTool = McpTool<DistanceInput, GeoDistanceResponse>;
export type FenceTool = McpTool<FenceInput, GeoFenceResponse>;
export type SkyTool = McpTool<SkyInput, GeoSkyResponse>;
export type AnyMcpTool = ConvertTool | DistanceTool | FenceTool | SkyTool;

function toRequest(input: ConvertInput): GeoConvertRequest {
  const out: GeoConvertRequest = {};
  if (input.coordinates !== undefined) out.coordinates = input.coordinates;
  if (input.system !== undefined) out.system = input.system;
  if (input.format !== undefined) out.format = input.format;
  return out;
}

function toDistanceRequest(input: DistanceInput): GeoDistanceRequest {
  const out: GeoDistanceRequest = {};
  if (input.coordinate1 !== undefined) out.coordinate1 = input.coordinate1;
  if (input.coordinate2 !== undefined) out.coordinate2 = input.coordinate2;
  if (input.useEllipse !== undefined) out.useEllipse = input.useEllipse;
  return out;
}

function toFenceRequest(input: FenceInput): GeoFenceRequest {
  const out: GeoFenceRequest = {};
  if (input.fenceCoordinates !== undefined) out.fenceCoordinates = input.fenceCoordinates;
  if (input.checkCoordinates !== undefined) out.checkCoordinates = input.checkCoordinates;
  return out;
}

function toSkyRequest(input: SkyInput): GeoSkyRequest {
  const out: GeoSkyRequest = {};
  if (input.date !== undefined) out.date = input.date;
  if (input.coordinate !== undefined) out.coordinate = input.coordinate;
  return out;
}

export function createConvertTool(options: ClientOptions = {}): ConvertTool {
  return {
    name: "convert_coordinates",
    description:
      "Convert a list of geo coordinates between latlon, utm, mgrs, ecef, epsg3857, georef and cartesian systems.",
    method: "POST",
    path: "/Convert",
    operationId: "Convert",
    inputSchema: ConvertInput,
    handler: async (input: ConvertInput): Promise<GeoConvertResponse> =>
      new GeoCalculateClient(options).convert(toRequest(ConvertInput.parse(input))),
  };
}

export function createDistanceTool(options: ClientOptions = {}): DistanceTool {
  return {
    name: "geo_distance",
    description:
      "Calculate the meter distance and bearing between two geo coordinates using spherical or ellipsoid math.",
    method: "POST",
    path: "/Distance",
    operationId: "Distance",
    inputSchema: DistanceInput,
    handler: async (input: DistanceInput): Promise<GeoDistanceResponse> =>
      new GeoCalculateClient(options).distance(toDistanceRequest(DistanceInput.parse(input))),
  };
}

export function createFenceTool(options: ClientOptions = {}): FenceTool {
  return {
    name: "geo_fence",
    description: "Check which coordinates fall inside a polygon fence and report their distance from it.",
    method: "POST",
    path: "/Fence",
    operationId: "Fence",
    inputSchema: FenceInput,
    handler: async (input: FenceInput): Promise<GeoFenceResponse> =>
      new GeoCalculateClient(options).fence(toFenceRequest(FenceInput.parse(input))),
  };
}

export function createSkyTool(options: ClientOptions = {}): SkyTool {
  return {
    name: "sky_information",
    description:
      "Calculate sun, moon, eclipse and celestial event information for a coordinate and date-time.",
    method: "POST",
    path: "/Sky",
    operationId: "Sky",
    inputSchema: SkyInput,
    handler: async (input: SkyInput): Promise<GeoSkyResponse> =>
      new GeoCalculateClient(options).sky(toSkyRequest(SkyInput.parse(input))),
  };
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createConvertTool(),
  createDistanceTool(),
  createFenceTool(),
  createSkyTool(),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
