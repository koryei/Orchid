import { z } from "zod";
import {
  ApiError,
  SpinbotClient,
  type AccountInfo,
  type ArticleResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Spinbot API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-spinbot.net-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const apiKeyField = z
  .string()
  .min(1)
  .optional()
  .describe("Per-call Spinbot API key overriding the client key");

const accountInfoSchema = z
  .object({
    key: apiKeyField,
  })
  .strict();

const articleSchema = z
  .object({
    key: apiKeyField,
    url: z.string().min(1).describe("The url of target article"),
    faster_mode: z
      .string()
      .min(1)
      .optional()
      .describe("Set to 1 to skip detecting image dimensions and shorten response time"),
  })
  .strict();

const spinnerSchema = z
  .object({
    key: apiKeyField,
    text: z.string().min(1).describe("Input article that needs to be rewritten"),
  })
  .strict();

const spintaxSchema = z
  .object({
    key: apiKeyField,
    text: z.string().min(1).describe("Input article that needs to be rewritten"),
    full_mode: z.string().min(1).optional().describe("Full mode option"),
  })
  .strict();

const prettySpinnerSchema = z
  .object({
    key: apiKeyField,
    text: z.string().min(1).describe("Input article that needs to be rewritten"),
    keep: z
      .string()
      .describe("Words/phrases, separated by newline, that remain unchanged during the rewrite"),
    accuracy: z
      .enum(["very-low", "low", "medium", "high", "very-high"])
      .describe("Rewrite accuracy profile"),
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
export function createMcpTools(client: SpinbotClient): readonly McpTool[] {
  return [
    {
      name: "get_account_info",
      description:
        "Return the user credit information of the Spinbot account from GET /api/acc.",
      method: "GET",
      path: "/api/acc",
      operationId: "getInfo",
      inputSchema: accountInfoSchema,
      handler: (input) =>
        run(accountInfoSchema, input, async (parsed): Promise<AccountInfo> =>
          client.getInfo({ key: parsed.key })
        ),
    },
    {
      name: "post_article",
      description:
        "Extract the main article of the given URL and return it as JSON from POST /api/article.",
      method: "POST",
      path: "/api/article",
      operationId: "postArticle",
      inputSchema: articleSchema,
      handler: (input) =>
        run(articleSchema, input, async (parsed): Promise<ArticleResult> =>
          client.postArticle({
            key: parsed.key,
            url: parsed.url,
            fasterMode: parsed.faster_mode,
          })
        ),
    },
    {
      name: "post_pretty_spinner",
      description:
        "Human readable auto rewrite of an article with a keep-list and accuracy profile from POST /api/pretty-spinner.",
      method: "POST",
      path: "/api/pretty-spinner",
      operationId: "postPrettySpinner",
      inputSchema: prettySpinnerSchema,
      handler: (input) =>
        run(prettySpinnerSchema, input, async (parsed): Promise<ArticleResult> =>
          client.postPrettySpinner({
            key: parsed.key,
            text: parsed.text,
            keep: parsed.keep,
            accuracy: parsed.accuracy,
          })
        ),
    },
    {
      name: "post_spinner",
      description: "Rewrite (spin) the input article replacing words with synonyms from POST /api/spinner.",
      method: "POST",
      path: "/api/spinner",
      operationId: "postSpinner",
      inputSchema: spinnerSchema,
      handler: (input) =>
        run(spinnerSchema, input, async (parsed): Promise<ArticleResult> =>
          client.postSpinner({ key: parsed.key, text: parsed.text })
        ),
    },
    {
      name: "post_spintax",
      description: "Generate the Spintax format of the input article from POST /api/spintax.",
      method: "POST",
      path: "/api/spintax",
      operationId: "postSpintax",
      inputSchema: spintaxSchema,
      handler: (input) =>
        run(spintaxSchema, input, async (parsed): Promise<ArticleResult> =>
          client.postSpintax({
            key: parsed.key,
            text: parsed.text,
            fullMode: parsed.full_mode,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SpinbotClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SpinbotClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SpinbotClient());

export type { ClientOptions };
