import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Flux,
  type FluxAtEnergy,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Space Radiation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amentum.space-space_radiation-1.1.2-openapi";
const SERVER_VERSION = "0.0.1";

const dateTimeShape = {
  year: z.number().int().describe("Year of the epoch, e.g. 2017"),
  month: z.number().int().min(1).max(12).describe("Month of the year, 1-12"),
  day: z.number().int().min(1).max(31).describe("Day of the month, 1-31"),
};

const timeOfDayShape = {
  hour: z.number().int().min(0).max(23).describe("Hour of the day, 0-23"),
  minute: z.number().int().min(0).max(59).describe("Minute of the hour, 0-59"),
  second: z.number().int().min(0).max(60).describe("Second of the minute, 0-60"),
};

const positionShape = {
  model: z
    .enum(["AE9", "AP9", "SPME", "SPMH", "SPMHE", "SPMO"])
    .describe("Trapped radiation model: AE9 electrons, AP9 protons, SPM plasma electrons/hydrogen/helium/oxygen"),
  coord_sys: z
    .enum(["GDZ", "GEO", "GEI"])
    .describe("Coordinate system: GDZ geodetic/WGS84, GEO geocentric cartesian, GEI geocentric Earth inertial"),
  coord_units: z.enum(["KM", "RE"]).describe("Coordinate units: kilometers or Earth radii"),
  coord1: z.number().describe("First coordinate: X for GEI/GEO, altitude for GDZ"),
  coord2: z.number().describe("Second coordinate: Y for GEI/GEO, latitude (-90..90) for GDZ"),
  coord3: z.number().describe("Third coordinate: Z for GEI/GEO, longitude (0..360) for GDZ"),
};

const gcrFluxDlrSchema = z
  .object({
    ...dateTimeShape,
    z: z.number().describe("Particle atomic number, e.g. 6 for carbon"),
    energy: z.number().min(0).max(1_000_000).describe("Particle energy in MeV/n, valid range [0, 10^6]"),
  })
  .strict();

const trappedFluxMeanSchema = z
  .object({
    ...positionShape,
    ...dateTimeShape,
    ...timeOfDayShape,
  })
  .strict();

const trappedFluxPercentileSchema = z
  .object({
    ...positionShape,
    ...dateTimeShape,
    ...timeOfDayShape,
    percentile: z.number().int().min(0).max(100).describe("Percentile at which to calculate flux (50 is the median)"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "calculate_gcr_flux_dlr",
      description:
        "Calculate the DLR galactic cosmic ray particle flux for a given energy, atomic number and date from GET /gcr/flux_dlr.",
      method: "GET",
      path: "/gcr/flux_dlr",
      operationId: "app.api.endpoints.GCR.calculate_dlr_flux",
      inputSchema: gcrFluxDlrSchema,
      handler: (input) =>
        run(gcrFluxDlrSchema, input, (parsed): Promise<FluxAtEnergy> => client.getGcrFluxDlr(parsed)),
    },
    {
      name: "calculate_trapped_flux_mean",
      description:
        "Calculate the mean trapped-radiation particle flux at given coordinates and date-time from GET /trapped/flux_mean.",
      method: "GET",
      path: "/trapped/flux_mean",
      operationId: "app.api.endpoints.TrappedRadiation.calculate_flux_mean",
      inputSchema: trappedFluxMeanSchema,
      handler: (input) =>
        run(trappedFluxMeanSchema, input, (parsed): Promise<Flux> => client.getTrappedFluxMean(parsed)),
    },
    {
      name: "calculate_trapped_flux_percentile",
      description:
        "Calculate the percentile trapped-radiation particle flux at given coordinates and date-time from GET /trapped/flux_percentile.",
      method: "GET",
      path: "/trapped/flux_percentile",
      operationId: "app.api.endpoints.TrappedRadiation.calculate_flux_percentile",
      inputSchema: trappedFluxPercentileSchema,
      handler: (input) =>
        run(
          trappedFluxPercentileSchema,
          input,
          (parsed): Promise<Flux> => client.getTrappedFluxPercentile(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
