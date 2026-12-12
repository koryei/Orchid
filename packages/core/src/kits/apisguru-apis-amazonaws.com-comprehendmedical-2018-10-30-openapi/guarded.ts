/**
 * Hardened execution layer for the MCP tools.
 *
 * Every tool handler runs through {@link guardTool}, which refuses
 * prototype-polluting keys, oversized or deeply nested payloads and
 * unsupported value types before validation, and redacts credentials from
 * anything it throws. {@link CredentialRefresher} serialises concurrent token
 * refreshes so a burst of calls can never race.
 */
import type { ComprehendMedicalClient } from "./client";
import { MCP_TOOLS, findTool, type McpTool } from "./mcp";
import {
  SecurityError,
  SingleFlight,
  assertSafePayload,
  errorMessage,
  redactSecrets,
  sanitizeHeaders,
} from "./security";

/** Maximum serialised size accepted for one tool invocation. */
export const MAX_TOOL_INPUT_CHARS = 1_000_000;

/** A tool with an additional hardened entry point. */
export interface GuardedTool extends McpTool {
  /**
   * Validates and runs the tool, neutralising hostile input.
   *
   * @param secrets Credential values removed from any thrown message.
   */
  readonly safeHandler: (
    input: unknown,
    client?: ComprehendMedicalClient,
    secrets?: ReadonlyArray<string>
  ) => Promise<unknown>;
}

function serializedSize(input: unknown): number {
  try {
    return JSON.stringify(input ?? null)?.length ?? 0;
  } catch {
    throw new SecurityError("Refusing non-serialisable tool input");
  }
}

/** Wraps one MCP tool with the hostile-input guard. */
export function guardTool(tool: McpTool): GuardedTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    inputSchema: tool.inputSchema,
    handler: tool.handler,
    safeHandler: async (input, client, secrets = []) => {
      try {
        assertSafePayload(input);
        if (serializedSize(input) > MAX_TOOL_INPUT_CHARS) {
          throw new SecurityError("Refusing oversized tool input");
        }
        return await tool.handler(input, client);
      } catch (error) {
        throw new SecurityError(redactSecrets(errorMessage(error), secrets));
      }
    },
  };
}

/** Every MCP tool, hardened. */
export const GUARDED_TOOLS: readonly GuardedTool[] = MCP_TOOLS.map(guardTool);

/** Returns the hardened tool registered under `name`, if any. */
export function findGuardedTool(name: string): GuardedTool | undefined {
  const tool = findTool(name);
  return tool === undefined ? undefined : guardTool(tool);
}

/** Validates caller supplied headers, returning the accepted subset. */
export function safeHeaders(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(sanitizeHeaders(headers));
}

/**
 * Refreshes a credential at most once at a time.
 *
 * Concurrent callers share one in-flight refresh, so a burst of requests can
 * neither duplicate the refresh nor observe a half-written token.
 */
export class CredentialRefresher {
  private readonly flight = new SingleFlight<string>();
  private readonly provider: () => Promise<string>;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  /** Number of refreshes actually executed. */
  get refreshCount(): number {
    return this.flight.started;
  }

  /** Resolves the current token, refreshing it if none is in flight. */
  token(): Promise<string> {
    return this.flight.run(() => this.provider());
  }
}
