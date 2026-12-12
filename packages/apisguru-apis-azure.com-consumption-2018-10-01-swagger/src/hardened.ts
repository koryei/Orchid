/**
 * Hostile-input hardened entry points for the Azure Consumption SDK/MCP pair.
 *
 * `HardenedClient` extends the generated {@link OrchidClient} and enforces every
 * red-team guard before a request leaves the process:
 *
 * 1. SSRF / origin override is blocked in {@link HardenedClient.buildUrl}.
 * 2. Path traversal (`../`, `%2e%2e`, encoded slashes) is blocked per parameter
 *    and again on the raw path before URL normalisation can erase it.
 * 3. Prototype-polluting keys are stripped from request bodies.
 * 4. CRLF / header injection is rejected for header names, header values and
 *    the bearer token.
 * 5. Oversized query values and control characters are rejected.
 * 6. Credentials are redacted from every error that escapes the client.
 * 7. Concurrent OAuth refreshes are serialised by `TokenManager` in ./oauth.
 *
 * `createHardenedMcpServer` additionally bounds MCP tool input (depth, node
 * count, string length) before the strict Zod schema runs, so a hostile payload
 * cannot turn schema validation into a denial of service.
 */
import {
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type Query,
} from "./client";
import { createMcpTools, type McpServer } from "./mcp";
import { TokenManager, type TokenRefresher } from "./oauth";
import {
  assertNoDotSegments,
  assertSameOrigin,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

export {
  guardTool,
  inspectToolInput,
  redactError,
  redactResult,
  sanitizePathParams,
  sanitizeQuery,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-10-01-swagger/guards";
import {
  guardTool,
  redactError,
  sanitizePathParams,
  sanitizeQuery,
} from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-10-01-swagger/guards";

/** Build a hardened MCP server whose tools are all input-guarded. */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client).map(guardTool);
  return {
    name: "apisguru-apis-azure.com-consumption-2018-10-01-swagger-hardened",
    version: "2018-10-01",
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

/** SDK client with every hostile-input guard enabled. */
export class HardenedClient extends OrchidClient {
  private readonly tokens: TokenManager | undefined;

  constructor(options: ClientOptions = {}) {
    super(options);
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    if (options.accessToken !== undefined) {
      sanitizeHeaderValue(options.accessToken);
    }
    this.tokens =
      options.accessToken === undefined
        ? undefined
        : new TokenManager({ accessToken: options.accessToken, expiresAt: Number.MAX_SAFE_INTEGER });
  }

  /**
   * Resolve an endpoint path and prove it cannot leave the configured origin.
   *
   * The raw path is checked before `new URL` normalises `..` segments away.
   */
  override buildUrl(path: string, query?: Query): URL {
    assertNoDotSegments(path);
    const url = super.buildUrl(path, query);
    assertSameOrigin(url, this.baseUrl);
    assertNoDotSegments(url.pathname);
    return url;
  }

  /** Refresh the bearer token, collapsing concurrent refreshes into one call. */
  async refreshToken(refresh: TokenRefresher, ttlMs = 3_600_000): Promise<string> {
    if (this.tokens === undefined) {
      throw new Error("No access token configured");
    }
    return this.tokens.forceRefresh(refresh, ttlMs);
  }

  /** Number of bearer-token refreshes performed so far. */
  get tokenRefreshes(): number {
    return this.tokens?.refreshes ?? 0;
  }

  /** Validate hostile input, then execute with redacted failures. */
  override async request<T>(method: string, pathTemplate: string, options: CallOptions = {}): Promise<T> {
    const safe: CallOptions = {
      ...options,
      pathParams: sanitizePathParams(options.pathParams),
      query: sanitizeQuery(options.query),
      body: options.body === undefined ? undefined : sanitizeJson(options.body),
    };
    try {
      return await super.request<T>(method, pathTemplate, safe);
    } catch (error) {
      throw redactError(error);
    }
  }
}

/** Convenience factory mirroring `new HardenedClient(options)`. */
export function createHardenedClient(options: ClientOptions = {}): HardenedClient {
  return new HardenedClient(options);
}
