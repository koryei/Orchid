import { z } from "zod";
import { ApiError, OrchidClient, type Article, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the NFL v3 RotoBaller Articles API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nfl-v3-rotoballer-articles-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["xml", "json"])
  .optional()
  .describe("Desired response format. Valid entries are XML or JSON (default json).");

const articlesSchema = z
  .object({
    format: formatSchema,
  })
  .strict();

const articlesByDateSchema = z
  .object({
    format: formatSchema,
    date: z
      .string()
      .min(1)
      .describe("The date of the news, e.g. 2017-JUL-31 or 2017-SEP-01."),
  })
  .strict();

const articlesByPlayerSchema = z
  .object({
    format: formatSchema,
    playerid: z
      .union([z.string().min(1), z.number().int().nonnegative()])
      .describe("Unique FantasyData Player ID, e.g. 10000507."),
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
      name: "rotoballer_articles",
      description:
        "Fetch every RotoBaller NFL article from GET /{format}/RotoBallerArticles, optionally choosing the XML or JSON response format.",
      method: "GET",
      path: "/{format}/RotoBallerArticles",
      operationId: "RotoballerArticles",
      inputSchema: articlesSchema,
      handler: (input) =>
        run(articlesSchema, input, async (parsed): Promise<Article[]> =>
          client.rotoballerArticles({ format: parsed.format })
        ),
    },
    {
      name: "rotoballer_articles_by_date",
      description:
        "Fetch the RotoBaller NFL articles published on a given date from GET /{format}/RotoBallerArticlesByDate/{date}.",
      method: "GET",
      path: "/{format}/RotoBallerArticlesByDate/{date}",
      operationId: "RotoballerArticlesByDate",
      inputSchema: articlesByDateSchema,
      handler: (input) =>
        run(articlesByDateSchema, input, async (parsed): Promise<Article[]> =>
          client.rotoballerArticlesByDate(parsed.date, { format: parsed.format })
        ),
    },
    {
      name: "rotoballer_articles_by_player",
      description:
        "Fetch the RotoBaller NFL articles about one player from GET /{format}/RotoBallerArticlesByPlayerID/{playerid}.",
      method: "GET",
      path: "/{format}/RotoBallerArticlesByPlayerID/{playerid}",
      operationId: "RotoballerArticlesByPlayer",
      inputSchema: articlesByPlayerSchema,
      handler: (input) =>
        run(articlesByPlayerSchema, input, async (parsed): Promise<Article[]> =>
          client.rotoballerArticlesByPlayer(parsed.playerid, { format: parsed.format })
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
