import { z } from "zod";
import { Bng2LatLongClient, type BngConversion, type ClientOptions } from "./client.js";

export const ConvertCoordinatesInput = z
  .object({
    easting: z
      .number()
      .int()
      .nonnegative()
      .describe("An OSGB36 (British National Grid) easting, for example 326897."),
    northing: z
      .number()
      .int()
      .nonnegative()
      .describe("An OSGB36 (British National Grid) northing, for example 673919."),
  })
  .strict();

export type ConvertCoordinatesInput = z.infer<typeof ConvertCoordinatesInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<BngConversion>;
}

export function createConvertCoordinatesTool(options: ClientOptions = {}): McpTool<ConvertCoordinatesInput> {
  return {
    name: "convert_bng_to_latlong",
    description:
      "Convert an OSGB36 easting and northing (British National Grid) into WGS84 latitude and longitude.",
    method: "GET",
    path: "/bng2latlong/{easting}/{northing}",
    operationId: "getBng2latlongEastingNorthing",
    inputSchema: ConvertCoordinatesInput,
    handler: async (input: ConvertCoordinatesInput): Promise<BngConversion> => {
      const parsed = ConvertCoordinatesInput.parse(input);
      const client = new Bng2LatLongClient(options);
      return client.convert(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<ConvertCoordinatesInput>[] = [createConvertCoordinatesTool()];

export function findTool(name: string): McpTool<ConvertCoordinatesInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
