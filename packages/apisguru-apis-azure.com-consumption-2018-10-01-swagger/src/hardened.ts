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
  ApiError,
  OrchidClient,
  type CallOptions,
  type ClientOptions,
  type Query,
} from "./client";
import { createMcpTools, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import { TokenManager, type TokenRefresher } from "./oauth";
import {
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_TEXT_LENGTH,
  assertNoDotSegments,
  assertSafePathParam,
  assertSameOrigin,
  findForbiddenKey,
  hasControlChars,
  isForbiddenKey,
  measureJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

/** Collect every string leaf and key of a JSON value without recursion. */
function collectStrings(value: unknown): string[] {
  const out: string[] = [];
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current === "string") {
      out.push(current);
    } else if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else if (current !== null && typeof current === "object") {
      for (const [key, child] of Object.entries(current)) {
        out.push(key);
        stack.push(child);
      }
    }
  }
  return out;
}

/** Reason an MCP tool input was rejected, or `null` when it is acceptable. */
export function inspectToolInput(input: unknown): string | null {
  const shape = measureJson(input, MAX_BODY_NODES);
  if (shape.nodes > MAX_BODY_NODES) {
    return `input exceeds ${MAX_BODY_NODES} nodes`;
  }
  if (shape.depth > MAX_BODY_DEPTH) {
    return `input exceeds nesting depth ${MAX_BODY_DEPTH}`;
  }
  const forbidden = findForbiddenKey(input);
  if (forbidden !== null) {
    return `forbidden key: ${forbidden}`;
  }
  for (const text of collectStrings(input)) {
    if (text.length > MAX_TEXT_LENGTH) {
      return `string exceeds ${MAX_TEXT_LENGTH} characters`;
    }
    if (hasControlChars(text)) {
      return "control character in input";
    }
  }
  return null;
}

/** Validate path parameters, keeping the raw value for single encoding. */
export function sanitizePathParams(
  params: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (params === undefined) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(params)) {
    assertSafePathParam(name, value);
    out[name] = value;
  }
  return out;
}

/** Reject control characters, polluting keys and oversized query values. */
export function sanitizeQuery(query: Query | undefined): Query | undefined {
  if (query === undefined) {
    return undefined;
  }
  const out: Query = {};
  for (const [key, value] of Object.entries(query)) {
    if (isForbiddenKey(key)) {
      throw new Error(`Forbidden query parameter: ${key}`);
    }
    if (hasControlChars(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    if (value === undefined || value === null) {
      out[key] = value;
      continue;
    }
    const text = String(value);
    if (hasControlChars(text)) {
      throw new Error(`Invalid control character in query parameter: ${key}`);
    }
    if (text.length > MAX_TEXT_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    out[key] = value;
  }
  return out;
}

/** Strip credentials from an error before it reaches a caller or a log. */
export function redactError(error: unknown): Error {
  if (error instanceof ApiError) {
    return new ApiError(redactSecrets(error.message), error.status, error.body);
  }
  if (error instanceof Error) {
    return new Error(redactSecrets(error.message));
  }
  return new Error(redactSecrets(String(error)));
}

/** Redact credentials from every text block of an MCP tool result. */
export function redactResult(result: McpToolResult): McpToolResult {
  return {
    ...result,
    content: result.content.map((block) => ({ ...block, text: redactSecrets(block.text) })),
  };
}

/** Wrap one MCP tool with the hostile-input guard. */
export function guardTool(tool: McpTool): McpTool {
  return {
    ...tool,
    inputSchema: tool.inputSchema.refine((value) => inspectToolInput(value) === null, {
      message: "Input rejected by hostile-input guard",
    }),
    handler: async (input) => {
      const reason = inspectToolInput(input);
      if (reason !== null) {
        return { content: [{ type: "text", text: `Invalid input: ${reason}` }], isError: true };
      }
      return redactResult(await tool.handler(input));
    },
  };
}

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
