/**
 * Defensive input validation shared by the SDK and the MCP server.
 *
 * Every value that crosses a trust boundary (request payloads, header names and
 * values, error text) is checked here with iterative, bounded walks so a hostile
 * document can neither pollute a prototype nor exhaust the stack or the heap.
 */

/** Keys that would rewrite the prototype chain if merged into a plain object. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Deepest nesting accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Largest number of values accepted in a request payload. */
export const MAX_PAYLOAD_NODES = 20_000;

/** Longest string accepted in a request payload. */
export const MAX_PAYLOAD_STRING = 1_000_000;

/** Options of {@link assertSafePayload}. */
export interface PayloadRules {
  /** Also refuse CR and LF, which are unsafe wherever a value reaches a header. */
  readonly rejectLineBreaks?: boolean;
}

/** RFC 7230 field-name token. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Visible ASCII plus horizontal tab: everything else (CR, LF, NUL) is refused. */
const HEADER_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;

/** Header fields whose value is a credential. */
const SECRET_HEADERS: ReadonlySet<string> = new Set([
  "authorization",
  "cookie",
  "proxy-authorization",
  "set-cookie",
  "x-amz-security-token",
  "x-amz-signature",
  "x-amz-credential",
  "x-api-key",
]);

/** Redaction rules, ordered from the most specific credential shape to the generic one. */
const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[redacted]"],
  [/\bAWS4-HMAC-SHA256\b[^\s"',]*/g, "AWS4-HMAC-SHA256 [redacted]"],
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]"],
  [
    /\b(X-Amz-Security-Token|X-Amz-Signature|X-Amz-Credential|X-Api-Key|Authorization|Cookie)(\s*[=:]\s*)[^\s,;"']+/gi,
    "$1$2[redacted]",
  ],
  [/([?&](?:sig|signature|token|api_key|apikey|access_token)=)[^&\s#]+/gi, "$1[redacted]"],
];

/** Whether a header field carries a credential. */
export function isSecretHeader(name: string): boolean {
  return SECRET_HEADERS.has(name.toLowerCase());
}

/** Removes credential-shaped substrings so they can never reach a log or an error message. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Reduces a hostile header name to a short printable form safe to quote in an error. */
function printable(name: string): string {
  return name.replace(/[^A-Za-z0-9-]/g, "?").slice(0, 40);
}

/**
 * Refuses a header that would smuggle a second request or a second header.
 *
 * @throws Error when the name is not a token or the value contains CR, LF or NUL.
 */
export function assertHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Refusing to send an invalid header name "${printable(name)}"`);
  }
  if (!HEADER_VALUE.test(value)) {
    throw new Error(`Refusing to send header "${name}" with an unsafe value`);
  }
}

/**
 * Refuses prototype-pollution keys, excessive nesting, excessive breadth and
 * oversized strings anywhere in a request payload, and optionally CR/LF.
 *
 * The walk is iterative and bounded, so it terminates on cyclic documents too.
 *
 * @throws Error when the payload is unsafe.
 */
export function assertSafePayload(value: unknown, rules: PayloadRules = {}): void {
  if (value === undefined) {
    return;
  }
  const rejectLineBreaks = rules.rejectLineBreaks === true;
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Request payload is too large");
    }
    if (entry.depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Request payload is nested too deeply");
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_PAYLOAD_STRING) {
        throw new Error("Request payload contains an oversized string");
      }
      if (rejectLineBreaks && /[\r\n]/.test(current)) {
        throw new Error("Request payload contains a CR or LF character");
      }
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    for (const key of Object.getOwnPropertyNames(current)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Request payload contains the unsafe key "${key}"`);
      }
      stack.push({
        value: (current as Record<string, unknown>)[key],
        depth: entry.depth + 1,
      });
    }
  }
}
