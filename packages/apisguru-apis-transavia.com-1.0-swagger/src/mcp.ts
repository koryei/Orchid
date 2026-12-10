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

/** Semantic MCP server exposing every operation of the Transavia Airports API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-transavia.com-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const listAirportsSchema = z.object({}).strict();

const countryCodeSchema = z
  .object({
    countryCode: z
      .string()
      .min(2)
      .describe("Comma-separated list of 2-character ISO 3166-1 country codes (more than 3 is not allowed)."),
  })
  .strict();

const nearestByCoordinatesSchema = z
  .object({
    latitude: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Latitude in decimals, between -90.0 and 90.0."),
    longitude: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Longitude in decimals, between -180.0 and 180.0."),
    maxDistanceInKm: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Maximum distance in kilometers, between 1 and 500."),
    limit: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Limits the result, 0 or more. Unlimited when omitted."),
  })
  .strict();

const nearestByIdSchema = z
  .object({
    id: z.string().min(1).describe("Airport (IATA code) to search nearest airports for."),
    maxDistanceInKm: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Maximum distance in kilometers, between 1 and 500."),
    limit: z
      .union([z.string(), z.number()])
      .optional()
      .describe("Limits the result, 0 or more. Unlimited when omitted."),
  })
  .strict();

const airportByIdSchema = z
  .object({
    id: z.string().min(3).describe("Airport code (3-character IATA code)."),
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
      name: "list_airports",
      description: "Retrieve all airports known to the Airports API (GET /).",
      method: "GET",
      path: "/",
      operationId: "58d8bcb7a9e6240e200cff24",
      inputSchema: listAirportsSchema,
      handler: (input) => run(listAirportsSchema, input, async () => client.listAirports()),
    },
    {
      name: "list_airports_by_country_code",
      description:
        "Retrieve airports filtered by a comma-separated list of ISO 3166-1 country codes (GET /countrycode/{countryCode}).",
      method: "GET",
      path: "/countrycode/{countryCode}",
      operationId: "58d8bcb8a9e6240e200cff26",
      inputSchema: countryCodeSchema,
      handler: (input) =>
        run(countryCodeSchema, input, async (parsed) =>
          client.listAirportsByCountryCode({ countryCode: parsed.countryCode })
        ),
    },
    {
      name: "find_nearest_airports",
      description:
        "Retrieve the nearest airports for a latitude/longitude pair (GET /nearest).",
      method: "GET",
      path: "/nearest",
      operationId: "58d8bcb8a9e6240e200cff27",
      inputSchema: nearestByCoordinatesSchema,
      handler: (input) =>
        run(nearestByCoordinatesSchema, input, async (parsed) =>
          client.findNearestAirports({
            latitude: parsed.latitude,
            longitude: parsed.longitude,
            maxDistanceInKm: parsed.maxDistanceInKm,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "find_nearest_airports_by_id",
      description:
        "Retrieve the nearest airports around an existing airport IATA code (GET /nearest/{id}).",
      method: "GET",
      path: "/nearest/{id}",
      operationId: "58d8bcb8a9e6240e200cff28",
      inputSchema: nearestByIdSchema,
      handler: (input) =>
        run(nearestByIdSchema, input, async (parsed) =>
          client.findNearestAirportsById({
            id: parsed.id,
            maxDistanceInKm: parsed.maxDistanceInKm,
            limit: parsed.limit,
          })
        ),
    },
    {
      name: "get_airport",
      description: "Retrieve a single airport with its routes by IATA code (GET /{id}).",
      method: "GET",
      path: "/{id}",
      operationId: "58d8bcb7a9e6240e200cff25",
      inputSchema: airportByIdSchema,
      handler: (input) =>
        run(airportByIdSchema, input, async (parsed) => client.getAirport({ id: parsed.id })),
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
