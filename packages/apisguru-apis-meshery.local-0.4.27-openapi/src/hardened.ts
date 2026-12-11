/**
 * Hardened front doors for the Meshery SDK and MCP server.
 *
 * {@link HardenedMesheryClient} validates every path, query parameter and
 * payload, refuses origin escapes, and redacts secrets from errors.
 * {@link TokenStore} is a single-flight credential cache so concurrent
 * refreshes never race, and {@link callHardenedTool} bounds untrusted MCP
 * arguments before they reach a Zod schema or a handler.
 */
import { MesheryApiError, MesheryClient } from "./client";
import type { MesheryClientOptions, QueryParams, QueryValue, RequestOptions } from "./client";
import { MCP_TOOLS_BY_NAME } from "./mcp";
import type { McpTool } from "./mcp";
import {
  assertSafeQueryKey,
  assertSafeQueryValue,
  isSafePathSegment,
  payloadProblem,
  redactSecret,
  sanitizePayload,
} from "./security";

const ABSOLUTE_URI = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_REQUEST_PATH = 2048;

/**
 * Validates an API path: relative, bounded, free of control characters,
 * backslashes, duplicate slashes, and (after decoding) any dot segment or
 * encoded separator that could traverse out of the configured origin.
 */
export function assertSafeRequestPath(path: string): string {
  if (typeof path !== "string" || !path.startsWith("/")) {
    throw new Error("API path must be relative and start with a slash");
  }
  if (
    path.length > MAX_REQUEST_PATH ||
    path.includes("\\") ||
    path.includes("//") ||
    CONTROL_CHARS.test(path) ||
    ABSOLUTE_URI.test(path)
  ) {
    throw new Error("Unsafe request path rejected");
  }
  for (const segment of path.split("/")) {
    if (segment.length === 0) {
      continue;
    }
    if (!isSafePathSegment(segment)) {
      throw new Error("Unsafe request path segment rejected");
    }
  }
  return path;
}

/** Copies query parameters, dropping `undefined` and refusing unsafe keys. */
export function sanitizeQuery(query?: QueryParams): QueryParams | undefined {
  if (query === undefined) {
    return undefined;
  }
  const clean: Record<string, QueryValue> = {};
  for (const key of Object.keys(query)) {
    const name = assertSafeQueryKey(key);
    const value = query[key];
    if (value === undefined) {
      continue;
    }
    clean[name] = typeof value === "string" ? assertSafeQueryValue(value) : value;
  }
  return clean;
}

/** Rejects hostile payloads (pollution keys, excessive depth or size) and copies the rest. */
export function sanitizeBody(body: unknown): unknown {
  if (body === undefined) {
    return undefined;
  }
  const problem = payloadProblem(body);
  if (problem !== null) {
    throw new Error(`Rejected request payload: ${problem}`);
  }
  return sanitizePayload(body);
}

/** Returns a copy of `err` whose message no longer contains the secret. */
export function redactError(err: unknown, secret?: string): unknown {
  if (err instanceof MesheryApiError) {
    const clean = new MesheryApiError(redactSecret(err.message, secret), err.status, err.body);
    if (err.retryAfterMs !== undefined) {
      clean.retryAfterMs = err.retryAfterMs;
    }
    return clean;
  }
  if (err instanceof Error) {
    return new Error(redactSecret(err.message, secret));
  }
  return err;
}

/** SDK client that refuses hostile input and never echoes credentials. */
export class HardenedMesheryClient extends MesheryClient {
  private readonly secret?: string;

  constructor(options: MesheryClientOptions = {}) {
    super(options);
    this.secret = options.token;
  }

  override async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    assertSafeRequestPath(path);
    const query = sanitizeQuery(options.query);
    const body = sanitizeBody(options.body);
    try {
      return await super.request<T>(method, path, { body, query });
    } catch (err) {
      throw redactError(err, this.secret);
    }
  }
}

/**
 * Single-flight token cache: concurrent refreshes share one in-flight
 * promise, so a rotating OAuth credential is fetched exactly once.
 */
export class TokenStore {
  private token?: string;
  private pending: Promise<string> | null = null;

  constructor(initial?: string) {
    this.token = initial;
  }

  /** Current token, if any. */
  current(): string | undefined {
    return this.token;
  }

  /** Replaces the token directly. */
  set(token: string): void {
    this.token = token;
  }

  /** Refreshes the token once, even when called concurrently. */
  async refresh(factory: () => Promise<string>): Promise<string> {
    if (this.pending !== null) {
      return this.pending;
    }
    const attempt = this.run(factory);
    this.pending = attempt;
    try {
      return await attempt;
    } finally {
      if (this.pending === attempt) {
        this.pending = null;
      }
    }
  }

  private async run(factory: () => Promise<string>): Promise<string> {
    try {
      const next = await factory();
      this.token = next;
      return next;
    } catch (err) {
      const message = err instanceof Error ? err.message : "token refresh failed";
      throw new Error(redactSecret(message, this.token));
    }
  }
}

/** Runs one MCP tool against bounded, pollution-free arguments. */
export async function runHardenedTool(
  tool: McpTool,
  args: unknown,
  client: MesheryClient
): Promise<unknown> {
  const problem = payloadProblem(args);
  if (problem !== null) {
    throw new Error(`Rejected MCP arguments: ${problem}`);
  }
  const parsed = tool.inputSchema.safeParse(sanitizePayload(args));
  if (!parsed.success) {
    throw new Error(`Invalid arguments for MCP tool: ${tool.name}`);
  }
  return tool.handler(parsed.data, client);
}

/** Invokes an MCP tool by name with hostile-input defences applied. */
export async function callHardenedTool(
  name: string,
  args: unknown,
  client: MesheryClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return runHardenedTool(tool, args, client);
}
