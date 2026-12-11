/**
 * Bounded Zod building blocks for the MCP layer.
 *
 * Every free-form value that reaches a tool schema is checked against hard
 * depth, key-count, key-name and string-length caps, so a hostile payload can
 * neither pollute `Object.prototype` nor burn CPU/memory through deep nesting
 * or oversized strings (ReDoS / denial-of-service).
 */
import { z } from "zod";

/** Maximum length of any single string accepted by a tool schema. */
export const MAX_STRING_LENGTH = 64 * 1024;

/** Maximum number of entries (object properties plus array items) in a payload. */
export const MAX_KEYS = 1_000;

/** Maximum nesting depth accepted in a payload. */
export const MAX_DEPTH = 16;

/** Matches `__proto__`, `prototype` and `constructor`, including dotted forms. */
const POLLUTION_KEY = /(?:^|[.[\]])(?:__proto__|prototype|constructor)(?:$|[.[\]])/i;

/** Raised when a payload exceeds a hard safety bound. */
export class PayloadLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PayloadLimitError";
  }
}

/** True when a property name could be used as a prototype-pollution gadget. */
export function isPollutionKey(key: string): boolean {
  return POLLUTION_KEY.test(key);
}

/**
 * True when an object carries a prototype that JSON can never produce. A
 * `__proto__` key parsed from JSON does not create an own property: it swaps
 * the prototype itself, so checking the prototype catches what a key scan
 * cannot.
 */
function hasInjectedPrototype(value: object): boolean {
  const proto = Object.getPrototypeOf(value) as object | null;
  return proto !== null && proto !== Object.prototype && proto !== Array.prototype;
}

/**
 * Walk a value and reject prototype-pollution keys or prototypes, excessive
 * depth, excessive entry counts and oversized strings. Depth is capped
 * explicitly so a cyclic or deeply nested object always terminates.
 */
export function assertSafePayload(
  value: unknown,
  depth = 0,
  budget: { entries: number } = { entries: MAX_KEYS }
): void {
  if (depth > MAX_DEPTH) {
    throw new PayloadLimitError(`Payload nested deeper than ${MAX_DEPTH} levels`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new PayloadLimitError(`String longer than ${MAX_STRING_LENGTH} characters`);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (hasInjectedPrototype(value)) {
    throw new PayloadLimitError("Injected object prototype rejected");
  }
  if (Array.isArray(value)) {
    budget.entries -= value.length;
    if (budget.entries < 0) {
      throw new PayloadLimitError(`Payload has more than ${MAX_KEYS} entries`);
    }
    for (const entry of value) {
      assertSafePayload(entry, depth + 1, budget);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    budget.entries -= 1;
    if (budget.entries < 0) {
      throw new PayloadLimitError(`Payload has more than ${MAX_KEYS} entries`);
    }
    if (isPollutionKey(key)) {
      throw new PayloadLimitError(`Prototype pollution key rejected: ${key.slice(0, 32)}`);
    }
    assertSafePayload(entry, depth + 1, budget);
  }
}

/** A string schema with a hard maximum length. */
export function boundedString(description?: string, max = MAX_STRING_LENGTH): z.ZodString {
  const schema = z.string().max(max);
  return description === undefined ? schema : schema.describe(description);
}

/** A raw-value guard that reports safety violations as Zod issues. */
const safetyGuard: z.ZodType<unknown> = z.unknown().superRefine((value, ctx) => {
  try {
    assertSafePayload(value);
  } catch (error) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: error instanceof Error ? error.message : "Unsafe payload",
    });
  }
});

/**
 * Any JSON value, validated against the hard safety bounds before a consumer
 * ever touches it.
 */
export const boundedUnknown: z.ZodType<unknown> = safetyGuard.describe(
  "Arbitrary JSON value bounded by depth, entry-count and string-length limits"
);

/** Output type of a record schema built from a value schema. */
export type SafeRecord<V extends z.ZodTypeAny> = Record<string, z.infer<V>>;

/**
 * A string-keyed record guarded on the raw input, so an injected prototype is
 * rejected before `z.record` can silently drop the offending key.
 */
export function safeRecord<V extends z.ZodTypeAny>(
  value: V,
  description?: string
): z.ZodType<SafeRecord<V>> {
  const pipeline = safetyGuard.pipe(z.record(value));
  const schema = pipeline as unknown as z.ZodType<SafeRecord<V>>;
  return description === undefined ? schema : schema.describe(description);
}
