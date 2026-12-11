/**
 * Hardened wrappers around the generated SDK client and MCP tools.
 *
 * The generated client already validates origin, traversal and CRLF; this
 * layer adds prototype-pollution and payload-depth screening, secret
 * redaction for every propagated error, a race-free auth token cache and a
 * validating bridge for MCP tool inputs.
 */
import { ApiError, NetworkWatcherClient, type ClientOptions, type SdkRequest } from "./client.js";
import {
  TokenCache,
  assertSafeHeader,
  assertSafePathParam,
  assertSafePayload,
  assertSafeUrl,
  redactSecrets,
} from "./security.js";
import { createTools, type McpTool } from "./mcp.js";

export interface HardenedClientOptions extends ClientOptions {
  /** Async source of a bearer token; refreshed once and shared across callers. */
  authToken?: () => Promise<string>;
}

/** Result of validating an untrusted MCP tool input. */
export interface HardenResult {
  readonly success: boolean;
  readonly data?: Record<string, unknown>;
  readonly error?: string;
}

function toSafeError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  const safeMessage = redactSecrets(message);
  if (error instanceof ApiError) {
    const body = typeof error.body === "string" ? redactSecrets(error.body) : error.body;
    return new ApiError(safeMessage, error.status, body);
  }
  return new Error(safeMessage);
}

/**
 * Network Watcher client that refuses hostile payloads and never lets a
 * credential escape through a propagated error message.
 */
export class HardenedNetworkWatcherClient extends NetworkWatcherClient {
  private readonly tokenCache: TokenCache | undefined;

  constructor(options: HardenedClientOptions = {}) {
    const parsed = new URL(options.baseUrl ?? "https://management.azure.com");
    assertSafeUrl(parsed, parsed.origin);
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertSafeHeader(name, value);
    }
    super(options);
    this.tokenCache =
      options.authToken === undefined ? undefined : new TokenCache({ fetchToken: options.authToken });
  }

  /** Number of token refreshes actually performed (concurrent callers share one). */
  get tokenRefreshes(): number {
    return this.tokenCache?.refreshesPerformed ?? 0;
  }

  /** Returns a validated `Authorization` header, refreshing the token at most once. */
  async authHeader(): Promise<Record<string, string>> {
    if (this.tokenCache === undefined) {
      throw new Error("No auth token source configured");
    }
    const token = await this.tokenCache.get();
    if (token.length === 0) {
      throw new Error("Empty auth token");
    }
    const value = `Bearer ${token}`;
    assertSafeHeader("Authorization", value);
    return { Authorization: value };
  }

  /** Invalidates the cached token so the next call refreshes it. */
  invalidateToken(): void {
    this.tokenCache?.invalidate();
  }

  override async call(method: string, template: string, request: SdkRequest): Promise<unknown> {
    for (const value of Object.values(request.pathParams)) {
      assertSafePathParam(value);
    }
    assertSafePayload(request.body);
    try {
      return await super.call(method, template, request);
    } catch (error) {
      throw toSafeError(error);
    }
  }
}

export function createHardenedClient(options: HardenedClientOptions = {}): HardenedNetworkWatcherClient {
  return new HardenedNetworkWatcherClient(options);
}

/**
 * Validates untrusted input against a tool's Zod schema and then screens it
 * for pollution keys, depth bombs and oversized strings.
 */
export function hardenToolInput(tool: McpTool, input: unknown): HardenResult {
  const parsed = tool.inputSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Invalid tool input" };
  }
  try {
    assertSafePayload(parsed.data);
  } catch (error) {
    return { success: false, error: redactSecrets(error instanceof Error ? error.message : String(error)) };
  }
  return { success: true, data: parsed.data as unknown as Record<string, unknown> };
}

/** Builds MCP tools whose handlers only ever receive hardened input. */
export function createHardenedTools(options: HardenedClientOptions = {}): McpTool[] {
  const client = new HardenedNetworkWatcherClient(options);
  return createTools(options).map((tool) => ({
    ...tool,
    handler: async (input: Record<string, unknown>): Promise<unknown> => {
      const hardened = hardenToolInput(tool, input);
      if (!hardened.success || hardened.data === undefined) {
        throw new Error(hardened.error ?? "Invalid tool input");
      }
      const keys = [...tool.path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
      const pathParams: Record<string, string> = {};
      for (const key of keys) {
        pathParams[key] = String(hardened.data[key]);
      }
      const result = await client.call(tool.method, tool.path, {
        pathParams,
        body: hardened.data["body"],
      });
      return tool.method === "DELETE" ? { accepted: true } : result;
    },
  }));
}
