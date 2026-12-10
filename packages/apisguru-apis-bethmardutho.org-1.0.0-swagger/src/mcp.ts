import { z } from "zod";
import { ApiError, SedraClient } from "./client";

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

/** Semantic MCP server exposing every operation of the SEDRA IV API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bethmardutho.org-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed.data as object)) {
      flat[key] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

const id = z
  .union([z.string().min(1), z.number().int()])
  .describe(
    "SEDRA id or Syriac text in unicode. Syriac text may be consonantal, partially vocalized or fully vocalized."
  );

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: SedraClient, p: Record<string, unknown>) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  {
    name: "get_lexeme",
    description:
      "Return linguistic information for a Syriac lexeme: category, glosses, etymologies, kaylo, root and related words.",
    method: "GET",
    path: "/lexeme/{id}",
    operationId: "getLexeme",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getLexeme({ id: idValue(p) }),
  },
  {
    name: "get_word",
    description:
      "Return every Syriac word matching a SEDRA word id or a Syriac word, with grammatical analysis and glosses.",
    method: "GET",
    path: "/word/{id}",
    operationId: "getWord",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getWord({ id: idValue(p) }),
  },
];

function idValue(p: Record<string, unknown>): string | number {
  const value = p.id;
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  throw new Error("Missing required parameter: id");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SedraClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (p) => def.exec(client, p)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SedraClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SedraClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SedraClient());
