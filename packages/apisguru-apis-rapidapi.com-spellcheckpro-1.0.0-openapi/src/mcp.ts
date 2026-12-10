import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckSpellingResult,
  type LangCode,
  type SpellingSuggestion,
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

/** Semantic MCP server exposing every operation of the SpellCheckPro API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rapidapi.com-spellcheckpro-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const textSchema = z
  .string()
  .min(1)
  .max(10_000)
  .describe("Text to proofread, e.g. \u0414\u043e\u0431\u0440\u044b\u0439 \u0432\u0435\u0435!");

const langCodeSchema = z
  .string()
  .min(2)
  .max(8)
  .regex(/^[a-z]{2}(?:[-_][A-Za-z]{2,4})?$/, "Expected a language code such as ru or en-US")
  .optional()
  .describe("Language of the submitted text; the documented value is ru");

const rapidApiKeySchema = z
  .string()
  .min(1)
  .max(512)
  .optional()
  .describe("RapidAPI subscription key forwarded as the X-RapidAPI-Key header");

const checkSpellingInputSchema = z
  .object({
    text: textSchema,
    langCode: langCodeSchema,
    rapidApiKey: rapidApiKeySchema,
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
      name: "check_spelling_russian",
      description:
        "Proofread a piece of text and return ranked spelling corrections using the SpellCheckPro checking service (POST /check_spelling).",
      method: "POST",
      path: "/check_spelling",
      operationId: "checkSpellingRussian",
      inputSchema: checkSpellingInputSchema,
      handler: (input) =>
        run(checkSpellingInputSchema, input, async (parsed): Promise<CheckSpellingResult> =>
          client.checkSpellingRussian({
            text: parsed.text,
            langCode: parsed.langCode as LangCode | undefined,
            rapidApiKey: parsed.rapidApiKey,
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

export type { LangCode, SpellingSuggestion };
