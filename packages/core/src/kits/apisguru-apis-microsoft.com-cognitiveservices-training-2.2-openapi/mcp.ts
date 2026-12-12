/**
 * Generic MCP tool factory: one tool per endpoint row, with a Zod schema built
 * from the row's path parameters plus the extra inputs of the tool spec.
 */
import { z } from "zod";
import { humanize, pathNames, toolName, type Row } from "./endpoints";
import { TOOL_SPECS, identifier } from "./schemas";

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

/** Executes one validated operation of the SDK. */
export type ToolExecutor = (
  operationId: string,
  input: Record<string, unknown>
) => Promise<unknown>;

/** Status of an error, when the error carries one. */
interface StatusError extends Error {
  readonly status?: number;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function statusOf(error: unknown): number {
  if (error instanceof Error) {
    const status = (error as StatusError).status;
    if (typeof status === "number") {
      return status;
    }
  }
  return 0;
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = statusOf(error);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Builds the strict input schema of one row. */
export function buildSchema(row: Row): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(row.p)) {
    shape[name] = identifier(name);
  }
  const spec = TOOL_SPECS[row.n];
  for (const [key, schema] of Object.entries(spec?.fields ?? {})) {
    shape[key] = schema;
  }
  if (spec?.body !== undefined) {
    const [key, schema] = spec.body;
    shape[key] = schema;
  }
  if (spec?.form !== undefined) {
    shape[spec.form] = z.string().min(1).describe("Base64-encoded image bytes.");
  }
  return z.object(shape).strict();
}

/** Short human description of one row. */
export function describeRow(row: Row): string {
  const summary = humanize(row.n);
  if (TOOL_SPECS[row.n]?.form !== undefined) {
    return `${summary} (multipart upload).`;
  }
  return `${summary}.`;
}

/** Builds one MCP tool for a row. */
export function makeTool(row: Row, execute: ToolExecutor): McpTool {
  const schema = buildSchema(row);
  return {
    name: toolName(row.n),
    description: describeRow(row),
    method: row.m,
    path: row.p,
    operationId: row.n,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await execute(row.n, parsed.data as Record<string, unknown>));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds the whole tool catalogue of a row table. */
export function buildTools(rows: readonly Row[], execute: ToolExecutor): readonly McpTool[] {
  return rows.map((row) => makeTool(row, execute));
}

/** Semantic MCP server over a tool catalogue. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Builds a semantic MCP server over a tool catalogue. */
export function buildServer(
  serverName: string,
  version: string,
  tools: readonly McpTool[]
): McpServer {
  return {
    name: serverName,
    version,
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
