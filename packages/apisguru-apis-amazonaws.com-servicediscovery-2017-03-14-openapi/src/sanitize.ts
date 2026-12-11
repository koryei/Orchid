/**
 * Request hardening shared by the SDK client and the MCP server.
 *
 * Every outbound request passes through these guards so hostile input can
 * never redirect a request (SSRF), smuggle path segments, inject headers,
 * pollute object prototypes, exhaust the process, or leak a credential into
 * an error message.
 */

/** Raised when a request is rejected before it ever reaches the network. */
export class UnsafeRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeRequestError";
  }
}

/** Hard limits applied to every outbound or MCP-validated payload. */
export const PAYLOAD_LIMITS = {
  maxDepth: 24,
  maxNodes: 20000,
  maxStringLength: 65536,
  maxBytes: 1048576,
  maxKeys: 1024,
  maxArrayLength: 4096,
  maxHeaderLength: 8192,
} as const;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const SECRET_HEADER = /authorization|cookie|token|secret|api-key|apikey/i;
const CONTROL_CHARS = /[\r\n\0]/;

/** True when `key` is a prototype-pollution carrier. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Walks `value` iteratively and returns a description of the first unsafe
 * trait found (forbidden key, excessive depth, node count, key count, array
 * length or string length), or `null` when the payload is safe.
 */
export function inspectPayload(value: unknown): string | null {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > PAYLOAD_LIMITS.maxNodes) {
      return "payload exceeds the maximum node count";
    }
    if (current.depth > PAYLOAD_LIMITS.maxDepth) {
      return "payload exceeds the maximum nesting depth";
    }
    const node = current.node;
    if (typeof node === "string") {
      if (node.length > PAYLOAD_LIMITS.maxStringLength) {
        return "payload contains an oversized string";
      }
    } else if (Array.isArray(node)) {
      if (node.length > PAYLOAD_LIMITS.maxArrayLength) {
        return "payload contains an oversized array";
      }
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const keys = Object.keys(node);
      if (keys.length > PAYLOAD_LIMITS.maxKeys) {
        return "payload contains too many keys";
      }
      for (const key of keys) {
        if (isForbiddenKey(key)) {
          return "payload contains a forbidden prototype key";
        }
        if (key.length > 512) {
          return "payload contains an oversized key";
        }
        stack.push({ node: (node as Record<string, unknown>)[key], depth: current.depth + 1 });
      }
    }
  }
  return null;
}

/** Throws {@link UnsafeRequestError} when `value` is not a safe payload. */
export function assertSafePayload(value: unknown): void {
  const issue = inspectPayload(value);
  if (issue !== null) {
    throw new UnsafeRequestError(`Refusing unsafe request body: ${issue}`);
  }
}

/** Decodes one percent layer, tolerating malformed escapes. */
function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * True when a path tries to escape its root: dot segments, encoded dots or
 * slashes, backslashes, control characters or a doubled separator.
 */
export function isUnsafePath(path: string): boolean {
  let probe = path;
  for (let layer = 0; layer < 2; layer += 1) {
    probe = decodeOnce(probe);
  }
  const lower = probe.toLowerCase();
  if (CONTROL_CHARS.test(lower) || lower.includes("\\")) {
    return true;
  }
  if (lower.includes("..") || lower.includes("//")) {
    return true;
  }
  return /%(?:2f|5c|00|0d|0a)/.test(lower);
}

/**
 * Validates and copies custom headers, refusing malformed names, line breaks,
 * null bytes and oversized values. Header values are never echoed back.
 */
export function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined) {
    return out;
  }
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new UnsafeRequestError("Refusing a malformed header name");
    }
    if (typeof value !== "string") {
      throw new UnsafeRequestError(`Refusing a non-string value for header "${name}"`);
    }
    if (CONTROL_CHARS.test(value)) {
      throw new UnsafeRequestError(`Refusing header "${name}" with line breaks or null bytes`);
    }
    if (value.length > PAYLOAD_LIMITS.maxHeaderLength) {
      throw new UnsafeRequestError(`Refusing oversized header "${name}"`);
    }
    out[name] = value;
  }
  return out;
}

/** Values of credential-bearing headers, used for redaction. */
export function collectSecrets(headers: Record<string, string>): string[] {
  const secrets: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    if (SECRET_HEADER.test(name) && value.length >= 4) {
      secrets.push(value);
    }
  }
  return secrets;
}

/** Replaces every known secret contained in `text`. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4 && out.includes(secret)) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Returns `error` with any known secret stripped from its message. */
export function redactError(error: unknown, secrets: readonly string[]): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) {
    return error;
  }
  const safe = new Error(message);
  safe.name = error.name;
  return safe;
}
