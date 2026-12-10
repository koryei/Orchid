import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BoardResponse,
  type ClientOptions,
  type JourneyResponse,
  type LocationResponse,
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

/** Semantic MCP server exposing every operation of the Fahrplan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-deutschebahn.com-fahrplan-v1-swagger";
const SERVER_VERSION = "0.0.1";

const isoDateTime = z
  .string()
  .min(10)
  .regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/, "Expected ISO-8601 date, e.g. 2017-04-01T10:30")
  .describe("Date and time in ISO-8601 format, yyyy-mm-ddThh:mm:ss, example: 2017-04-01T10:30");

const locationId = z
  .string()
  .min(1)
  .describe("Id of a location, use attribute 'id' from the result of the location tool");

const arrivalBoardSchema = z
  .object({
    id: locationId,
    date: isoDateTime,
  })
  .strict();

const departureBoardSchema = z
  .object({
    id: locationId,
    date: isoDateTime,
  })
  .strict();

const journeyDetailsSchema = z
  .object({
    id: z
      .string()
      .min(1)
      .describe("Id of a journey, use attribute 'detailsId' from an arrival or departure board"),
  })
  .strict();

const locationSchema = z
  .object({
    name: z.string().min(1).describe("Name or name fragment of a location"),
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
      name: "get_arrival_board",
      description:
        "Get the arrival board of a location at a given date and time (GET /arrivalBoard/{id}).",
      method: "GET",
      path: "/arrivalBoard/{id}",
      operationId: "getArrivalBoard",
      inputSchema: arrivalBoardSchema,
      handler: (input) =>
        run(arrivalBoardSchema, input, async (parsed): Promise<BoardResponse> =>
          client.getArrivalBoard({ id: parsed.id, date: parsed.date })
        ),
    },
    {
      name: "get_departure_board",
      description:
        "Get the departure board of a location at a given date and time (GET /departureBoard/{id}).",
      method: "GET",
      path: "/departureBoard/{id}",
      operationId: "getDepartureBoard",
      inputSchema: departureBoardSchema,
      handler: (input) =>
        run(departureBoardSchema, input, async (parsed): Promise<BoardResponse> =>
          client.getDepartureBoard({ id: parsed.id, date: parsed.date })
        ),
    },
    {
      name: "get_journey_details",
      description:
        "Retrieve details and stops of a journey from a detailsId of a board (GET /journeyDetails/{id}).",
      method: "GET",
      path: "/journeyDetails/{id}",
      operationId: "getJourneyDetails",
      inputSchema: journeyDetailsSchema,
      handler: (input) =>
        run(journeyDetailsSchema, input, async (parsed): Promise<JourneyResponse> =>
          client.getJourneyDetails({ id: parsed.id })
        ),
    },
    {
      name: "get_location",
      description:
        "Get location information (id, name, latitude, longitude) matching a name fragment (GET /location/{name}).",
      method: "GET",
      path: "/location/{name}",
      operationId: "getLocation",
      inputSchema: locationSchema,
      handler: (input) =>
        run(locationSchema, input, async (parsed): Promise<LocationResponse> =>
          client.getLocation({ name: parsed.name })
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
