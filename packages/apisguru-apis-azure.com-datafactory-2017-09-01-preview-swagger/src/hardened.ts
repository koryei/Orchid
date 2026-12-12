/**
 * Defense-in-depth wrappers around the generated client and MCP server.
 *
 * The base client already pins every request to the origin of its base URL,
 * rejects traversal in path and query values and refuses CRLF in header values.
 * These wrappers add base-URL validation, JSON pollution checks, credential
 * redaction of error output and a single-flight OAuth token refresh.
 */
import { OrchidClient } from "./client";
import { createMcpServer, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import {
  TokenMutex,
  assertSafeJson,
  assertSafeQueryEntry,
  assertSafeRelativePath,
  findUnsafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type AccessTokenProvider,
} from "./security";
import type { ClientOptions, FetchLike, QueryValue } from "@factory/core/kits/apisguru-apis-azure.com-datafactory-2017-09-01-preview-swagger/types";

const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(["https:", "http:"]);

/** Reject base URLs that could redirect traffic to an attacker-controlled host. */
export function assertSafeBaseUrl(baseUrl: string): void {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hostname === "") {
    throw new Error("Base URL must include a host");
  }
}

/** Client options plus an optional OAuth token source. */
export interface HardenedClientOptions extends ClientOptions {
  /** Returns (and possibly refreshes) the bearer token, at most once concurrently. */
  tokenProvider?: AccessTokenProvider;
}

/** `OrchidClient` with SSRF, pollution, header-injection and refresh-race defenses. */
export class HardenedOrchidClient extends OrchidClient {
  private readonly tokens: TokenMutex | undefined;

  constructor(options: HardenedClientOptions = {}) {
    const { tokenProvider, headers, ...rest } = options;
    for (const [name, value] of Object.entries(headers ?? {})) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    const baseFetch: FetchLike = rest.fetch ?? globalThis.fetch;
    const mutex: TokenMutex | undefined = tokenProvider === undefined ? undefined : new TokenMutex(tokenProvider);
    const fetchImpl: FetchLike = async (input, init) => {
      if (typeof init?.body === "string") {
        let parsed: unknown;
        try {
          parsed = JSON.parse(init.body);
        } catch {
          parsed = undefined;
        }
        if (parsed !== undefined) {
          assertSafeJson(parsed, "request body");
        }
      }
      if (mutex === undefined) {
        return baseFetch(input, init);
      }
      const token = await mutex.get();
      const requestHeaders = new Headers(init?.headers);
      if (!requestHeaders.has("Authorization")) {
        requestHeaders.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
      }
      return baseFetch(input, { ...init, headers: requestHeaders });
    };
    super({ ...rest, headers, fetch: fetchImpl });
    assertSafeBaseUrl(this.baseUrl);
    this.tokens = mutex;
  }

  /** Number of token refreshes performed so far (0 without a token provider). */
  get tokenRefreshes(): number {
    return this.tokens?.refreshCount ?? 0;
  }

  /** Build a URL after rejecting traversal, protocol-relative and polluted input. */
  override buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafeRelativePath(path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      assertSafeQueryEntry(key, String(value));
    }
    const url = super.buildUrl(path, query);
    const base = new URL(this.baseUrl);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }
}

function redactErrorResult(result: McpToolResult): McpToolResult {
  if (result.isError !== true) {
    return result;
  }
  return {
    content: result.content.map((block) => ({ type: "text" as const, text: redactSecrets(block.text) })),
    isError: true,
  };
}

/**
 * Wrap an MCP tool so hostile inputs are rejected before Zod sees them and
 * credential-shaped text never reaches logs through error output.
 */
export function hardenTool(tool: McpTool): McpTool {
  return {
    ...tool,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const problem = findUnsafeJson(input);
      if (problem !== null) {
        return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
      }
      return redactErrorResult(await tool.handler(input));
    },
  };
}

/** Semantic MCP server with every tool hardened. */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const base = createMcpServer(client);
  const tools = base.tools.map(hardenTool);
  return {
    name: base.name,
    version: base.version,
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
