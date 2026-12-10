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

/** Semantic MCP server exposing every operation of the MLB Play-by-Play API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-mlb-v3-play-by-play-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["XML", "JSON"])
  .describe("Desired response format: XML or JSON")
  .optional();

const playByPlaySchema = z
  .object({
    gameid: z
      .union([z.string().min(1), z.number().int()])
      .describe("The GameID of an MLB game, e.g. 14620 or 16905"),
    format: formatSchema,
  })
  .strict();

const playByPlayDeltaSchema = z
  .object({
    date: z
      .string()
      .min(1)
      .regex(/^\d{4}-[A-Za-z]{3}-\d{2}$/, "Expected a date like 2017-JUL-31")
      .describe("The date of the game(s), e.g. 2017-JUL-31"),
    minutes: z
      .union([z.string().min(1), z.number().int().positive()])
      .describe("Only plays changed in the last X minutes: 1, 2 ... or all"),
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
        "Fetch the full MLB play-by-play document (game header, innings and every play with its pitches) for one game from GET /{format}/PlayByPlay/{gameid}.",
      method: "GET",
      path: "/{format}/PlayByPlay/{gameid}",
      operationId: "PlayByPlay",
      inputSchema: playByPlaySchema,
      handler: (input) =>
        run(playByPlaySchema, input, async (parsed): Promise<PlayByPlay> =>
          client.playByPlay({ gameid: parsed.gameid, format: parsed.format })
        ),
    },
    {
      name: "play_by_play_delta",
      description:
        "List every play that changed within the last X minutes for the games on a date from GET /{format}/PlayByPlayDelta/{date}/{minutes}.",
      method: "GET",
      path: "/{format}/PlayByPlayDelta/{date}/{minutes}",
      operationId: "PlayByPlayDelta",
      inputSchema: playByPlayDeltaSchema,
      handler: (input) =>
        run(playByPlayDeltaSchema, input, async (parsed): Promise<PlayByPlay[]> =>
          client.playByPlayDelta({ date: parsed.date, minutes: parsed.minutes, format: parsed.format })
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
