import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BusIncidentsResponse,
  type ClientOptions,
  type ElevatorIncidentsResponse,
  type RailIncidentsResponse,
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

/** Semantic MCP server exposing every operation of the WMATA Incidents API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wmata.com-incidents-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const busSchema = z
  .object({
    route: z
      .string()
      .min(1)
      .optional()
      .describe("Base bus route code such as 90 or X1 (omit for every reported incident)"),
  })
  .strict();

const elevatorSchema = z
  .object({
    stationCode: z
      .string()
      .min(1)
      .optional()
      .describe("Two-letter station code such as A03 or E09 (omit for every reported outage)"),
  })
  .strict();

const railSchema = z.object({}).strict();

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
      name: "get_bus_incidents_xml",
      description:
        "Reported bus incidents and delays as XML from GET /BusIncidents, optionally filtered by base route code.",
      method: "GET",
      path: "/BusIncidents",
      operationId: "getBusIncidentsXml",
      inputSchema: busSchema,
      handler: (input) =>
        run(busSchema, input, async (parsed): Promise<string> =>
          client.getBusIncidentsXml({ route: parsed.route })
        ),
    },
    {
      name: "get_elevator_incidents_xml",
      description:
        "Reported elevator and escalator outages as XML from GET /ElevatorIncidents, optionally filtered by station code.",
      method: "GET",
      path: "/ElevatorIncidents",
      operationId: "getElevatorIncidentsXml",
      inputSchema: elevatorSchema,
      handler: (input) =>
        run(elevatorSchema, input, async (parsed): Promise<string> =>
          client.getElevatorIncidentsXml({ stationCode: parsed.stationCode })
        ),
    },
    {
      name: "get_rail_incidents_xml",
      description: "Reported rail disruptions and delays as XML from GET /Incidents.",
      method: "GET",
      path: "/Incidents",
      operationId: "getRailIncidentsXml",
      inputSchema: railSchema,
      handler: (input) => run(railSchema, input, async (): Promise<string> => client.getRailIncidentsXml()),
    },
    {
      name: "get_bus_incidents_json",
      description:
        "Reported bus incidents and delays as JSON from GET /json/BusIncidents, optionally filtered by base route code.",
      method: "GET",
      path: "/json/BusIncidents",
      operationId: "getBusIncidentsJson",
      inputSchema: busSchema,
      handler: (input) =>
        run(busSchema, input, async (parsed): Promise<BusIncidentsResponse> =>
          client.getBusIncidentsJson({ route: parsed.route })
        ),
    },
    {
      name: "get_elevator_incidents_json",
      description:
        "Reported elevator and escalator outages as JSON from GET /json/ElevatorIncidents, optionally filtered by station code.",
      method: "GET",
      path: "/json/ElevatorIncidents",
      operationId: "getElevatorIncidentsJson",
      inputSchema: elevatorSchema,
      handler: (input) =>
        run(elevatorSchema, input, async (parsed): Promise<ElevatorIncidentsResponse> =>
          client.getElevatorIncidentsJson({ stationCode: parsed.stationCode })
        ),
    },
    {
      name: "get_rail_incidents_json",
      description: "Reported rail disruptions and delays as JSON from GET /json/Incidents.",
      method: "GET",
      path: "/json/Incidents",
      operationId: "getRailIncidentsJson",
      inputSchema: railSchema,
      handler: (input) =>
        run(railSchema, input, async (): Promise<RailIncidentsResponse> => client.getRailIncidentsJson()),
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
