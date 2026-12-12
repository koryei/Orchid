/**
 * MCP plumbing of the Azure CDN server: tool definition, bounded input
 * validation, structured error results and the server envelope.
 */
import { z } from "zod";
import { ApiError } from "./api-params";
import { redactSecrets } from "./guards";
import { assertBounded, serializedSize, MAX_INPUT_BYTES } from "./mcp-schemas";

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
export interface McpTool<Schema extends z.ZodType = z.ZodType> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure CDN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

/** Map a Zod, HTTP or transport failure to a redacted error result. */
export function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ToolDefinition<Schema extends z.ZodType> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

/**
 * Build one MCP tool: size and shape checks run first, then the strict Zod
 * schema, then the bound SDK call, and every failure becomes a structured
 * error result instead of a thrown exception.
 */
export function defineTool<Schema extends z.ZodType>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let size: number;
      try {
        size = serializedSize(input);
      } catch (error) {
        return errorResult(error);
      }
      if (size > MAX_INPUT_BYTES) {
        return {
          content: [{ type: "text", text: "Invalid input: payload too large" }],
          isError: true,
        };
      }
      try {
        assertBounded(input);
      } catch (error) {
        return errorResult(error);
      }
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await def.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Wrap a tool catalogue in a named MCP server with dispatch by tool name. */
export function createServer(
  name: string,
  version: string,
  tools: readonly McpTool[]
): McpServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Normalise a validated body to a plain JSON object before it is serialised. */
export function jsonBody(value: unknown): Record<string, unknown> {
  assertBounded(value);
  let json: unknown;
  try {
    json = JSON.parse(JSON.stringify(value));
  } catch {
    throw new Error("Request body must be JSON serializable");
  }
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    throw new Error("Request body must be a JSON object");
  }
  return json as Record<string, unknown>;
}
