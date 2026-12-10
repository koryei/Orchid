import { z } from "zod";
import { ApiError, OrchidClient, type News } from "./client";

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

/** Semantic MCP server exposing every operation of the Premium News API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nfl-v3-rotoballer-premium-news-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["xml", "json"])
  .optional()
  .describe("Desired response format. Valid entries are XML or JSON (default JSON).");

const dateSchema = z
  .string()
  .min(1)
  .describe("The date of the news, e.g. 2017-JUL-31 or 2017-SEP-01");

const playerIdSchema = z
  .union([z.string().min(1), z.number().int().nonnegative()])
  .describe("Unique FantasyData Player ID, e.g. 10000507");

const teamSchema = z.string().min(1).max(16).describe("Abbreviation of the team, e.g. WAS");

const newsInputSchema = z.object({ format: formatSchema }).strict();

const newsByDateInputSchema = z.object({ format: formatSchema, date: dateSchema }).strict();

const newsByPlayerInputSchema = z.object({ format: formatSchema, playerId: playerIdSchema }).strict();

const newsByTeamInputSchema = z.object({ format: formatSchema, team: teamSchema }).strict();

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
      name: "premium_news",
      description:
        "Fetch every RotoBaller premium NFL news article available in the feed (GET /{format}/RotoBallerPremiumNews).",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNews",
      operationId: "PremiumNews",
      inputSchema: newsInputSchema,
      handler: (input) =>
        run(newsInputSchema, input, async (parsed): Promise<News[]> => client.premiumNews({ format: parsed.format })),
    },
    {
      name: "premium_news_by_date",
      description:
        "Fetch RotoBaller premium NFL news articles published on a single date, e.g. 2017-JUL-31 (GET /{format}/RotoBallerPremiumNewsByDate/{date}).",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByDate/{date}",
      operationId: "PremiumNewsByDate",
      inputSchema: newsByDateInputSchema,
      handler: (input) =>
        run(newsByDateInputSchema, input, async (parsed): Promise<News[]> =>
          client.premiumNewsByDate({ format: parsed.format, date: parsed.date })
        ),
    },
    {
      name: "premium_news_by_player",
      description:
        "Fetch RotoBaller premium NFL news articles about a single FantasyData player ID (GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}).",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
      operationId: "PremiumNewsByPlayer",
      inputSchema: newsByPlayerInputSchema,
      handler: (input) =>
        run(newsByPlayerInputSchema, input, async (parsed): Promise<News[]> =>
          client.premiumNewsByPlayer({ format: parsed.format, playerId: parsed.playerId })
        ),
    },
    {
      name: "premium_news_by_team",
      description:
        "Fetch RotoBaller premium NFL news articles about a single team abbreviation, e.g. WAS (GET /{format}/RotoBallerPremiumNewsByTeam/{team}).",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByTeam/{team}",
      operationId: "PremiumNewsByTeam",
      inputSchema: newsByTeamInputSchema,
      handler: (input) =>
        run(newsByTeamInputSchema, input, async (parsed): Promise<News[]> =>
          client.premiumNewsByTeam({ format: parsed.format, team: parsed.team })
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

export type { News };
