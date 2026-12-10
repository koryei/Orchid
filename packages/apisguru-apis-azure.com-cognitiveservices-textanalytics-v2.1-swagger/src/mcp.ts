import { z } from "zod";
import {
  ApiError,
  TextAnalyticsClient,
  type ClientOptions,
  type LanguageBatchInput,
  type MultiLanguageBatchInput,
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

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-textanalytics-v2.1-swagger";
const SERVER_VERSION = "v2.1";

/** Unique, non-empty document identifier. */
const documentId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "id must be a plain identifier")
  .describe("Unique, non-empty document identifier");

/** Two letter ISO 639-1 language code such as `en` or `es`. */
const languageCode = z
  .string()
  .min(2)
  .max(10)
  .regex(/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, "language must be an ISO 639-1 code")
  .describe("Two letter ISO 639-1 representation of a language, e.g. en or es");

const multiLanguageDocument = z
  .object({
    id: documentId,
    text: z.string().min(1).max(5120).describe("Document text to analyze"),
    language: languageCode.optional(),
  })
  .strict();

const languageDocument = z
  .object({
    id: documentId,
    text: z.string().min(1).max(5120).describe("Document text to analyze"),
    countryHint: z
      .string()
      .min(2)
      .max(10)
      .regex(/^[A-Za-z]{2}$/, "countryHint must be a two letter country code")
      .describe("Country hint such as US or FR")
      .optional(),
  })
  .strict();

const showStats = z
  .boolean()
  .describe("If true, the response contains input and document level statistics")
  .optional();

const multiLanguageSchema = z
  .object({
    documents: z.array(multiLanguageDocument).min(1).max(1000).describe("Collection of documents"),
    showStats,
  })
  .strict();

const languageSchema = z
  .object({
    documents: z.array(languageDocument).min(1).max(1000).describe("Collection of documents"),
    showStats,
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

function toMultiLanguageBatch(parsed: z.infer<typeof multiLanguageSchema>): MultiLanguageBatchInput {
  return { documents: parsed.documents };
}

function toLanguageBatch(parsed: z.infer<typeof languageSchema>): LanguageBatchInput {
  return { documents: parsed.documents };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TextAnalyticsClient): readonly McpTool[] {
  return [
    {
      name: "entities",
      description:
        "Recognize named entities (people, places, organizations) in each document via POST /entities.",
      method: "POST",
      path: "/entities",
      operationId: "Entities",
      inputSchema: multiLanguageSchema,
      handler: (input) =>
        run(multiLanguageSchema, input, async (parsed) =>
          client.entities(toMultiLanguageBatch(parsed), { showStats: parsed.showStats })
        ),
    },
    {
      name: "key_phrases",
      description:
        "Extract the main talking points from each document via POST /keyPhrases.",
      method: "POST",
      path: "/keyPhrases",
      operationId: "Key Phrases",
      inputSchema: multiLanguageSchema,
      handler: (input) =>
        run(multiLanguageSchema, input, async (parsed) =>
          client.keyPhrases(toMultiLanguageBatch(parsed), { showStats: parsed.showStats })
        ),
    },
    {
      name: "detect_language",
      description:
        "Detect the language of each document with a confidence score via POST /languages.",
      method: "POST",
      path: "/languages",
      operationId: "Detect Language",
      inputSchema: languageSchema,
      handler: (input) =>
        run(languageSchema, input, async (parsed) =>
          client.detectLanguage(toLanguageBatch(parsed), { showStats: parsed.showStats })
        ),
    },
    {
      name: "sentiment",
      description:
        "Score document sentiment between 0 (negative) and 1 (positive) via POST /sentiment.",
      method: "POST",
      path: "/sentiment",
      operationId: "Sentiment",
      inputSchema: multiLanguageSchema,
      handler: (input) =>
        run(multiLanguageSchema, input, async (parsed) =>
          client.sentiment(toMultiLanguageBatch(parsed), { showStats: parsed.showStats })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TextAnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TextAnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TextAnalyticsClient());

export type { ClientOptions };
