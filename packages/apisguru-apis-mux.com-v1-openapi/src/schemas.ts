/**
 * Zod schemas for untrusted MCP arguments.
 *
 * Every schema is strict and bounded: fixed maximum lengths, bounded array and
 * record sizes, no nested objects inside query values, and no backtracking-prone
 * patterns (all checks are simple character-class scans), so hostile input can
 * neither exhaust the stack nor trigger catastrophic regex behaviour.
 */
import { z } from "zod";
import { assertSafeBody, isPollutingKey } from "./guard";
import { MAX_ID_LENGTH, MAX_QUERY_KEYS, MAX_QUERY_VALUE_LENGTH } from "./limits";

/** Control characters (CR, LF, NUL, ...) that could split a header or path. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Identifier schema: bounded length, no control characters (so CRLF header or
 * path injection cannot ride along) and a linear-time check (no ReDoS).
 */
export const identifierSchema = (label: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(MAX_ID_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "identifier must not contain control characters" })
    .describe(label);

const scalarQueryValue = z.union([z.string().max(MAX_QUERY_VALUE_LENGTH), z.number(), z.boolean()]);

const queryValue = z
  .union([scalarQueryValue, z.array(scalarQueryValue).max(MAX_QUERY_KEYS)])
  .describe("Query string parameter value");

/** Bounded query record: at most {@link MAX_QUERY_KEYS} keys, no polluting names. */
export const querySchema = z
  .record(z.string().max(128), queryValue)
  .refine((value) => Object.keys(value).length <= MAX_QUERY_KEYS, { message: "too many query parameters" })
  .refine((value) => Object.keys(value).every((key) => !isPollutingKey(key)), {
    message: "prototype-polluting query parameter names are refused",
  })
  .optional()
  .describe("Query string parameters");

/**
 * Bounded JSON body: no cycles, no deep nesting, no polluting keys. Validated on
 * the raw input (before any key copy) so `__proto__` can never be absorbed into
 * a prototype during parsing.
 */
export const jsonBodySchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === undefined) return;
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must be a JSON object" });
      return;
    }
    try {
      assertSafeBody(value);
    } catch {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "body must be a bounded, non-cyclic JSON document without prototype-polluting keys",
      });
    }
  })
  .transform((value) => value as Record<string, unknown>)
  .describe("JSON request body forwarded verbatim to the API");
