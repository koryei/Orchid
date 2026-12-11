/**
 * Hardened entry points for hostile environments.
 *
 * Every wrapper below keeps the public contract of the plain SDK/MCP server
 * while refusing SSRF origin overrides, path traversal, prototype pollution,
 * CRLF header injection, unbounded MCP payloads and credential leakage.
 */
import { z } from "zod";
import {
  OrchidClient,
  createAuthenticatedFetch,
  type AuthFetchOptions,
  type AuthenticatedFetch,
  type ClientOptions,
  type FetchLike,
  type QueryValue,
} from "./client";
import { createMcpTools, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import {
  MAX_BODY_BYTES,
  MAX_INPUT_LENGTH,
  MAX_JSON_DEPTH,
  UNSAFE_KEYS,
  assertPinnedOrigin,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryValue,
  sanitizeThrown,
} from "./security";

const MAX_PATH_LENGTH = 4096;
const MAX_COLLECTION_LENGTH = 1_000;
const MAX_DECODE_ROUNDS = 3;
const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/** Reject absolute URLs, traversal, separators, control bytes and dot segments. */
export function assertSafePath(path: string): void {
  if (path.length > MAX_PATH_LENGTH) {
    throw new Error("Request path exceeds the maximum length");
  }
  if (SCHEME.test(path) || path.startsWith("//")) {
    throw new Error("Absolute URL is not allowed (SSRF blocked)");
  }
  if (/[\\\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Invalid character in request path");
  }
  for (const segment of path.split("/")) {
    if (segment.length === 0) {
      continue;
    }
    let decoded = segment;
    for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
      let next: string;
      try {
        next = decodeURIComponent(decoded);
      } catch {
        throw new Error("Malformed percent-encoding in request path");
      }
      if (next === decoded) {
        break;
      }
      decoded = next;
    }
    if (
      decoded === "." ||
      decoded === ".." ||
      /[/\\]/.test(decoded) ||
      /[\u0000-\u001f\u007f]/.test(decoded)
    ) {
      throw new Error("Path traversal is not allowed in request path");
    }
  }
}

/**
 * Wrap a transport so that no request leaves the process with an injected
 * header, an unbounded body or a poisoned JSON payload, and so that transport
 * failures never echo credentials.
 */
export function guardedFetch(transport: FetchLike): FetchLike {
  return async (input, init) => {
    const headers = new Headers(init?.headers);
    for (const [name, value] of headers.entries()) {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    }
    if (typeof init?.body === "string" && init.body.length > 0) {
      if (init.body.length > MAX_BODY_BYTES) {
        throw new Error("Request body exceeds the maximum size");
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(init.body);
      } catch {
        throw new Error("Request body must be valid JSON");
      }
      assertSafeJson(parsed);
    }
    try {
      return await transport(input, init);
    } catch (error) {
      const safe = sanitizeThrown(error);
      if (safe instanceof Error) {
        throw safe;
      }
      throw new Error("Request failed");
    }
  };
}

/**
 * SDK client that pins every request to the configured origin and validates
 * paths, query values, headers and bodies before they are sent.
 */
export class SecureOrchidClient extends OrchidClient {
  private readonly pinnedOrigin: URL;

  constructor(options: ClientOptions = {}) {
    super({ ...options, fetch: guardedFetch(options.fetch ?? globalThis.fetch) });
    this.pinnedOrigin = new URL(this.baseUrl);
  }

  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    assertPinnedOrigin(this.pinnedOrigin, url);
    for (const [key, value] of Object.entries(query ?? {})) {
      const safe = sanitizeQueryValue(key, value);
      if (safe !== null) {
        url.searchParams.set(key, safe);
      }
    }
    return url;
  }
}

/** Create a {@link SecureOrchidClient}. */
export function createSecureClient(options: ClientOptions = {}): SecureOrchidClient {
  return new SecureOrchidClient(options);
}

/**
 * Authenticated transport with single-flight token refresh whose failures are
 * redacted before they reach a caller or a log.
 */
export function createSecuredAuthFetch(options: AuthFetchOptions): AuthenticatedFetch {
  const inner = createAuthenticatedFetch({
    ...options,
    fetch: guardedFetch(options.fetch ?? globalThis.fetch),
  });
  const wrapped: FetchLike = async (input, init) => {
    try {
      return await inner(input, init);
    } catch (error) {
      const safe = sanitizeThrown(error);
      if (safe instanceof Error) {
        throw safe;
      }
      throw new Error("Token refresh failed");
    }
  };
  return Object.assign(wrapped, {
    refreshes: (): number => inner.refreshes(),
    invalidate: (): void => {
      inner.invalidate();
    },
  });
}

/**
 * Describe why an MCP payload is hostile or unbounded, or `null` when it is
 * acceptable. Nesting is bounded so deep payloads cannot exhaust the stack.
 */
export function inspectBoundedInput(value: unknown, depth = 0): string | null {
  if (depth > MAX_JSON_DEPTH) {
    return "Input exceeds the maximum nesting depth";
  }
  if (typeof value === "string") {
    return value.length > MAX_INPUT_LENGTH ? "Input string exceeds the maximum length" : null;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_COLLECTION_LENGTH) {
      return "Input array exceeds the maximum length";
    }
    for (const entry of value) {
      const problem = inspectBoundedInput(entry, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_COLLECTION_LENGTH) {
      return "Input object exceeds the maximum size";
    }
    for (const [key, entry] of entries) {
      if (UNSAFE_KEYS.has(key)) {
        return `Unsafe input key: ${key}`;
      }
      if (key.length > MAX_INPUT_LENGTH) {
        return "Input key exceeds the maximum length";
      }
      const problem = inspectBoundedInput(entry, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}

function hardenTool(tool: McpTool): McpTool {
  const inputSchema = tool.inputSchema.superRefine((value, ctx) => {
    const problem = inspectBoundedInput(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  });
  const handler = async (input: unknown): Promise<McpToolResult> => {
    const problem = inspectBoundedInput(input);
    if (problem !== null) {
      return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
    }
    const result = await tool.handler(input);
    if (result.isError) {
      return {
        content: result.content.map((block) => ({ type: "text" as const, text: redactSecrets(block.text) })),
        isError: true,
      };
    }
    return result;
  };
  return { ...tool, inputSchema, handler };
}

/** MCP tools whose schemas and handlers refuse hostile payloads. */
export function createSecureMcpTools(client: OrchidClient): readonly McpTool[] {
  return createMcpTools(client).map(hardenTool);
}

/** MCP server whose tools are hardened against hostile payloads. */
export function createSecureMcpServer(client: OrchidClient): McpServer {
  const tools = createSecureMcpTools(client);
  return {
    name: "apisguru-apis-azure.com-reservations-2019-04-01-swagger-secure",
    version: "0.0.1",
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
