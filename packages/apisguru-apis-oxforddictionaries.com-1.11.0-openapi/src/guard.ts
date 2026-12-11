/**
 * Hardened entry points: a client that refuses origin overrides, polluted query
 * keys and injected headers; an MCP server that bounds untrusted input and
 * redacts secrets from tool output; and a token provider that validates the
 * bearer token before it reaches an Authorization header.
 */
import {
  ApiError,
  OxfordDictionariesClient,
  type ClientOptions,
  type PathValue,
  type QueryValue,
} from "./client";
import { createMcpServer, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import {
  appendQuery,
  assertBoundedInput,
  assertSafeBaseUrl,
  assertSafeKey,
  sanitizeAccessToken,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  scrubMessage,
} from "./security";

/** Secrets that must never appear in an error message or a tool result. */
export type SecretList = readonly (string | undefined)[];

/** Render an error without leaking a token, key or credential. */
export function safeErrorMessage(error: unknown, secrets: SecretList = []): string {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const scrubbed = scrubMessage(message, secrets);
  return status > 0 ? `${status}: ${scrubbed}` : scrubbed;
}

/**
 * Client that validates its configuration up front and sanitises every query
 * parameter, path parameter and header name before a request is built.
 */
export class HardenedClient extends OxfordDictionariesClient {
  constructor(options: ClientOptions = {}) {
    if (options.baseUrl !== undefined) {
      assertSafeBaseUrl(new URL(options.baseUrl));
    }
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    if (options.appId !== undefined) {
      sanitizeHeaderValue(options.appId);
    }
    if (options.appKey !== undefined) {
      sanitizeHeaderValue(options.appKey);
    }
    super({ ...options, headers });
  }

  /** Build a URL, refusing unsafe path parameter names and hostile query values. */
  override buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    for (const key of Object.keys(pathParams)) {
      assertSafeKey(key);
    }
    const url = super.buildUrl(path, pathParams, {});
    appendQuery(url, query);
    return url;
  }
}

/** Wrap a bearer-token provider so a malformed token never reaches a header. */
export function safeTokenProvider(provider: () => Promise<string>): () => Promise<string> {
  return async () => sanitizeAccessToken(await provider());
}

/** Wrap one MCP tool handler with input bounds and output redaction. */
function hardenTool(tool: McpTool, secrets: SecretList): McpTool {
  return {
    ...tool,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertBoundedInput(input);
      } catch (error) {
        return { content: [{ type: "text", text: safeErrorMessage(error, secrets) }], isError: true };
      }
      const result = await tool.handler(input);
      if (result.isError === true) {
        return {
          content: result.content.map((block) => ({ type: "text" as const, text: scrubMessage(block.text, secrets) })),
          isError: true,
        };
      }
      return result;
    },
  };
}

/** MCP server whose tools bound input and redact secrets from their output. */
export function createHardenedMcpServer(client: OxfordDictionariesClient, secrets: SecretList = []): McpServer {
  const base = createMcpServer(client);
  const tools: readonly McpTool[] = base.tools.map((tool) => hardenTool(tool, secrets));
  return {
    name: base.name,
    version: base.version,
    tools,
    listTools: () => base.listTools(),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${scrubMessage(name, secrets)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Convenience factory for a hardened client. */
export function createHardenedClient(options: ClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}
