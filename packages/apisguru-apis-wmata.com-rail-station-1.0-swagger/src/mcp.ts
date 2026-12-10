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

/** Semantic MCP server exposing every operation of the WMATA Rail Station API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wmata.com-rail-station-1.0-swagger";
const SERVER_VERSION = "1.0";

const emptySchema = z.object({}).strict();

const lineCodeSchema = z
  .enum(["RD", "YL", "GR", "BL", "OR", "SV"])
  .describe("Two-letter line code: RD, YL, GR, BL, OR or SV");

const pairSchema = z
  .object({
    FromStationCode: z.string().min(1).describe("Station code for the origin station"),
    ToStationCode: z.string().min(1).describe("Station code for the destination station"),
  })
  .strict();

const optionalPairSchema = z
  .object({
    FromStationCode: z.string().min(1).optional().describe("Station code for the origin station"),
    ToStationCode: z.string().min(1).optional().describe("Station code for the destination station"),
  })
  .strict();

const optionalStationCodeSchema = z
  .object({
    StationCode: z.string().min(1).optional().describe("Station code, e.g. A01"),
  })
  .strict();

const requiredStationCodeSchema = z
  .object({
    StationCode: z.string().min(1).describe("Station code, e.g. A01"),
  })
  .strict();

const lineCodeFilterSchema = z.object({ LineCode: lineCodeSchema.optional() }).strict();

const entranceSearchSchema = z
  .object({
    Lat: z.number().optional().describe("Center point latitude"),
    Lon: z.number().optional().describe("Center point longitude"),
    Radius: z.number().optional().describe("Search radius in meters"),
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
      name: "get_lines",
      description: "Return XML rail line information (display name, end and start station codes).",
      method: "GET",
      path: "/Lines",
      operationId: "5476364f031f5909e4fe3314",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string> => client.getLines()),
    },
    {
      name: "get_path",
      description: "Return XML ordered stations and distances between two stations on the same line.",
      method: "GET",
      path: "/Path",
      operationId: "5476364f031f5909e4fe3316",
      inputSchema: pairSchema,
      handler: (input) =>
        run(pairSchema, input, async (parsed): Promise<string> =>
          client.getPath({
            FromStationCode: parsed.FromStationCode,
            ToStationCode: parsed.ToStationCode,
          })
        ),
    },
    {
      name: "get_src_station_to_dst_station_info",
      description: "Return XML distance, fare information and estimated travel time between two stations.",
      method: "GET",
      path: "/SrcStationToDstStationInfo",
      operationId: "5476364f031f5909e4fe331b",
      inputSchema: optionalPairSchema,
      handler: (input) =>
        run(optionalPairSchema, input, async (parsed): Promise<string> =>
          client.getSrcStationToDstStationInfo({
            FromStationCode: parsed.FromStationCode,
            ToStationCode: parsed.ToStationCode,
          })
        ),
    },
    {
      name: "get_station_entrances",
      description: "Return XML station entrances near a latitude/longitude within a radius in meters.",
      method: "GET",
      path: "/StationEntrances",
      operationId: "5476364f031f5909e4fe3317",
      inputSchema: entranceSearchSchema,
      handler: (input) =>
        run(entranceSearchSchema, input, async (parsed): Promise<string> =>
          client.getStationEntrances({ Lat: parsed.Lat, Lon: parsed.Lon, Radius: parsed.Radius })
        ),
    },
    {
      name: "get_station_info",
      description: "Return XML station location and address information for one station code.",
      method: "GET",
      path: "/StationInfo",
      operationId: "5476364f031f5909e4fe3318",
      inputSchema: requiredStationCodeSchema,
      handler: (input) =>
        run(requiredStationCodeSchema, input, async (parsed): Promise<string> =>
          client.getStationInfo({ StationCode: parsed.StationCode })
        ),
    },
    {
      name: "get_station_parking",
      description: "Return XML parking information for one station or for all stations.",
      method: "GET",
      path: "/StationParking",
      operationId: "5476364f031f5909e4fe3315",
      inputSchema: optionalStationCodeSchema,
      handler: (input) =>
        run(optionalStationCodeSchema, input, async (parsed): Promise<string> =>
          client.getStationParking({ StationCode: parsed.StationCode })
        ),
    },
    {
      name: "get_station_times",
      description: "Return XML opening times and scheduled first/last train times per station.",
      method: "GET",
      path: "/StationTimes",
      operationId: "5476364f031f5909e4fe331a",
      inputSchema: optionalStationCodeSchema,
      handler: (input) =>
        run(optionalStationCodeSchema, input, async (parsed): Promise<string> =>
          client.getStationTimes({ StationCode: parsed.StationCode })
        ),
    },
    {
      name: "get_stations",
      description: "Return the XML station list, optionally filtered by two-letter line code.",
      method: "GET",
      path: "/Stations",
      operationId: "5476364f031f5909e4fe3319",
      inputSchema: lineCodeFilterSchema,
      handler: (input) =>
        run(lineCodeFilterSchema, input, async (parsed): Promise<string> =>
          client.getStations({ LineCode: parsed.LineCode })
        ),
    },
    {
      name: "get_json_lines",
      description: "Return JSON rail line information.",
      method: "GET",
      path: "/json/jLines",
      operationId: "5476364f031f5909e4fe330c",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getJsonLines()),
    },
    {
      name: "get_json_path",
      description: "Return JSON ordered stations and distances between two stations on the same line.",
      method: "GET",
      path: "/json/jPath",
      operationId: "5476364f031f5909e4fe330e",
      inputSchema: pairSchema,
      handler: (input) =>
        run(pairSchema, input, async (parsed) =>
          client.getJsonPath({
            FromStationCode: parsed.FromStationCode,
            ToStationCode: parsed.ToStationCode,
          })
        ),
    },
    {
      name: "get_json_src_station_to_dst_station_info",
      description: "Return JSON distance, fare information and estimated travel time between two stations.",
      method: "GET",
      path: "/json/jSrcStationToDstStationInfo",
      operationId: "5476364f031f5909e4fe3313",
      inputSchema: optionalPairSchema,
      handler: (input) =>
        run(optionalPairSchema, input, async (parsed) =>
          client.getJsonSrcStationToDstStationInfo({
            FromStationCode: parsed.FromStationCode,
            ToStationCode: parsed.ToStationCode,
          })
        ),
    },
    {
      name: "get_json_station_entrances",
      description: "Return JSON station entrances near a latitude/longitude within a radius in meters.",
      method: "GET",
      path: "/json/jStationEntrances",
      operationId: "5476364f031f5909e4fe330f",
      inputSchema: entranceSearchSchema,
      handler: (input) =>
        run(entranceSearchSchema, input, async (parsed) =>
          client.getJsonStationEntrances({ Lat: parsed.Lat, Lon: parsed.Lon, Radius: parsed.Radius })
        ),
    },
    {
      name: "get_json_station_info",
      description: "Return JSON station location and address information for one station code.",
      method: "GET",
      path: "/json/jStationInfo",
      operationId: "5476364f031f5909e4fe3310",
      inputSchema: requiredStationCodeSchema,
      handler: (input) =>
        run(requiredStationCodeSchema, input, async (parsed) =>
          client.getJsonStationInfo({ StationCode: parsed.StationCode })
        ),
    },
    {
      name: "get_json_station_parking",
      description: "Return JSON parking information for one station or for all stations.",
      method: "GET",
      path: "/json/jStationParking",
      operationId: "5476364f031f5909e4fe330d",
      inputSchema: optionalStationCodeSchema,
      handler: (input) =>
        run(optionalStationCodeSchema, input, async (parsed) =>
          client.getJsonStationParking({ StationCode: parsed.StationCode })
        ),
    },
    {
      name: "get_json_station_times",
      description: "Return JSON opening times and scheduled first/last train times per station.",
      method: "GET",
      path: "/json/jStationTimes",
      operationId: "5476364f031f5909e4fe3312",
      inputSchema: optionalStationCodeSchema,
      handler: (input) =>
        run(optionalStationCodeSchema, input, async (parsed) =>
          client.getJsonStationTimes({ StationCode: parsed.StationCode })
        ),
    },
    {
      name: "get_json_stations",
      description: "Return the JSON station list, optionally filtered by two-letter line code.",
      method: "GET",
      path: "/json/jStations",
      operationId: "5476364f031f5909e4fe3311",
      inputSchema: lineCodeFilterSchema,
      handler: (input) =>
        run(lineCodeFilterSchema, input, async (parsed) =>
          client.getJsonStations({ LineCode: parsed.LineCode })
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
