import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Facility,
  type Station,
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

/** Semantic MCP server exposing every operation of the FaSta API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-deutschebahn.com-fasta-2.1-swagger";
const SERVER_VERSION = "0.0.1";

const facilityTypeSchema = z.enum(["ESCALATOR", "ELEVATOR"]);
const facilityStateSchema = z.enum(["ACTIVE", "INACTIVE", "UNKNOWN"]);
const equipmentNumberSchema = z
  .number()
  .int()
  .min(1)
  .describe("Unique identifier (equipmentnumber) of the facility");
const stationNumberSchema = z.number().int().min(1).describe("Number of the station");

const facilitiesSchema = z
  .object({
    type: z
      .array(facilityTypeSchema)
      .optional()
      .describe("Facility types to select (ESCALATOR and/or ELEVATOR)"),
    state: z
      .array(facilityStateSchema)
      .optional()
      .describe("Operational states to select (ACTIVE, INACTIVE, UNKNOWN)"),
    equipmentnumbers: z
      .array(equipmentNumberSchema)
      .max(100)
      .optional()
      .describe("Equipment numbers to select (at most 100)"),
    stationnumber: stationNumberSchema.optional(),
    area: z
      .array(z.string().min(1))
      .length(4)
      .optional()
      .describe("WGS84 rectangle: longitudeWest, latitudeSouth, longitudeEast, latitudeNorth"),
  })
  .strict();

const facilitySchema = z
  .object({
    equipmentnumber: equipmentNumberSchema,
  })
  .strict();

const stationSchema = z
  .object({
    stationnumber: stationNumberSchema,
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
      name: "find_facilities",
      description:
        "Access public facilities (escalators and elevators) in railway stations from GET /facilities, filtered by type, state, equipment numbers, station number or a WGS84 area rectangle.",
      method: "GET",
      path: "/facilities",
      operationId: "findFacilities",
      inputSchema: facilitiesSchema,
      handler: (input) =>
        run(
          facilitiesSchema,
          input,
          async (parsed): Promise<Facility[]> =>
            client.findFacilities({
              type: parsed.type,
              state: parsed.state,
              equipmentnumbers: parsed.equipmentnumbers,
              stationnumber: parsed.stationnumber,
              area: parsed.area,
            })
        ),
    },
    {
      name: "get_facility_by_equipment_number",
      description:
        "Return the facility identified by its equipmentnumber from GET /facilities/{equipmentnumber}.",
      method: "GET",
      path: "/facilities/{equipmentnumber}",
      operationId: "getFacilityByEquipmentNumber",
      inputSchema: facilitySchema,
      handler: (input) =>
        run(
          facilitySchema,
          input,
          async (parsed): Promise<Facility> =>
            client.getFacilityByEquipmentNumber(parsed.equipmentnumber)
        ),
    },
    {
      name: "find_station_by_station_number",
      description:
        "Return information about a station and its corresponding facilities from GET /stations/{stationnumber}.",
      method: "GET",
      path: "/stations/{stationnumber}",
      operationId: "findStationByStationNumber",
      inputSchema: stationSchema,
      handler: (input) =>
        run(
          stationSchema,
          input,
          async (parsed): Promise<Station> =>
            client.findStationByStationNumber(parsed.stationnumber)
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
