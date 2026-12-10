import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TravelCenter,
  type TravelCenterList,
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

/** Semantic MCP server exposing every operation of the Reisezentren API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-deutschebahn.com-reisezentren-v1-openapi";
const SERVER_VERSION = "0.0.1";

const listSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .optional()
      .describe("Station name or part of it (at least 3 characters to filter)"),
  })
  .strict();

const locationSchema = z
  .object({
    lat: z.number().min(-90).max(90).describe("Latitude of the location"),
    lon: z.number().min(-180).max(180).describe("Longitude of the location"),
  })
  .strict();

const radiusSchema = z
  .object({
    lat: z.number().min(-90).max(90).describe("Latitude of the location"),
    lon: z.number().min(-180).max(180).describe("Longitude of the location"),
    dist: z.number().positive().describe("Search radius around the location"),
  })
  .strict();

const idSchema = z
  .object({
    id: z.string().min(1).describe("Station id of the travel center"),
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
      name: "list_travel_centers",
      description:
        "Get all station infos, optionally filtered by a station name fragment, from GET /reisezentren.",
      method: "GET",
      path: "/reisezentren",
      operationId: "getTravelCenters",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<TravelCenterList> =>
          client.getTravelCenters({ name: parsed.name })
        ),
    },
    {
      name: "get_travel_center_by_location",
      description:
        "Get information about the station near a latitude/longitude location from GET /reisezentren/loc/{lat}/{lon}.",
      method: "GET",
      path: "/reisezentren/loc/{lat}/{lon}",
      operationId: "getTravelCenterByLocation",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<TravelCenter> =>
          client.getTravelCenterByLocation(parsed.lat, parsed.lon)
        ),
    },
    {
      name: "get_travel_centers_in_radius",
      description:
        "Get stations within a given radius of a location from GET /reisezentren/loc/{lat}/{lon}/{dist}.",
      method: "GET",
      path: "/reisezentren/loc/{lat}/{lon}/{dist}",
      operationId: "getTravelCentersInRadius",
      inputSchema: radiusSchema,
      handler: (input) =>
        run(radiusSchema, input, async (parsed): Promise<TravelCenter> =>
          client.getTravelCentersInRadius(parsed.lat, parsed.lon, parsed.dist)
        ),
    },
    {
      name: "get_travel_center_by_id",
      description: "Get information about a specific station by id from GET /reisezentren/{id}.",
      method: "GET",
      path: "/reisezentren/{id}",
      operationId: "getTravelCenterById",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<TravelCenter> =>
          client.getTravelCenterById(parsed.id)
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
