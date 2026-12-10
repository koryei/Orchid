import { z } from "zod";
import { GeomagClient, type ClientOptions, type MagneticField } from "./client.js";

export const MagneticFieldInput = z
  .object({
    altitude: z
      .number()
      .finite()
      .min(0)
      .max(600)
      .describe("Geodetic altitude in kilometres, from 0 km to 600 km."),
    latitude: z
      .number()
      .finite()
      .min(-90)
      .max(90)
      .describe("Geodetic latitude in degrees, -90 (south) to 90 (north)."),
    longitude: z
      .number()
      .finite()
      .min(-180)
      .max(180)
      .describe("Geodetic longitude in degrees, -180 (west) to 180 (east)."),
    year: z
      .number()
      .finite()
      .min(2015)
      .max(2025)
      .describe("Decimal year in the range 2015-2025, for example 2020.5 for half way through 2020."),
  })
  .strict();

export type MagneticFieldInput = z.infer<typeof MagneticFieldInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<MagneticField>;
}

export function createMagneticFieldTool(options: ClientOptions = {}): McpTool<MagneticFieldInput> {
  return {
    name: "magnetic_field",
    description:
      "Calculate magnetic declination, inclination, total field intensity and grid variation of the Earth's magnetic field for a geodetic altitude, latitude, longitude and decimal year.",
    method: "GET",
    path: "/magnetic_field",
    operationId: "app.api_wmm.endpoints.WMM.magnetic_field",
    inputSchema: MagneticFieldInput,
    handler: async (input: MagneticFieldInput): Promise<MagneticField> => {
      const parsed = MagneticFieldInput.parse(input);
      const client = new GeomagClient(options);
      return client.magneticField(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<MagneticFieldInput>[] = [createMagneticFieldTool()];

export function findTool(name: string): McpTool<MagneticFieldInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
