import { z } from "zod";
import {
  ApiError,
  LanguageClient,
  type ClientOptions,
  type JsonObject,
  type OperationId,
  type PathValue,
  type QueryValue,
} from "./client";
import { SDK_ENDPOINTS } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Natural Language API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-language-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

/** Path parameter: a plain identifier, never a traversal or control sequence. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a plain identifier")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Input schema shared by every tool: path params, query params and JSON body. */
const toolInput = z
  .object({
    path: z.record(z.string(), pathParam).optional().describe("Path parameters by name"),
    query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

/** One-line semantic summary per operation, used as the tool description. */
const DESCRIPTIONS: Readonly<Record<string, string>> = {
  "language.documents.analyzeEntities":
    "Find named entities (proper names and common nouns) in text, with entity types, salience and mentions.",
  "language.documents.analyzeSentiment":
    "Analyze the sentiment of the provided text, returning document and per-sentence scores.",
  "language.documents.analyzeSyntax":
    "Analyze the syntax of text, returning sentence boundaries, tokens, part-of-speech tags and dependency trees.",
  "language.documents.annotateText":
    "Convenience call combining sentiment, entity and syntax analysis in a single request.",
};

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

/** Convert an operation id such as `language.documents.analyzeEntities` into `documents_analyze_entities`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "language" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LanguageClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const operationId = endpoint.operationId as OperationId;
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    return {
      name,
      description:
        DESCRIPTIONS[endpoint.operationId] ??
        `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: toolInput,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = toolInput.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.call<JsonObject>(operationId, {
            path: parsed.data.path as Record<string, PathValue> | undefined,
            query: parsed.data.query as Record<string, QueryValue> | undefined,
            body: parsed.data.body,
            signal: parsed.data.signal,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LanguageClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LanguageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LanguageClient());

export type { ClientOptions };
