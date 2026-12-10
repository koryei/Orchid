import { z } from "zod";
import {
  GravityClient,
  type ClientOptions,
  type GeoidHeight,
  type GravityAnomaly,
} from "./client.js";

const CoordinateShape = {
  latitude: z
    .number()
    .min(-90)
    .max(90)
    .describe("Geographic latitude in degrees, between -90 and 90."),
  longitude: z
    .number()
    .min(-180)
    .max(180)
    .describe("Geographic longitude in degrees, between -180 and 180."),
};

export const GeoidHeightInput = z.object(CoordinateShape).strict();
export type GeoidHeightInput = z.infer<typeof GeoidHeightInput>;

export const GravityAnomalyInput = z.object(CoordinateShape).strict();
export type GravityAnomalyInput = z.infer<typeof GravityAnomalyInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGeoidHeightTool(options: ClientOptions = {}): McpTool<GeoidHeightInput, GeoidHeight> {
  return {
    name: "egm2008_geoid_height",
    description:
      "Calculate the EGM2008 geoid height in metres for a latitude and longitude using the Earth Gravitational Model.",
    method: "GET",
    path: "/egm2008/geoid_height",
    operationId: "app.api_egm2008.endpoints.EGM2008.calculate_height",
    inputSchema: GeoidHeightInput,
    handler: async (input: GeoidHeightInput): Promise<GeoidHeight> => {
      const parsed = GeoidHeightInput.parse(input);
      return new GravityClient(options).geoidHeight(parsed);
    },
  };
}

export function createGravityAnomalyTool(
  options: ClientOptions = {}
): McpTool<GravityAnomalyInput, GravityAnomaly> {
  return {
    name: "egm2008_gravity_anomaly",
    description:
      "Calculate the EGM2008 gravity anomaly in mGal plus xi and eta deflection of vertical components for a latitude and longitude.",
    method: "GET",
    path: "/egm2008/gravity_anomaly",
    operationId: "app.api_egm2008.endpoints.EGM2008.calculate_anomaly",
    inputSchema: GravityAnomalyInput,
    handler: async (input: GravityAnomalyInput): Promise<GravityAnomaly> => {
      const parsed = GravityAnomalyInput.parse(input);
      return new GravityClient(options).gravityAnomaly(parsed);
    },
  };
}

export type GravityMcpTool =
  | McpTool<GeoidHeightInput, GeoidHeight>
  | McpTool<GravityAnomalyInput, GravityAnomaly>;

export const MCP_TOOLS: readonly GravityMcpTool[] = [
  createGeoidHeightTool(),
  createGravityAnomalyTool(),
];

export function findTool(name: string): GravityMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
