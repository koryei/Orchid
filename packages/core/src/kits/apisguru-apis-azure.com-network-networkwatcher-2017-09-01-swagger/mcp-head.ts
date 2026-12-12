/**
 * MCP input hardening: bounded-size and prototype-safe guards plus secret
 * redaction for everything a tool surfaces back to a client.
 */

const MAX_STRING_LENGTH = 2048;
const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_NODES = 4096;
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted MCP string field. */
export const MAX_MCP_STRING_LENGTH = MAX_STRING_LENGTH;

/** True when a key could mutate an object prototype when merged downstream. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Reject oversized, over-deep or prototype-polluting MCP inputs before Zod
 * runs: a flat stack walk, so no recursion and no regex backtracking.
 */
export function assertBoundedInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input payload too large");
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    const value = entry.value;
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH * 8) {
        throw new Error("Input string too long");
      }
    } else if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value as Record<string, unknown>)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        stack.push({ value: (value as Record<string, unknown>)[key], depth: entry.depth + 1 });
      }
    }
  }
}

/** Remove bearer tokens / secrets from anything surfaced to MCP clients. */
export function redact(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"']+/gi, "Bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\b/g, "[redacted]")
    .replace(/\b(token|secret|password|api[_-]?key)\b\s*[=:]\s*[^\s,;]+/gi, "$1=[redacted]");
}
