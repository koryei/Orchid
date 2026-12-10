/**
 * Semantic MCP (Model Context Protocol) server surface for the Amentum
 * Atmosphere API 1.1.1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AtmosphereClient}.
 */
import { z } from "zod";
import { AtmosphereClient } from "./client";

/** A single MCP tool exposing one atmosphere-model operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AtmosphereClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AtmosphereClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AtmosphereClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const year = z.number().int().min(1900).max(2100).describe("Year in YYYY format");
const month = z.number().int().min(1).max(12).describe("Month in MM format");
const day = z.number().int().min(1).max(31).describe("Day in DD format");
const altitude = z.number().min(0).max(1000).describe("Altitude in (km)");
const geodeticLatitude = z.number().min(-90).max(90).describe("Geodetic latitude in degrees, -90 to 90");
const geodeticLongitude = z.number().min(-360).max(360).describe("Geodetic longitude in degrees, 0 to 360");
const utc = z.number().min(0).max(24).describe("Coordinated Universal Time (hrs)");

const dateTimeAndPosition = { year, month, day, altitude, geodetic_latitude: geodeticLatitude, geodetic_longitude: geodeticLongitude, utc };

const jb2008Schema = z.object({ ...dateTimeAndPosition }).strict();

const nrlmsise00Schema = z
  .object({
    ...dateTimeAndPosition,
    f107a: z
      .number()
      .min(0)
      .max(500)
      .optional()
      .describe("81 day average of the F10.7 cm flux (SFU); fetched from NOAA when omitted"),
    f107: z
      .number()
      .min(0)
      .max(500)
      .optional()
      .describe("Daily F10.7 cm radio flux for the previous day (SFU); fetched from NOAA when omitted"),
    ap: z.number().min(0).max(400).optional().describe("Daily average Ap geomagnetic index; computed from GFZ data when omitted"),
  })
  .strict();

const wamIpeSchema = z
  .object({
    latitude: z.number().min(-90).max(90).describe("Latitude in degrees, -90 to 90"),
    longitude: z.number().min(-360).max(360).describe("Longitude in degrees, 0 to 360 or -180 to 180"),
    altitude,
    year,
    month,
    day,
    hour: z.number().int().min(0).max(23).describe("UTC hour of the day in 24 hour format"),
    minute: z.number().int().min(0).max(59).describe("Minute of the given hour"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_jb2008_density",
    description:
      "Compute thermospheric mass density and temperatures at a given altitude, geodetic position and UTC time with the JB2008 model.",
    method: "GET",
    path: "/jb2008",
    inputSchema: jb2008Schema,
    handler: (input, client) => client.getJb2008(input),
  }),
  defineTool({
    name: "get_nrlmsise00_composition",
    description:
      "Compute atmospheric composition, total mass density and temperatures at a given altitude, geodetic position and UTC time with the NRLMSISE-00 model.",
    method: "GET",
    path: "/nrlmsise00",
    inputSchema: nrlmsise00Schema,
    handler: (input, client) => client.getNrlmsise00(input),
  }),
  defineTool({
    name: "get_wam_ipe_forecast",
    description:
      "Forecast neutral winds, ion and molecular densities and temperature at a position and time on the 42-48 hour WAM-IPE horizon.",
    method: "GET",
    path: "/wam-ipe",
    inputSchema: wamIpeSchema,
    handler: (input, client) => client.getWamIpe(input),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AtmosphereClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
