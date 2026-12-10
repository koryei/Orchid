import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PlayByPlay,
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

/** Semantic MCP server exposing every operation of the NFL v3 Play-by-Play API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nfl-v3-play-by-play-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format. Valid entries are XML or JSON (default JSON).");

const seasonSchema = z
  .string()
  .min(1)
  .describe("Year of the season and season type, e.g. 2015REG, 2015PRE or 2015POST.");

const weekSchema = z
  .string()
  .min(1)
  .describe("Week of the season: preseason 0-4, regular season 1-17, postseason 1-4.");

const playByPlaySchema = z
  .object({
    season: seasonSchema,
    week: weekSchema,
    hometeam: z.string().min(1).describe("Abbreviation of the home team, e.g. WAS."),
    format: formatSchema,
  })
  .strict();

const playByPlayDeltaSchema = z
  .object({
    season: seasonSchema,
    week: weekSchema,
    minutes: z
      .string()
      .min(1)
      .describe("Only return plays that changed in the last X minutes. Valid entries are 1 or 2."),
    format: formatSchema,
  })
  .strict();

const simulationSchema = z
  .object({
    numberofplays: z
      .string()
      .min(1)
      .describe("Number of plays to progress in the live game simulation, e.g. 0, 1, 150."),
    format: formatSchema,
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
      name: "play_by_play",
      description:
        "Fetch the full play-by-play feed (plays, quarters and score) for one NFL game from GET /{format}/PlayByPlay/{season}/{week}/{hometeam}.",
      method: "GET",
      path: "/{format}/PlayByPlay/{season}/{week}/{hometeam}",
      operationId: "PlayByPlay",
      inputSchema: playByPlaySchema,
      handler: (input) =>
        run(playByPlaySchema, input, async (parsed): Promise<PlayByPlay> =>
          client.playByPlay({
            season: parsed.season,
            week: parsed.week,
            hometeam: parsed.hometeam,
            format: parsed.format,
          })
        ),
    },
    {
      name: "play_by_play_delta",
      description:
        "Fetch only the plays that changed in the last 1-2 minutes for a game from GET /{format}/PlayByPlayDelta/{season}/{week}/{minutes}.",
      method: "GET",
      path: "/{format}/PlayByPlayDelta/{season}/{week}/{minutes}",
      operationId: "PlayByPlayDelta",
      inputSchema: playByPlayDeltaSchema,
      handler: (input) =>
        run(playByPlayDeltaSchema, input, async (parsed): Promise<readonly PlayByPlay[]> =>
          client.playByPlayDelta({
            season: parsed.season,
            week: parsed.week,
            minutes: parsed.minutes,
            format: parsed.format,
          })
        ),
    },
    {
      name: "play_by_play_simulation",
      description:
        "Fetch simulated live play-by-play of NFL games from GET /{format}/SimulatedPlayByPlay/{numberofplays}.",
      method: "GET",
      path: "/{format}/SimulatedPlayByPlay/{numberofplays}",
      operationId: "PlayByPlaySimulation",
      inputSchema: simulationSchema,
      handler: (input) =>
        run(simulationSchema, input, async (parsed): Promise<readonly PlayByPlay[]> =>
          client.playByPlaySimulation({
            numberofplays: parsed.numberofplays,
            format: parsed.format,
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
