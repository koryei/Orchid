import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud-RF API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cloudrf.com-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const antennaSchema = z
  .object({
    ant: z.number().int().min(0).optional().describe("Antenna pattern code. 1=Vertical dipole (omni)"),
    azi: z.number().int().min(0).max(360).optional().describe("Antenna azimuth in degrees north"),
    hbw: z.number().int().min(0).max(360).optional().describe("Custom horizontal beamwidth (ant=0 only)"),
    pol: z.enum(["h", "v"]).optional().describe("Antenna polarization"),
    tlt: z.number().min(-10).max(90).optional().describe("Antenna tilt in degrees below the horizon"),
    txg: z.number().min(-10).max(60).optional().describe("Transmitter antenna gain in dBi"),
    txl: z.number().min(0).max(60).optional().describe("Feeder loss in dB"),
    vbw: z.number().int().min(0).max(360).optional().describe("Custom vertical beamwidth (ant=0 only)"),
  })
  .strict();

const environmentSchema = z
  .object({
    cll: z.number().int().min(1).max(2).optional().describe("Clutter loss: 1=Hard/LOS, 2=Soft/NLOS"),
    clm: z.number().int().min(1).max(2).optional().describe("Clutter mode: 1=System & custom, 2=Custom"),
    mat: z.number().min(0.1).max(9).optional().describe("Clutter attenuation override in dB/m"),
  })
  .strict();

const modelSchema = z
  .object({
    cli: z.number().int().min(1).max(7).optional().describe("Radio climate for the ITM model"),
    ked: z.number().int().min(0).max(1).optional().describe("Knife edge diffraction toggle"),
    pe: z.number().int().min(1).max(3).optional().describe("Propagation subtype: 1=urban, 2=suburban, 3=rural"),
    pm: z.number().int().min(1).max(20).optional().describe("Propagation model code"),
    rel: z.number().int().min(50).max(99).optional().describe("ITM required reliability as %"),
    ter: z.number().int().min(1).max(6).optional().describe("Terrain code for the ITM model"),
  })
  .strict();

const outputSchema = z
  .object({
    ber: z.number().int().min(0).max(10).optional().describe("Bit error rate code"),
    col: z.string().min(1).optional().describe("Colour schema code or filename"),
    mod: z.number().int().min(1).max(11).optional().describe("Modulation code"),
    nf: z.number().int().min(-120).max(-90).optional().describe("Noise floor in dBm"),
    out: z.number().int().min(1).max(4).optional().describe("Measured units: 1=dB, 2=dBm, 3=dBuV, 4=SNR"),
    rad: z.number().min(0.03).max(300).optional().describe("Radius in kilometres"),
    res: z.number().int().min(2).max(200).optional().describe("Resolution in metres"),
    units: z.enum(["metric", "imperial"]).optional().describe("Distance units"),
  })
  .strict();

const transmitterSchema = z
  .object({
    alt: z.number().min(0.1).max(60000).optional().describe("Altitude above ground level"),
    bwi: z.number().min(0.1).max(100).optional().describe("Bandwidth in MHz"),
    frq: z.number().min(1).max(100000).optional().describe("Centre frequency in MHz"),
    lat: z.number().min(-89).max(89).optional().describe("Latitude in decimal degrees"),
    lon: z.number().min(-180).max(180).optional().describe("Longitude in decimal degrees"),
    txw: z.number().min(0.001).max(2000000).optional().describe("Transmitter power in watts"),
  })
  .strict();

const receiverSchema = z
  .object({
    alt: z.number().min(0.1).max(60000).optional().describe("Altitude above ground level"),
    lat: z.number().min(-89).max(89).optional().describe("Latitude in decimal degrees"),
    lon: z.number().min(-180).max(180).optional().describe("Longitude in decimal degrees"),
    rxg: z.number().min(-10).max(60).optional().describe("Receiver antenna gain in dBi"),
    rxs: z.number().min(-140).max(200).optional().describe("Receiver sensitivity threshold"),
  })
  .strict();

const pointSchema = z
  .object({
    alt: z.number().min(0.1).max(60000).optional().describe("Altitude above ground level"),
    lat: z.number().min(-89).max(89).optional().describe("Latitude in decimal degrees"),
    lon: z.number().min(-180).max(180).optional().describe("Longitude in decimal degrees"),
  })
  .strict();

const featureSchema = z
  .object({
    geometry: z.string().optional().describe("GeoJSON geometry as a string"),
    properties: z.string().optional().describe("Feature properties as a string, e.g. {'height':4,'material':1}"),
    type: z.string().optional().describe("GeoJSON type, normally Feature"),
  })
  .strict();

const calculationShape = {
  antenna: antennaSchema.optional(),
  environment: environmentSchema.optional(),
  model: modelSchema.optional(),
  network: z.string().min(1).max(24).optional().describe("Network name/group"),
  output: outputSchema.optional(),
  receiver: receiverSchema.optional(),
  site: z.string().min(1).max(24).optional().describe("Site name"),
  transmitter: transmitterSchema.optional(),
};

const calculationSchema = z.object(calculationShape).strict();

const pointsSchema = z
  .object({
    ...calculationShape,
    points: z.array(pointSchema).optional().describe("Transmitter coordinates for route analysis"),
  })
  .strict();

const clutterSchema = z
  .object({
    features: z.array(featureSchema).optional().describe("GeoJSON lineString/polygon features"),
    name: z.string().min(1).optional().describe("Clutter dataset name"),
    type: z.string().min(1).optional().describe("GeoJSON collection type"),
  })
  .strict();

const deleteSchema = z.object({ cid: z.number().int().describe("Unique calculation ID number") }).strict();

const deleteNetworkSchema = z.object({ nid: z.string().min(1).describe("Network name") }).strict();

const exportSchema = z
  .object({
    file: z.string().min(1).describe("Calculation file name"),
    fmt: z.enum(["kml", "kmzppa", "shp", "tiff"]).describe("Raster/vector file format"),
  })
  .strict();

const listSchema = z
  .object({
    n: z.number().optional().describe("North bounding box"),
    e: z.number().optional().describe("East bounding box"),
    s: z.number().optional().describe("South bounding box"),
    w: z.number().optional().describe("West bounding box"),
  })
  .strict();

const interferenceSchema = z
  .object({
    network: z.string().min(1).describe("Network name, e.g. Overlapping broadcast stations"),
    name: z.string().min(1).describe("Interference layer name, e.g. QRM_map"),
  })
  .strict();

const meshSchema = z
  .object({
    network: z.string().min(1).describe("Network name, e.g. 100_BLUE_repeaters_nationwide"),
    name: z.string().min(1).describe("Super layer name, e.g. National_map"),
  })
  .strict();

const networkSchema = z
  .object({
    net: z.string().min(1).describe("Network name"),
    nam: z.string().min(1).describe("Super layer name"),
    lat: z.number().min(-90).max(90).describe("Latitude in decimal degrees"),
    lon: z.number().min(-180).max(180).describe("Longitude in decimal degrees"),
    alt: z.number().int().describe("Height above ground level in metres"),
    rxg: z.number().optional().describe("Receiver gain in dBi"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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
      name: "delete_calculation",
      description:
        "Delete a calculation from the database and its file from disk via GET /archive/delete. Warning: destructive.",
      method: "GET",
      path: "/archive/delete",
      operationId: "delete",
      inputSchema: deleteSchema,
      handler: (input) => run(deleteSchema, input, (parsed) => client.deleteCalculation(parsed.cid)),
    },
    {
      name: "delete_network",
      description: "Delete an entire network and its calculations via GET /archive/delete/network.",
      method: "GET",
      path: "/archive/delete/network",
      operationId: "deleteNetwork",
      inputSchema: deleteNetworkSchema,
      handler: (input) => run(deleteNetworkSchema, input, (parsed) => client.deleteNetwork(parsed.nid)),
    },
    {
      name: "export_calculation",
      description:
        "Export a calculation as KML, KMZ, SHP or GeoTIFF for third party viewers via GET /archive/export.",
      method: "GET",
      path: "/archive/export",
      operationId: "export",
      inputSchema: exportSchema,
      handler: (input) => run(exportSchema, input, (parsed) => client.exportCalculation(parsed.file, parsed.fmt)),
    },
    {
      name: "list_archive",
      description:
        "List area and path calculations sorted by time, optionally filtered by a bounding box via GET /archive/list.",
      method: "GET",
      path: "/archive/list",
      operationId: "list",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.listArchive(parsed)),
    },
    {
      name: "create_area",
      description: "Create a point-to-multipoint area heatmap out to a fixed radius (max 300km) via POST /area.",
      method: "POST",
      path: "/area",
      operationId: "area",
      inputSchema: calculationSchema,
      handler: (input) => run(calculationSchema, input, (parsed) => client.area(parsed)),
    },
    {
      name: "add_clutter",
      description: "Upload GeoJSON clutter features to your account via POST /clutter/add.",
      method: "POST",
      path: "/clutter/add",
      operationId: "addClutter",
      inputSchema: clutterSchema,
      handler: (input) => run(clutterSchema, input, (parsed) => client.addClutter(parsed)),
    },
    {
      name: "analyse_interference",
      description:
        "Merge and analyse sites in a network channel to find the best server per location via GET /interference.",
      method: "GET",
      path: "/interference",
      operationId: "interference",
      inputSchema: interferenceSchema,
      handler: (input) =>
        run(interferenceSchema, input, (parsed) => client.interference(parsed.network, parsed.name)),
    },
    {
      name: "merge_mesh",
      description:
        "Merge area calculations of a network into one super layer, promoting stronger signals via GET /mesh.",
      method: "GET",
      path: "/mesh",
      operationId: "mesh",
      inputSchema: meshSchema,
      handler: (input) => run(meshSchema, input, (parsed) => client.mesh(parsed.network, parsed.name)),
    },
    {
      name: "query_network",
      description: "Find the best server(s) in a generated network for a receiver location via GET /network.",
      method: "GET",
      path: "/network",
      operationId: "network",
      inputSchema: networkSchema,
      handler: (input) => run(networkSchema, input, (parsed) => client.network(parsed)),
    },
    {
      name: "create_path",
      description: "Create a point-to-point path profile between Tx and Rx (max 300km) via POST /path.",
      method: "POST",
      path: "/path",
      operationId: "path",
      inputSchema: calculationSchema,
      handler: (input) => run(calculationSchema, input, (parsed) => client.path(parsed)),
    },
    {
      name: "create_points",
      description: "Test many transmitters against one receiver for route analysis via POST /points.",
      method: "POST",
      path: "/points",
      operationId: "points",
      inputSchema: pointsSchema,
      handler: (input) => run(pointsSchema, input, (parsed) => client.points(parsed)),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
