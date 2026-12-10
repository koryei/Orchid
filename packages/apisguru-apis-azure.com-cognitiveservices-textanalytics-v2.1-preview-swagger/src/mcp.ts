import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntitiesBatchResultV2dot1,
  type KeyPhraseBatchResult,
  type LanguageBatchResult,
  type SentimentBatchResult,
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

/** Semantic MCP server exposing every operation of the Text Analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-preview-swagger";
const SERVER_VERSION = "0.0.1";

const plainDocument = z
  .object({
    id: z.string().min(1).optional().describe("Unique, non-empty document identifier"),
    text: z.string().optional().describe("Document text to analyze"),
  })
  .strict();

const languageDocument = z
  .object({
    id: z.string().min(1).optional().describe("Unique, non-empty document identifier"),
    language: z
      .string()
      .min(1)
      .optional()
      .describe("Two letter ISO 639-1 language code, e.g. en, es or fr"),
    text: z.string().optional().describe("Document text to analyze"),
  })
  .strict();

const batchInputSchema = z
  .object({
    documents: z.array(plainDocument).min(1).describe("Collection of documents to analyze"),
  })
  .strict();

const multiLanguageBatchInputSchema = z
  .object({
    documents: z.array(languageDocument).min(1).describe("Collection of documents to analyze"),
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
      name: "entities",
      description:
        "Return the list of recognized entities (with matches, types and Wikipedia/Bing ids) for each document via POST /entities.",
      method: "POST",
      path: "/entities",
      operationId: "Entities",
      inputSchema: multiLanguageBatchInputSchema,
      handler: (input) =>
        run(
          multiLanguageBatchInputSchema,
          input,
          async (parsed): Promise<EntitiesBatchResultV2dot1> => client.entities(parsed)
        ),
    },
    {
      name: "key_phrases",
      description:
        "Return the key talking points as a list of strings for each document via POST /keyPhrases.",
      method: "POST",
      path: "/keyPhrases",
      operationId: "Key Phrases",
      inputSchema: multiLanguageBatchInputSchema,
      handler: (input) =>
        run(
          multiLanguageBatchInputSchema,
          input,
          async (parsed): Promise<KeyPhraseBatchResult> => client.keyPhrases(parsed)
        ),
    },
    {
      name: "detect_language",
      description:
        "Detect the language of each document and return the highest probability language with a score between 0 and 1 via POST /languages.",
      method: "POST",
      path: "/languages",
      operationId: "Detect Language",
      inputSchema: batchInputSchema,
      handler: (input) =>
        run(
          batchInputSchema,
          input,
          async (parsed): Promise<LanguageBatchResult> => client.detectLanguage(parsed)
        ),
    },
    {
      name: "sentiment",
      description:
        "Score the sentiment of each document between 0 (negative) and 1 (positive) via POST /sentiment.",
      method: "POST",
      path: "/sentiment",
      operationId: "Sentiment",
      inputSchema: multiLanguageBatchInputSchema,
      handler: (input) =>
        run(
          multiLanguageBatchInputSchema,
          input,
          async (parsed): Promise<SentimentBatchResult> => client.sentiment(parsed)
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
