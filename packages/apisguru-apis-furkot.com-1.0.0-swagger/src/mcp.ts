import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Step, type Trip } from "./client";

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

/** Semantic MCP server exposing every operation of the Furkot Trips API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-furkot.com-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const listTripsSchema = z
  .object({
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("OAuth2 bearer access token overriding the client token (scope read:trips)"),
  })
  .strict();

const listTripStopsSchema = z
  .object({
    trip_id: z.string().min(1).describe("Unique id of the trip whose stops should be listed"),
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("OAuth2 bearer access token overriding the client token (scope read:trips)"),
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
      name: "list_trips",
      description:
        "List the trips of the authenticated Furkot user from GET /trip (OAuth2 scope read:trips).",
      method: "GET",
      path: "/trip",
      operationId: "listTrips",
      inputSchema: listTripsSchema,
      handler: (input) =>
        run(listTripsSchema, input, async (parsed): Promise<Trip[]> =>
          client.listTrips({ accessToken: parsed.accessToken })
        ),
    },
    {
      name: "list_trip_stops",
      description:
        "List every stop of a trip identified by trip_id from GET /trip/{trip_id}/stop (OAuth2 scope read:trips).",
      method: "GET",
      path: "/trip/{trip_id}/stop",
      operationId: "listTripStops",
      inputSchema: listTripStopsSchema,
      handler: (input) =>
        run(listTripStopsSchema, input, async (parsed): Promise<Step[]> =>
          client.listTripStops(parsed.trip_id, { accessToken: parsed.accessToken })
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
