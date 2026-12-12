/**
 * Payload and error-surface hardening for the MGN SDK.
 *
 * `assertBoundedInput` walks untrusted JSON-shaped input iteratively, so a
 * deeply nested payload cannot turn validation into a stack overflow. The
 * redaction helpers scrub credentials out of anything that becomes an error
 * message or a log line.
 */
import { DANGEROUS_KEYS, type WalkLimits, MAX_INPUT_DEPTH, MAX_INPUT_NODES, MAX_INPUT_STRING_LENGTH } from "./security";

const DEFAULT_LIMITS: WalkLimits = {
  maxDepth: MAX_INPUT_DEPTH,
  maxNodes: MAX_INPUT_NODES,
  maxStringLength: MAX_INPUT_STRING_LENGTH,
};

interface WalkFrame {
  value: unknown;
  depth: number;
}

/**
 * Walks JSON-shaped input once, enforcing size/depth limits and refusing
 * prototype-polluting keys.
 *
 * The walk is iterative on purpose: a recursive walker would itself be the
 * denial-of-service vector when handed deeply nested input. Throws on the first
 * violation instead of materializing the whole payload.
 */
export function assertBoundedInput(value: unknown, limits: WalkLimits = DEFAULT_LIMITS): void {
  const stack: WalkFrame[] = [{ value, depth: 0 }];
  let nodes = 0;

  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error(`Input exceeds ${limits.maxNodes} nodes`);
    }
    if (frame.depth > limits.maxDepth) {
      throw new Error(`Input exceeds nesting depth ${limits.maxDepth}`);
    }
    const current = frame.value;

    if (typeof current === "string") {
      if (current.length > limits.maxStringLength) {
        throw new Error(`Input string exceeds ${limits.maxStringLength} characters`);
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(current as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Refusing prototype-polluting key: ${key}`);
      }
      stack.push({ value: entry, depth: frame.depth + 1 });
    }
  }
}

/**
 * Scrubs credentials out of text before it becomes an error message or log
 * line: `Bearer`/`Basic` credentials, AWS access key IDs, session tokens and
 * any `token=...` style query parameter.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]")
    .replace(/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "[REDACTED_AWS_ACCESS_KEY_ID]")
    .replace(/\b(?:token|access_token|id_token|refresh_token|secret|password|signature|client_secret)=[^&\s"']+/gi, "$1=[REDACTED]")
    .replace(/(X-Amz-Security-Token:\s*)\S+/gi, "$1[REDACTED]")
    .replace(/(X-Amz-Signature=)[0-9a-f]+/gi, "$1[REDACTED]");
}

/**
 * Returns an error whose message is safe to surface to a caller: credentials,
 * signatures and session tokens are replaced by placeholders so a transport
 * failure can never leak what it was carrying.
 */
export function redactError(error: unknown): Error {
  if (error instanceof Error) {
    const message = redactSecrets(error.message);
    if (message === error.message) {
      return error;
    }
    const safe = new Error(message);
    safe.name = error.name;
    return safe;
  }
  return new Error(redactSecrets(String(error)));
}
