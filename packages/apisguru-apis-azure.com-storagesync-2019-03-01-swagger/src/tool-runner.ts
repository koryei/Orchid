/**
 * MCP tool execution: validate, then run, then wrap the result or the error.
 *
 * The hostile scan runs on the RAW input before Zod (which silently drops
 * `__proto__` keys while parsing, hiding the attack) and again on the parsed
 * value so anything Zod normalises into place is still checked.
 */
import { z } from "zod";
import * as G from "./guard";
import { ApiError } from "./types";
import type { McpToolResult } from "./mcp-types";
import { scanToolInput } from "./scan";

/** Wrap a successful tool value as a text content block. */
export function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

/** Wrap a validation or request failure, never echoing a secret. */
export function errorResult(error: unknown, secret?: string): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = G.redactSecret(error instanceof Error ? error.message : "Unknown error", secret);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Parse, scan and execute one tool call. */
export async function runTool<S extends z.ZodTypeAny, Out>(
  schema: S,
  input: unknown,
  execute: (parsed: z.output<S>) => Promise<Out>
): Promise<McpToolResult> {
  const rawProblem = scanToolInput(input);
  if (rawProblem !== null) {
    return errorResult(new G.UnsafeInputError(rawProblem));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  const parsedProblem = scanToolInput(parsed.data);
  if (parsedProblem !== null) {
    return errorResult(new G.UnsafeInputError(parsedProblem));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}
