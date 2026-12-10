import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type SafetyRatedLocationListResponse,
  type SafetyRatedLocationResponse,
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

/** Semantic MCP server exposing every operation of the Amadeus Safe Place API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amadeus.com-amadeus-safe-place--1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const pageSchema = {
  pageLimit: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Maximum number of items returned in one page (query parameter page[limit])"),
  pageOffset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Start index of the requested page (query parameter page[offset])"),
};

const safetyRankingSchema = z
  .object({
    latitude: z.number().min(-90).max(90).describe("Latitude of the search centre in decimal degrees"),
    longitude: z.number().min(-180).max(180).describe("Longitude of the search centre in decimal degrees"),
    radius: z
      .number()
      .int()
      .min(0)
      .max(20)
      .optional()
      .describe("Radius of the search in kilometres, 0 to 20 (default 1)"),
    ...pageSchema,
  })
  .strict();

const safetyRankBySquareSchema = z
  .object({
    north: z.number().min(-90).max(90).describe("Latitude north of the bounding box"),
    west: z.number().min(-180).max(180).describe("Longitude west of the bounding box"),
    south: z.number().min(-90).max(90).describe("Latitude south of the bounding box"),
    east: z.number().min(-180).max(180).describe("Longitude east of the bounding box"),
    ...pageSchema,
  })
  .strict();

const locationSafetyRankingSchema = z
  .object({
    safetyRatedLocationId: z
      .string()
      .min(1)
      .describe("Identifier of the safety rated location (path parameter safety-rated-locationId)"),
    ...pageSchema,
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
      name: "get_safety_ranking",
      description:
        "Returns the safety rating of the locations around a latitude/longitude within a radius, from GET /safety/safety-rated-locations.",
      method: "GET",
      path: "/safety/safety-rated-locations",
      operationId: "getSafetyRanking",
      inputSchema: safetyRankingSchema,
      handler: (input) =>
        run(
          safetyRankingSchema,
          input,
          async (parsed): Promise<SafetyRatedLocationListResponse> =>
            client.getSafetyRanking({
              latitude: parsed.latitude,
              longitude: parsed.longitude,
              radius: parsed.radius,
              pageLimit: parsed.pageLimit,
              pageOffset: parsed.pageOffset,
            })
        ),
    },
    {
      name: "get_safety_rank_by_square",
      description:
        "Returns the safety rating of every location inside a bounding box, from GET /safety/safety-rated-locations/by-square.",
      method: "GET",
      path: "/safety/safety-rated-locations/by-square",
      operationId: "getSafetyRankBySquare",
      inputSchema: safetyRankBySquareSchema,
      handler: (input) =>
        run(
          safetyRankBySquareSchema,
          input,
          async (parsed): Promise<SafetyRatedLocationListResponse> =>
            client.getSafetyRankBySquare({
              north: parsed.north,
              west: parsed.west,
              south: parsed.south,
              east: parsed.east,
              pageLimit: parsed.pageLimit,
              pageOffset: parsed.pageOffset,
            })
        ),
    },
    {
      name: "get_location_safety_ranking",
      description:
        "Retrieves the safety information of one location by its id, from GET /safety/safety-rated-locations/{safety-rated-locationId}.",
      method: "GET",
      path: "/safety/safety-rated-locations/{safety-rated-locationId}",
      operationId: "getLocationSafetyRanking",
      inputSchema: locationSafetyRankingSchema,
      handler: (input) =>
        run(
          locationSafetyRankingSchema,
          input,
          async (parsed): Promise<SafetyRatedLocationResponse> =>
            client.getLocationSafetyRanking({
              safetyRatedLocationId: parsed.safetyRatedLocationId,
              pageLimit: parsed.pageLimit,
              pageOffset: parsed.pageOffset,
            })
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
