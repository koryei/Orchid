import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Driver,
  type DriverRaceProjection,
  type Race,
  type RaceResult,
  type Series,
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

/** Semantic MCP server exposing every operation of the NASCAR v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nascar-v2-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Desired response format (JSON or XML). Defaults to the client format (json).");

const raceIdSchema = z
  .object({
    raceid: z.string().min(1).describe("Unique FantasyData race ID, e.g. 1 or 2"),
    format: formatSchema,
  })
  .strict();

const driverIdSchema = z
  .object({
    driverid: z.string().min(1).describe("Unique FantasyData driver ID, e.g. 80000268"),
    format: formatSchema,
  })
  .strict();

const seasonSchema = z
  .object({
    season: z.string().min(1).describe("Year of the season, e.g. 2015 or 2016"),
    format: formatSchema,
  })
  .strict();

const emptySchema = z.object({ format: formatSchema }).strict();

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
      name: "driver_race_projections",
      description:
        "Driver race projections (entry list) for a race from GET /{format}/DriverRaceProjections/{raceid}.",
      method: "GET",
      path: "/{format}/DriverRaceProjections/{raceid}",
      operationId: "DriverRaceProjectionsEntryList",
      inputSchema: raceIdSchema,
      handler: (input) =>
        run(raceIdSchema, input, async (parsed): Promise<DriverRaceProjection[]> =>
          client.driverRaceProjections({ raceid: parsed.raceid }, { format: parsed.format })
        ),
    },
    {
      name: "driver_details",
      description: "Details for a single driver from GET /{format}/driver/{driverid}.",
      method: "GET",
      path: "/{format}/driver/{driverid}",
      operationId: "DriverDetails",
      inputSchema: driverIdSchema,
      handler: (input) =>
        run(driverIdSchema, input, async (parsed): Promise<Driver> =>
          client.driverDetails({ driverid: parsed.driverid }, { format: parsed.format })
        ),
    },
    {
      name: "drivers",
      description: "Every NASCAR driver from GET /{format}/drivers.",
      method: "GET",
      path: "/{format}/drivers",
      operationId: "Drivers",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Driver[]> => client.drivers({ format: parsed.format })),
    },
    {
      name: "race_results",
      description: "Race results, including every driver race line, from GET /{format}/raceresult/{raceid}.",
      method: "GET",
      path: "/{format}/raceresult/{raceid}",
      operationId: "RaceResults",
      inputSchema: raceIdSchema,
      handler: (input) =>
        run(raceIdSchema, input, async (parsed): Promise<RaceResult> =>
          client.raceResults({ raceid: parsed.raceid }, { format: parsed.format })
        ),
    },
    {
      name: "races_schedule",
      description: "Races / schedule for a season from GET /{format}/races/{season}.",
      method: "GET",
      path: "/{format}/races/{season}",
      operationId: "RacesSchedule",
      inputSchema: seasonSchema,
      handler: (input) =>
        run(seasonSchema, input, async (parsed): Promise<Race[]> =>
          client.racesSchedule({ season: parsed.season }, { format: parsed.format })
        ),
    },
    {
      name: "series",
      description: "Every NASCAR series from GET /{format}/series.",
      method: "GET",
      path: "/{format}/series",
      operationId: "Series",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Series[]> => client.series({ format: parsed.format })),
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
