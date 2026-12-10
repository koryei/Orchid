import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AssociationBody,
  type ClientOptions,
  type SearchParams,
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

/** Semantic MCP server exposing every operation of the Word Associations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-wordassociations.net-1.0-swagger";
const SERVER_VERSION = "1.0";

const languageSchema = z.enum(["de", "en", "es", "fr", "it", "pt", "ru"]);
const searchTypeSchema = z.enum(["stimulus", "response"]);
const partOfSpeechSchema = z.enum(["noun", "adjective", "verb", "adverb"]);
const indentSchema = z.enum(["yes", "no"]);

const searchSchema = z
  .object({
    text: z
      .union([z.string().min(1), z.array(z.string().min(1)).min(1).max(10)])
      .describe("Word or phrase to find associations with (1 to 10 values, only the first 10 words are used)"),
    lang: languageSchema.describe("Query language code"),
    type: searchTypeSchema
      .optional()
      .describe("stimulus treats text as a response word, response treats text as a stimulus word"),
    limit: z.number().int().min(1).max(300).optional().describe("Maximum number of results (1-300, default 50)"),
    pos: z
      .array(partOfSpeechSchema)
      .min(1)
      .optional()
      .describe("Parts of speech to return (default noun, adjective, verb, adverb)"),
    indent: indentSchema.optional().describe("Toggle space indentation of the JSON response"),
    apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
  })
  .strict();

const searchFormSchema = searchSchema;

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

function toSearchParams(parsed: z.infer<typeof searchSchema>): SearchParams {
  const params: SearchParams = { text: parsed.text, lang: parsed.lang };
  if (parsed.type !== undefined) {
    params.type = parsed.type;
  }
  if (parsed.limit !== undefined) {
    params.limit = parsed.limit;
  }
  if (parsed.pos !== undefined) {
    params.pos = parsed.pos;
  }
  if (parsed.indent !== undefined) {
    params.indent = parsed.indent;
  }
  if (parsed.apiKey !== undefined) {
    params.apiKey = parsed.apiKey;
  }
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "search_associations",
      description:
        "Find word associations for a word or phrase via GET /json/search, grouped by semantics and part of speech.",
      method: "GET",
      path: "/json/search",
      operationId: "get_json_search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, async (parsed): Promise<AssociationBody> => client.search(toSearchParams(parsed))),
    },
    {
      name: "search_associations_form",
      description:
        "Find word associations for a word or phrase via POST /json/search using a form-urlencoded body.",
      method: "POST",
      path: "/json/search",
      operationId: "post_json_search",
      inputSchema: searchFormSchema,
      handler: (input) =>
        run(searchFormSchema, input, async (parsed): Promise<AssociationBody> =>
          client.searchForm(toSearchParams(parsed))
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
