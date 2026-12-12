/**
 * Hostile-input hardening layer over the generated SDK client and MCP tools.
 *
 * Every guard here is fail-closed: a request that carries a traversal
 * segment, an origin override, a CRLF, a prototype-polluting key, an
 * oversized payload or a credential in its error text is refused before it
 * reaches the network.
 */
import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type QueryParams,
  type RequestOptions,
} from "./client";
import { MCP_SERVER, createMcpTools, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import {
  MAX_INPUT_DEPTH,
  MAX_INPUT_KEYS,
  MAX_PARAM_LENGTH,
  assertHeaderSafe,
  assertPlainKey,
  isSafeBaseUrl,
  isSafePath,
  measureInput,
  redactText,
  safeErrorMessage,
} from "./sanitize";

/** Maximum number of characters accepted for a query key. */
export const MAX_QUERY_KEY_LENGTH = 128;

/** Reject traversal, CRLF and oversized values, and polluting keys. */
export function sanitizeQuery(query: QueryParams = {}): QueryParams {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    assertPlainKey(key);
    if (key.length > MAX_QUERY_KEY_LENGTH) {
      throw new Error(`Query key exceeds ${MAX_QUERY_KEY_LENGTH} characters`);
    }
    assertHeaderSafe(key, "query key");
    if (value === undefined || value === null) {
      continue;
    }
    const text = String(value);
    assertHeaderSafe(text, "query value");
    if (text.length > MAX_PARAM_LENGTH) {
      throw new Error(`Query value exceeds ${MAX_PARAM_LENGTH} characters`);
    }
    Object.defineProperty(clean, key, { value: text, enumerable: true, writable: true, configurable: true });
  }
  return clean;
}

/** Rebuild an error so no credential survives into a message or a body. */
export function redactError(error: unknown): Error {
  const message = safeErrorMessage(error);
  if (error instanceof ApiError) {
    const body = typeof error.body === "string" ? redactText(error.body) : error.body;
    return new ApiError(message, error.status, body);
  }
  return new Error(message);
}

/**
 * SDK client that refuses hostile paths, queries and origins and redacts
 * credentials from every surfaced error.
 */
export class HardenedClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    if (options.baseUrl !== undefined && !isSafeBaseUrl(options.baseUrl)) {
      throw new Error("Unsafe baseUrl rejected: origin override");
    }
    super(options);
  }

  override buildUrl(path: string, query?: QueryParams): URL {
    if (!isSafePath(path)) {
      throw new Error(`Unsafe request path rejected: ${redactText(path)}`);
    }
    return super.buildUrl(path, sanitizeQuery(query));
  }

  override async call<T>(
    method: string,
    path: string,
    query?: QueryParams,
    options: RequestOptions = {}
  ): Promise<T> {
    try {
      return await super.call<T>(method, path, query, options);
    } catch (error) {
      throw redactError(error);
    }
  }
}

/** Convenience factory mirroring `new HardenedClient(options)`. */
export function createHardenedClient(options: ClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}

/** Reject oversized, over-nested and prototype-polluting input trees. */
export function guardInput(value: unknown): void {
  measureInput(value);
  const walk = (node: unknown, level: number): void => {
    if (level > MAX_INPUT_DEPTH) {
      throw new Error(`Input exceeds maximum nesting depth of ${MAX_INPUT_DEPTH}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_PARAM_LENGTH) {
        throw new Error(`Input string exceeds ${MAX_PARAM_LENGTH} characters`);
      }
      return;
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_INPUT_KEYS) {
        throw new Error(`Input array exceeds ${MAX_INPUT_KEYS} items`);
      }
      for (const item of node) {
        walk(item, level + 1);
      }
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        assertPlainKey(key);
        walk(child, level + 1);
      }
    }
  };
  walk(value, 1);
}

/** Wrap a Zod schema with bounded-depth, bounded-size, pollution-free parsing. */
export function hardenSchema<Schema extends z.ZodTypeAny>(schema: Schema): z.ZodType<z.infer<Schema>> {
  return z.unknown().superRefine((value, ctx) => {
    try {
      guardInput(value);
    } catch (error) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: safeErrorMessage(error) });
      return;
    }
    const parsed = schema.safeParse(value);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue.message });
      }
    }
  }) as unknown as z.ZodType<z.infer<Schema>>;
}

function guardResult(error: unknown): McpToolResult {
  return { content: [{ type: "text", text: safeErrorMessage(error) }], isError: true };
}

/** Wrap one MCP tool with the input guards and a redacting handler. */
export function hardenTool(tool: McpTool): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: hardenSchema(tool.inputSchema),
    handler: async (input) => {
      try {
        guardInput(input);
      } catch (error) {
        return guardResult(error);
      }
      try {
        return await tool.handler(input);
      } catch (error) {
        return guardResult(error);
      }
    },
  };
}

/** Hardened MCP tool catalogue (same operations, guarded inputs). */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient()).map(hardenTool);

/** Build a hardened semantic MCP server over an SDK client. */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client).map(hardenTool);
  return {
    name: MCP_SERVER.name,
    version: MCP_SERVER.version,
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
