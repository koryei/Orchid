import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type StationDocument,
  type StationListDocument,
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

/** Semantic MCP server exposing every operation of the NPR Station Finder Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-npr.org-station-finder-3-swagger";
const SERVER_VERSION = "0.0.1";

const searchStationsSchema = z
  .object({
    q: z
      .string()
      .min(1)
      .optional()
      .describe("Search terms: station name, network name, call letters, city, state or zip code"),
    city: z
      .string()
      .regex(/^[A-Za-z '\.]+$/)
      .optional()
      .describe("City to look for stations from; intended to be paired with state"),
    state: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional()
      .describe("Two-letter state abbreviation; intended to be paired with city"),
    lat: z
      .number()
      .optional()
      .describe("Latitude from a geographic coordinate system; only works if paired with lon"),
    lon: z
      .number()
      .optional()
      .describe("Longitude from a geographic coordinate system; only works if paired with lat"),
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("Per-call OAuth access token overriding the client token"),
  })
  .strict()
  .describe("Query parameters of GET /v3/stations");

const getStationByIdSchema = z
  .object({
    stationId: z
      .number()
      .int()
      .positive()
      .describe("The numeric ID of a station, consistent across all of NPR's APIs"),
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("Per-call OAuth access token overriding the client token"),
  })
  .strict()
  .describe("Path parameters of GET /v3/stations/{stationId}");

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
      name: "search_stations",
      description:
        "List NPR member stations close to the caller, or search stations by text query, city/state, or latitude/longitude (GET /v3/stations).",
      method: "GET",
      path: "/v3/stations",
      operationId: "searchStations",
      inputSchema: searchStationsSchema,
      handler: (input) =>
        run(searchStationsSchema, input, async (parsed): Promise<StationListDocument> =>
          client.searchStations(
            { q: parsed.q, city: parsed.city, state: parsed.state, lat: parsed.lat, lon: parsed.lon },
            { accessToken: parsed.accessToken }
          )
        ),
    },
    {
      name: "get_station_by_id",
      description:
        "Retrieve metadata for a single NPR member station by its numeric ID, including branding, streams, donation and podcast links (GET /v3/stations/{stationId}).",
      method: "GET",
      path: "/v3/stations/{stationId}",
      operationId: "getStationById",
      inputSchema: getStationByIdSchema,
      handler: (input) =>
        run(getStationByIdSchema, input, async (parsed): Promise<StationDocument> =>
          client.getStationById(parsed.stationId, { accessToken: parsed.accessToken })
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
