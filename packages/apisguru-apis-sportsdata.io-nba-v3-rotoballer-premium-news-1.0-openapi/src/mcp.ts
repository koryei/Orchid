import { z } from "zod";
import { ApiError, OrchidClient, fillPath, type ClientOptions, type NewsPayload } from "./client";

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

/** Semantic MCP server exposing every operation of the premium news API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nba-v3-rotoballer-premium-news-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["json", "xml"])
  .default("json")
  .describe("Desired response format, XML or JSON. Defaults to json.");

const premiumNewsSchema = z
  .object({
    format: formatSchema.optional(),
  })
  .strict();

const premiumNewsByDateSchema = z
  .object({
    format: formatSchema.optional(),
    date: z
      .string()
      .min(1)
      .regex(/^[0-9A-Za-z-]+$/, "Date must look like 2017-JUL-31")
      .describe("The date of the news, e.g. 2017-JUL-31."),
  })
  .strict();

const premiumNewsByPlayerSchema = z
  .object({
    format: formatSchema.optional(),
    playerid: z
      .string()
      .min(1)
      .regex(/^[0-9A-Za-z-]+$/, "Player id must be numeric, e.g. 10000507")
      .describe("Unique FantasyData Player ID, e.g. 10000507."),
  })
  .strict();

function textResult(data: NewsPayload): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<NewsPayload>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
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
        "Fetch every RotoBaller premium NBA news item via GET /{format}/RotoBallerPremiumNews in JSON or XML.",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNews",
      operationId: "PremiumNews",
      inputSchema: premiumNewsSchema,
      handler: (input) => run(premiumNewsSchema, input, async (parsed) => client.premiumNews({ format: parsed.format })),
    },
    {
      name: "premium_news_by_date",
      description:
        "Fetch RotoBaller premium NBA news for a single date via GET /{format}/RotoBallerPremiumNewsByDate/{date}.",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByDate/{date}",
      operationId: "PremiumNewsByDate",
      inputSchema: premiumNewsByDateSchema,
      handler: (input) =>
        run(premiumNewsByDateSchema, input, async (parsed) =>
          client.premiumNewsByDate({ date: parsed.date, format: parsed.format })
        ),
    },
    {
      name: "premium_news_by_player",
      description:
        "Fetch RotoBaller premium NBA news for one player via GET /{format}/RotoBallerPremiumNewsByPlayerID/{playerid}.",
      method: "GET",
      path: "/{format}/RotoBallerPremiumNewsByPlayerID/{playerid}",
      operationId: "PremiumNewsByPlayer",
      inputSchema: premiumNewsByPlayerSchema,
      handler: (input) =>
        run(premiumNewsByPlayerSchema, input, async (parsed) =>
          client.premiumNewsByPlayer({ playerid: parsed.playerid, format: parsed.format })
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

/** Re-exported helper so MCP consumers can render OpenAPI path templates. */
export { fillPath };

export type { ClientOptions };
