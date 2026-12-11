/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * They neutralise hostile input that a public API client must never forward:
 * CRLF header injection, encoded path traversal, prototype pollution keys,
 * oversized or deeply nested payloads, and secret leakage into error text.
 */

const SECRETS: readonly RegExp[] = [
  /(Bearer\s+)[^\s"',;]+/gi,
  /\b(PMAK-)[A-Za-z0-9-]{4,}/g,
  /((?:api[_-]?key|access[_-]?token|refresh[_-]?token|authorization)["'\s:=]+)[^\s"',;]{4,}/gi,
];

/** Reject a header value that could split the request into two messages. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject keys that would mutate an object prototype when assigned. */
export function isForbiddenKey(key: string): boolean {
  return /^(__proto__|constructor|prototype)$/.test(key);
}

/**
 * Decode a value up to three times.
 *
 * Attackers hide traversal behind layers of percent-encoding (`%252e%252e`),
 * so every value is inspected in its fully decoded form.
 */
function decodeRepeatedly(text: string): string {
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      const next = decodeURIComponent(text);
      if (next === text) break;
      text = next;
    } catch {
      break;
    }
  }
  return text;
}

/** True when a path parameter cannot escape its own URL segment. */
export function isSafePathValue(value: string): boolean {
  const probe = decodeRepeatedly(value);
  return !/[\u0000-\u001f\u007f\\/]/.test(probe) && !/(?:^|[\\/])\.\.?(?:$|[\\/])/.test(probe);
}

/** Throw unless a path parameter stays inside its own URL segment. */
export function assertSafePathValue(value: string, key: string): void {
  if (!isSafePathValue(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

interface Budget {
  n: number;
  t: number;
}

/**
 * Inspect a value and return its sanitised copy.
 *
 * Throws on oversized, deeply nested or (when `reject`) polluted payloads, and
 * drops prototype pollution keys otherwise, without ever assigning to a
 * prototype.
 */
function scan(value: unknown, depth: number, budget: Budget, reject: boolean): unknown {
  budget.n += 1;
  if (budget.n > 20_000) throw new Error("Payload has too many values");
  if (depth > 10) throw new Error("Payload nesting is too deep");
  if (typeof value === "string") {
    budget.t += value.length;
    if (budget.t > 1_000_000) throw new Error("Payload text is too large");
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => scan(item, depth + 1, budget, reject));
  if (value === null || typeof value !== "object") return value;
  const proto = Object.getPrototypeOf(value);
  const out: Record<string, unknown> | null = proto === Object.prototype || proto === null ? {} : null;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (isForbiddenKey(key)) {
      if (reject) throw new Error(`Forbidden object key: ${key}`);
      continue;
    }
    const next = scan(item, depth + 1, budget, reject);
    if (out !== null) out[key] = next;
  }
  return out ?? value;
}

function reason(error: unknown): string {
  return error instanceof Error ? error.message : "Invalid payload";
}

/**
 * Describe what is wrong with a payload, or `null` when it is acceptable.
 *
 * `rejectKeys` makes prototype pollution keys an error instead of silently
 * dropping them, which is what a strict MCP schema wants.
 */
export function payloadProblem(value: unknown, rejectKeys = false): string | null {
  try {
    scan(value, 0, { n: 0, t: 0 }, rejectKeys);
    return null;
  } catch (error) {
    return reason(error);
  }
}

/**
 * Validate a JSON payload and drop every prototype pollution key.
 *
 * Throws when the payload is oversized or nested too deeply, so a hostile
 * body cannot exhaust the stack of a downstream consumer.
 */
export function sanitizePayload(value: unknown): unknown {
  try {
    return scan(value, 0, { n: 0, t: 0 }, false);
  } catch (error) {
    throw new Error(reason(error));
  }
}

/** Mask credentials so an error message can never leak a token. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRETS) {
    out = out.replace(pattern, (_match: string, prefix: string) => `${prefix}[redacted]`);
  }
  return out;
}
