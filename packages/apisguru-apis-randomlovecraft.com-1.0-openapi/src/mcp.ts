import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Book,
  type BooksResponse,
  type Sentence,
  type SentenceResponse,
  type SentencesResponse,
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

/** Semantic MCP server exposing every operation of the Random Lovecraft API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-randomlovecraft.com-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of sentences to return (1-100, default 1)");

const idSchema = z.string().min(1).max(64).describe("Resource identifier");

const booksInputSchema = z.object({}).strict();

const bookSentencesInputSchema = z
  .object({
    id: idSchema.describe("Book ID, e.g. afd6"),
    limit: limitSchema,
  })
  .strict();

const sentencesInputSchema = z.object({ limit: limitSchema }).strict();

const sentenceInputSchema = z
  .object({
    id: idSchema.describe("Sentence ID, e.g. d75b3350"),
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
      name: "list_books",
      description:
        "List every book in the Lovecraft corpus, each with its identifier, title and publication year (GET /books).",
      method: "GET",
      path: "/books",
      operationId: "get-books",
      inputSchema: booksInputSchema,
      handler: (input) =>
        run(booksInputSchema, input, async (): Promise<BooksResponse> => client.getBooks()),
    },
    {
      name: "sentences_from_book",
      description:
        "Return random sentences sampled from one specific book of the corpus, capped by an optional limit (GET /books/{id}/sentences).",
      method: "GET",
      path: "/books/{id}/sentences",
      operationId: "get-sentences-from-book",
      inputSchema: bookSentencesInputSchema,
      handler: (input) =>
        run(bookSentencesInputSchema, input, async (parsed): Promise<SentencesResponse> =>
          client.getSentencesFromBook({ id: parsed.id, limit: parsed.limit })
        ),
    },
    {
      name: "random_sentences",
      description:
        "Return random sentences drawn from the complete works of H.P. Lovecraft, capped by an optional limit (GET /sentences).",
      method: "GET",
      path: "/sentences",
      operationId: "get-sentences",
      inputSchema: sentencesInputSchema,
      handler: (input) =>
        run(sentencesInputSchema, input, async (parsed): Promise<SentencesResponse> =>
          client.getSentences({ limit: parsed.limit })
        ),
    },
    {
      name: "get_sentence",
      description:
        "Fetch one specific sentence by its identifier, including the book it came from (GET /sentences/{id}).",
      method: "GET",
      path: "/sentences/{id}",
      operationId: "get-specific-sentence",
      inputSchema: sentenceInputSchema,
      handler: (input) =>
        run(sentenceInputSchema, input, async (parsed): Promise<SentenceResponse> =>
          client.getSentence({ id: parsed.id })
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

export type { Book, Sentence };
