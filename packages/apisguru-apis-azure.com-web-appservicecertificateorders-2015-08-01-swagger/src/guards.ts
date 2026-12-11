/**
 * Shared defensive helpers used by the SDK client and the MCP server.
 *
 * They neutralise hostile input: prototype pollution, unbounded nesting and
 * secret leakage through error messages.
 */

/** Maximum supported JSON nesting depth for untrusted payloads. */
export const MAX_JSON_DEPTH = 32;

/** Keys that can mutate object prototypes when merged into plain objects. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Deep-copies a JSON value while dropping prototype-polluting keys.
 *
 * Always returns a fresh structure built from `{}` literals, so an attacker
 * supplied `__proto__` own-property can never reach `Object.prototype`.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeJsonValue(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Budgets enforced while walking an MCP tool input. */
const MAX_INPUT_NODES = 5_000;
const MAX_INPUT_CHARS = 200_000;

interface InputBudget {
  nodes: number;
  chars: number;
}

function walkInput(value: unknown, depth: number, budget: InputBudget): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new Error("Input too large");
  }
  if (typeof value === "string") {
    budget.chars += value.length;
    if (budget.chars > MAX_INPUT_CHARS) {
      throw new Error("Input too large");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      walkInput(entry, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const entry of Object.values(value)) {
      walkInput(entry, depth + 1, budget);
    }
  }
}

/** Throws when an untrusted MCP input is too deep, too wide or too large. */
export function assertSafeInput(input: unknown): void {
  walkInput(input, 0, { nodes: 0, chars: 0 });
}

/** Removes a secret and bearer credentials from free-form error text. */
export function redactSecret(text: string, secret: string | undefined): string {
  let clean = text;
  if (secret !== undefined && secret.length >= 4) {
    clean = clean.split(secret).join("[REDACTED]");
  }
  return clean.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
}
