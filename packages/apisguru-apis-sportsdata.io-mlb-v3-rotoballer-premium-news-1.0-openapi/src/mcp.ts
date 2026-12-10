import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type News } from "./client";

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

/** Semantic MCP server exposing every operation of the MLB RotoBaller Premium News API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-mlb-v3-rotoballer-premium-news-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["xml", "json"])
  .default("json")
  .describe("Desired response format. Valid entries are XML or JSON.");

const apiKeySchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription key sent as the Ocp-Apim-Subscription-Key header and key query parameter");

const newsSchema = z
  .object({
    format: formatSchema.optional(),
    apiKey: apiKeySchema,
  })
  .strict();

const newsByDateSchema = z
  .object({
    format: formatSchema.optional(),
    date: z.string().min(1).describe("The date of the news, e.g. 2017-JUL-31 or 2017-SEP-01"),
    apiKey: apiKeySchema,
  })
  .strict();

const newsByPlayerSchema = z
  .object({
    format: formatSchema.optional(),
    playerid: z
      .union([z.string().min(1), z.number().int()])
      .describe("Unique FantasyData Player ID, e.g. 10000507"),
    apiKey: apiKeySchema,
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
      name: "premium_news",
      description:
        "Fetch the latest RotoBaller premium MLB news items from GET /{format}/RotoBallerPremiumNews.",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNews",
      operationId: "PremiumNews",
      inputSchema: newsSchema,
      handler: (input) =>
        run(newsSchema, input, async (parsed): Promise<News[]> =>
          client.premiumNews({ format: parsed.format, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "premium_news_by_date",
      description:
        "Fetch RotoBaller premium MLB news for a specific date from GET /{format}/RotoBallerPremiumNewsByDate/{date}.",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByDate/{date}",
      operationId: "PremiumNewsByDate",
      inputSchema: newsByDateSchema,
      handler: (input) =>
        run(newsByDateSchema, input, async (parsed): Promise<News[]> =>
          client.premiumNewsByDate(parsed.date, { format: parsed.format, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "premium_news_by_player",
      description:
        "Fetch RotoBaller premium MLB news for one player from GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}.",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
      operationId: "PremiumNewsByPlayer",
      inputSchema: newsByPlayerSchema,
      handler: (input) =>
        run(newsByPlayerSchema, input, async (parsed): Promise<News[]> =>
          client.premiumNewsByPlayer(parsed.playerid, { format: parsed.format, apiKey: parsed.apiKey })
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
