import { ApiError, type IntuneClient } from "./client";
import { createMcpTools, type McpTool, type McpToolResult } from "./mcp";

/** Options controlling whole-operation retries. */
export interface ResilientCallOptions {
  /** Total attempts, including the first one (default 2). */
  attempts?: number;
  /** Delay between attempts in milliseconds (default 10). */
  delayMs?: number;
}

/** Outcome of one retried operation. */
export interface ResilientOutcome<T> {
  readonly ok: boolean;
  readonly attempts: number;
  readonly status: number;
  readonly value?: T;
  readonly error?: Error;
}

const RETRYABLE = new Set<number>([0, 429, 502, 503, 504]);

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryable(error: unknown): boolean {
  if (error instanceof ApiError) {
    return RETRYABLE.has(error.status);
  }
  return true;
}

/**
 * Run one operation with a bounded retry budget.
 *
 * Retries only transient failures (network errors, 429 and 5xx gateway codes),
 * never client errors, and reports how many attempts were consumed.
 */
export async function resilientCall<T>(
  operation: () => Promise<T>,
  options: ResilientCallOptions = {}
): Promise<ResilientOutcome<T>> {
  const attempts = Math.max(1, options.attempts ?? 1);
  const delayMs = options.delayMs ?? 10;
  let last: Error = new Error("operation did not run");
  let status = 0;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const value = await operation();
      return { ok: true, attempts: attempt, status: 200, value };
    } catch (error) {
      last = error instanceof Error ? error : new Error(String(error));
      status = error instanceof ApiError ? error.status : 0;
      if (attempt === attempts || !retryable(error)) {
        return { ok: false, attempts: attempt, status, error: last };
      }
      await wait(delayMs * attempt);
    }
  }
  return { ok: false, attempts, status, error: last };
}

/** True when an MCP result encodes a transient upstream failure. */
function transientResult(result: McpToolResult): boolean {
  if (result.isError !== true) {
    return false;
  }
  const text = result.content[0]?.text ?? "";
  const match = /^(\d{3}):/.exec(text);
  return match ? RETRYABLE.has(Number(match[1])) : false;
}

/**
 * Build the MCP tool catalogue where every handler retries transient upstream
 * failures before giving up (same schemas, same 100% endpoint coverage).
 */
export function createMcpToolsWithRetry(client: IntuneClient, options: ResilientCallOptions = {}): readonly McpTool[] {
  const attempts = Math.max(1, options.attempts ?? 2);
  const delayMs = options.delayMs ?? 10;
  return createMcpTools(client).map((tool) => ({
    ...tool,
    handler: async (input: unknown) => {
      let result = await tool.handler(input);
      for (let attempt = 1; attempt < attempts && transientResult(result); attempt += 1) {
        await wait(delayMs * attempt);
        result = await tool.handler(input);
      }
      return result;
    },
  }));
}
