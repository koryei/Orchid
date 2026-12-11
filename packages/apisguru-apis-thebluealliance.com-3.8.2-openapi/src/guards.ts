/** Maximum accepted length of a TBA key path parameter. */
const MAX_KEY_LENGTH = 128;

/** Maximum accepted length of an ETag header value. */
const MAX_ETAG_LENGTH = 256;

/** Maximum accepted nesting depth of an MCP tool input object. */
const MAX_INPUT_DEPTH = 64;

/**
 * Linear-time TBA key check.
 *
 * A character scan is used instead of a regular expression so hostile input
 * cannot trigger catastrophic backtracking.
 */
function isTbaKey(value: string): boolean {
  if (value.length === 0 || value.length > MAX_KEY_LENGTH) {
    return false;
  }
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    const isFirst = index === 0;
    const alnum =
      (code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
    if (isFirst) {
      if (!alnum) {
        return false;
      }
      continue;
    }
    const separator = code === 46 || code === 95 || code === 58 || code === 45;
    if (!alnum && !separator) {
      return false;
    }
  }
  return true;
}

/** Reject control characters (CRLF injection) inside a header-bound value. */
function hasControlChars(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 32 || (code >= 127 && code <= 159)) {
      return true;
    }
  }
  return false;
}

/** Bounded depth check: rejects deeply nested input without recursing. */
function isWithinDepth(value: unknown, limit: number): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let visited = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    visited += 1;
    if (visited > 10_000) {
      return false;
    }
    if (entry.depth > limit) {
      return false;
    }
    const node = entry.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node)) {
        stack.push({ node: (node as Record<string, unknown>)[key], depth: entry.depth + 1 });
      }
    }
  }
  return true;
}

export { MAX_ETAG_LENGTH, MAX_INPUT_DEPTH, MAX_KEY_LENGTH, hasControlChars, isTbaKey, isWithinDepth };
