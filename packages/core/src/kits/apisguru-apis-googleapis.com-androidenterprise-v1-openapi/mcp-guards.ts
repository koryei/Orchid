/**
 * Guarded Zod schemas for the Google Play EMM MCP server: a depth and node
 * bounded argument tree, prototype-pollution rejection and safe text output.
 */
import { z } from "zod";

/** Maximum accepted nesting depth of an MCP tool argument tree. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum accepted node count of an MCP tool argument tree. */
export const MAX_INPUT_NODES = 5_000;
/** Maximum accepted length of a single path or query string value. */
export const MAX_STRING_LENGTH = 2_048;
/** Maximum accepted length of any text echoed back to the MCP caller. */
export const MAX_RESULT_TEXT = 65_536;

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
/** Traversal sequences refused in path parameters. */
export const TRAVERSAL = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e|%2f|%5c|%00/i;

/**
 * Inspect the raw argument tree before Zod rebuilds it: a `__proto__` key
 * would otherwise be silently swallowed while Zod copies record entries.
 */
export function unsafeInput(value: unknown): string | null {
  const budget = { nodes: 0 };
  const walk = (node: unknown, depth: number): string | null => {
    budget.nodes += 1;
    if (budget.nodes > MAX_INPUT_NODES) {
      return "input exceeds maximum node count";
    }
    if (depth > MAX_INPUT_DEPTH) {
      return "input exceeds maximum nesting depth";
    }
    if (node === null || typeof node !== "object") {
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return `forbidden key: ${key}`;
      }
      const problem = walk(record[key], depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };
  return walk(value, 0);
}

/** Wraps a schema so the raw tree is inspected before Zod parses it. */
export function guarded<T extends z.ZodTypeAny>(inner: T, label: string): z.ZodType<z.output<T>> {
  const check = z.unknown().superRefine((value, ctx) => {
    const problem = unsafeInput(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label}: ${problem}` });
    }
  });
  return check.pipe(inner) as z.ZodType<z.output<T>>;
}

/** Bounded query-string values. */
export const querySchema = guarded(
  z.record(z.union([z.string().max(MAX_STRING_LENGTH), z.number().finite(), z.boolean()])),
  "query"
);

/** Bounded JSON request body. */
export const bodySchema = guarded(z.record(z.unknown()), "body");

/** Strips control characters, truncates and redacts credentials. */
export function safeText(text: string): string {
  return text
    .replace(CONTROL_CHARS, "")
    .slice(0, MAX_RESULT_TEXT)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/([?&](?:key|access_token|token)=)[^&\s]+/gi, "$1[REDACTED]");
}

/** Path parameter schema: bounded, traversal-free, control-character-free. */
export function pathParamSchema(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_STRING_LENGTH)
    .refine((value) => !TRAVERSAL.test(value), { message: "path traversal sequences are not allowed" })
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "control characters are not allowed" })
    .describe(`Path parameter ${name}`);
}
