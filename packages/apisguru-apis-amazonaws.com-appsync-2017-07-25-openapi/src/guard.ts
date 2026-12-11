/**
 * Hostile-input guards shared by the SDK transport and the MCP server.
 *
 * Everything here is defensive: header injection, prototype pollution,
 * oversized or deeply nested payloads, and secret redaction in error text.
 */

/** Keys that would let a payload reach an object prototype. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 9110 token grammar for header field names. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters, including CR and LF, that enable header splitting. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Deepest object nesting accepted from a caller. */
export const MAX_INPUT_DEPTH = 8;

/** Largest single string accepted from a caller. */
export const MAX_STRING_LENGTH = 65536;

/** Largest total string payload accepted from a caller. */
export const MAX_TOTAL_LENGTH = 262144;

/** Largest number of values accepted from a caller. */
export const MAX_INPUT_NODES = 4096;

/** Error raised when caller input could be abused downstream. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(bearer\s+)[^\s,;]+/gi, "$1[redacted]"],
  [
    /((?:access[_-]?token|refresh[_-]?token|id[_-]?token|token|api[_-]?key|secret|password|authorization)=)[^&\s]+/gi,
    "$1[redacted]",
  ],
];

/** Strips credentials from text before it reaches a log or an error message. */
export function redact(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Validates one header name/value pair.
 *
 * @throws UnsafeInputError when the name is not a token or the value carries
 * control characters (CRLF header injection).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeInputError(`Invalid header name: ${redact(name)}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new UnsafeInputError(`Invalid header value for ${name}`);
  }
}

interface Budget {
  nodes: number;
  chars: number;
}

function walk(value: unknown, depth: number, budget: Budget): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new UnsafeInputError("Input nesting is too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new UnsafeInputError("Input has too many values");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new UnsafeInputError("Input string is too large");
    }
    budget.chars += value.length;
    if (budget.chars > MAX_TOTAL_LENGTH) {
      throw new UnsafeInputError("Input payload is too large");
    }
    return;
  }
  if (
    value === null ||
    value === undefined ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, depth + 1, budget);
    }
    return;
  }
  if (typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeInputError(`Unsafe object key: ${key}`);
      }
      walk((value as Record<string, unknown>)[key], depth + 1, budget);
    }
    return;
  }
  throw new UnsafeInputError("Unsupported input value");
}

/**
 * Rejects prototype-polluting keys and oversized or deeply nested payloads.
 *
 * @throws UnsafeInputError on any violation.
 */
export function assertSafeInput(value: unknown): void {
  walk(value, 1, { nodes: 0, chars: 0 });
}

/** Assigns an own property, bypassing inherited setters such as `__proto__`. */
export function defineOwn(
  target: Record<string, unknown>,
  key: string,
  value: unknown
): void {
  Object.defineProperty(target, key, {
    value,
    enumerable: true,
    writable: true,
    configurable: true,
  });
}
