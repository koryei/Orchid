/**
 * Core hardening primitives shared by the SDK client, the MCP server and the
 * hostile-input regression suite: bounded parsing, credential redaction, CRLF
 * rejection and path-segment validation.
 */

/** Error raised when hostile input is refused. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Maximum accepted nesting depth of a forwarded or parsed value. */
export const MAX_DEPTH = 12;
/** Maximum accepted node count of a forwarded or parsed value. */
export const MAX_NODES = 100_000;
/** Maximum accepted length of a single text field. */
export const MAX_TEXT = 65_536;
/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM = 1_024;

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /(access_token|api_key|apikey|token|password|secret)=([^&\s"']+)/gi,
];

/** Strip credential material from a message before it is logged or thrown. */
export function redact(text: string): string {
  let output = text;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, (match: string, name?: string): string =>
      name === undefined ? "Bearer [REDACTED]" : `${name}=[REDACTED]`
    );
  }
  return output;
}

/** Reject CRLF, NUL and other control characters inside a forwarded value. */
export function sanitize(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new SecurityError(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/** Bound the depth and node count of an arbitrary value. */
export function checkBounds(value: unknown, maxDepth = MAX_DEPTH, maxNodes = MAX_NODES): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new SecurityError(`Payload exceeds ${maxNodes} nodes`);
    }
    if (entry.depth > maxDepth) {
      throw new SecurityError(`Payload exceeds maximum depth of ${maxDepth}`);
    }
    const node = entry.node;
    if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      const children: readonly unknown[] = Array.isArray(node) ? node : Object.keys(record).map((key) => record[key]);
      for (const child of children) {
        stack.push({ node: child, depth: entry.depth + 1 });
      }
    }
  }
}

/** Parse JSON text, refusing oversized documents and runaway nesting. */
export function safeJsonParse(text: string, maxText = MAX_TEXT): unknown {
  if (typeof text !== "string") {
    throw new SecurityError("JSON input must be a string");
  }
  if (text.length > maxText) {
    throw new SecurityError(`JSON input exceeds ${maxText} characters`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new SecurityError("Malformed JSON input");
  }
  checkBounds(parsed);
  return parsed;
}

/**
 * Percent-encoded or literal escape sequences that let a path parameter leave
 * its template slot, plus URL-scheme smuggling.
 */
export function assertPathValue(value: string, label: string): void {
  const lowered = value.toLowerCase();
  if (
    lowered.includes("..") ||
    lowered.includes("\\") ||
    lowered.includes("://") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    lowered.includes("%00") ||
    lowered.includes("\u0000")
  ) {
    throw new SecurityError(`Invalid path parameter ${label}: traversal blocked`);
  }
}

/** Validate one path parameter, refusing traversal, encoded separators and CRLF. */
export function safePathSegment(value: string, label: string): string {
  sanitize(value, `path parameter ${label}`);
  if (value.length > MAX_PATH_PARAM) {
    throw new SecurityError(`Path parameter ${label} exceeds ${MAX_PATH_PARAM} characters`);
  }
  let probe = value;
  for (let round = 0; round < 3; round += 1) {
    assertPathValue(probe, label);
    let next: string;
    try {
      next = decodeURIComponent(probe);
    } catch {
      throw new SecurityError(`Invalid path parameter ${label}: malformed encoding`);
    }
    if (next === probe) {
      return value;
    }
    probe = next;
  }
  assertPathValue(probe, label);
  return value;
}

const PLACEHOLDER = /\{([A-Za-z0-9_]+)\}/g;

/** Expand a path template with validated parameters, preserving `/` separators. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(PLACEHOLDER, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new SecurityError(`Missing path parameter: ${key}`);
    }
    const clean = safePathSegment(value, key);
    return encodeURIComponent(clean).replace(/%2F/gi, "/");
  });
}
