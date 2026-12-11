/**
 * Wrap a Zod tool schema with an input preflight that rejects prototype
 * pollution keys, excessive nesting and oversized payloads as a normal
 * validation failure (never a thrown exception).
 */
export function hardenSchema<Schema extends z.ZodTypeAny>(
  schema: Schema
): z.ZodType<z.output<Schema>, z.ZodTypeDef, unknown> {
  const guard = z.unknown().superRefine((value: unknown, ctx: z.RefinementCtx): void => {
    try {
      assertSafeInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe tool input",
      });
    }
  });
  return guard.pipe(schema);
}

/**
 * Hardened entry point: the SDK client and MCP server with every hostile
 * input class neutralised before a request leaves the process.
 */
import { z } from "zod";
import { OrchidClient, type ClientOptions, type QueryValue } from "./client";
import {
  MCP_TOOLS,
  createMcpTools,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "./mcp";
import {
  MAX_PARAM_COUNT,
  assertSameOrigin,
  assertSafeBaseUrl,
  assertSafeInput,
  assertSafeParam,
  assertSafePathValue,
  keepsPathPrefix,
  redactSecrets,
} from "./security";

/**
 * `OrchidClient` that refuses origin overrides, path traversal, oversized
 * parameters and parameter flooding before building a URL.
 */
export class SecureClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    super(options);
    assertSafeBaseUrl(this.baseUrl);
  }

  override buildUrl(
    pathTemplate: string,
    params: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = assertSafeBaseUrl(this.baseUrl);
    const names = Object.keys(params);
    if (names.length > MAX_PARAM_COUNT) {
      throw new Error(`Too many path parameters (${names.length})`);
    }
    for (const name of names) {
      const value = params[name];
      if (value === undefined) {
        continue;
      }
      assertSafePathValue(name, value);
    }
    for (const [name, value] of Object.entries(query)) {
      if (typeof value === "string") {
        assertSafeParam(name, value);
      }
    }
    const url = super.buildUrl(pathTemplate, params, query);
    assertSameOrigin(url, base);
    const prefix = new URL(base).pathname.replace(/\/+$/, "");
    if (prefix.length > 0 && !keepsPathPrefix(url.pathname, prefix)) {
      throw new Error("Path traversal blocked");
    }
    return url;
  }
}

function safeErrorText(error: unknown): string {
  const message = error instanceof Error ? error.message : "Unsafe tool input";
  return redactSecrets(message);
}

function redactResult(result: McpToolResult): McpToolResult {
  const content = result.content.map((block) => ({
    type: "text" as const,
    text: redactSecrets(block.text),
  }));
  return result.isError === true ? { content, isError: true } : { content };
}

/** Wrap every tool so hostile input is rejected and secrets never leak. */
export function hardenTools(tools: readonly McpTool[]): readonly McpTool[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: hardenSchema(tool.inputSchema),
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeInput(input);
      } catch (error) {
        return { content: [{ type: "text", text: safeErrorText(error) }], isError: true };
      }
      try {
        return redactResult(await tool.handler(input));
      } catch (error) {
        return { content: [{ type: "text", text: safeErrorText(error) }], isError: true };
      }
    },
  }));
}

/** Hardened MCP server over a hardened client. */
export function createSecureMcpServer(client: OrchidClient = new SecureClient()): McpServer {
  const tools = hardenTools(createMcpTools(client));
  return {
    name: "apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi-hardened",
    version: "1.0.0",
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

/** Hardened tool catalogue mirroring `MCP_TOOLS`. */
export const SECURE_MCP_TOOLS: readonly McpTool[] = hardenTools(MCP_TOOLS);
