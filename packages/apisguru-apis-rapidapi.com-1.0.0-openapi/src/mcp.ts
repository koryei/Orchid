import { z } from "zod";
import {
  ApiError,
  MoonApiClient,
  type AdvancedMoonPhase,
  type BasicMoonPhase,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Moon API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rapidapi.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

const filtersField = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9_.]+(?:,[A-Za-z0-9_.]+)*$/, "filters must be a comma-separated list of dot paths")
  .describe("Comma-separated field paths, e.g. moon.phase_name,moon.stage,moon_phases.full_moon.next");

const filterSchema = z.object({ filters: filtersField.optional() }).strict();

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
export function createMcpTools(client: MoonApiClient): readonly McpTool[] {
  return [
    {
      name: "get_advanced_moon_phase_data",
      description:
        "Get detailed moon phase data (moon, sun, next/current phase timestamps) from GET /advanced, optionally narrowed with a filters list.",
      method: "GET",
      path: "/advanced",
      operationId: "getAdvancedMoonPhaseData",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed): Promise<AdvancedMoonPhase> =>
          client.getAdvancedMoonPhaseData({ filters: parsed.filters })
        ),
    },
    {
      name: "get_basic_moon_phase_data",
      description:
        "Get the compact moon phase summary (phase name, stage, days until next full/new moon) from GET /basic.",
      method: "GET",
      path: "/basic",
      operationId: "getBasicMoonPhaseData",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<BasicMoonPhase> => client.getBasicMoonPhaseData()),
    },
    {
      name: "get_lunar_calendar",
      description:
        "Get the current year's moon phases as a markdown calendar table from GET /calendar, optionally narrowed with a filters list.",
      method: "GET",
      path: "/calendar",
      operationId: "getLunarCalendar",
      inputSchema: filterSchema,
      handler: (input) =>
        run(filterSchema, input, async (parsed) =>
          client.getLunarCalendar({ filters: parsed.filters })
        ),
    },
    {
      name: "get_emoji_of_moon_phase",
      description: "Get the emoji representing the current moon phase from GET /emoji.",
      method: "GET",
      path: "/emoji",
      operationId: "getEmojiOfMoonPhase",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getEmojiOfMoonPhase()),
    },
    {
      name: "get_plain_text_moon_phase_data",
      description: "Get the plain text name of the current moon phase from GET /plain-text.",
      method: "GET",
      path: "/plain-text",
      operationId: "getPlainTextMoonPhaseData",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getPlainTextMoonPhaseData()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MoonApiClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MoonApiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MoonApiClient());

export type { ClientOptions, JsonObject };
