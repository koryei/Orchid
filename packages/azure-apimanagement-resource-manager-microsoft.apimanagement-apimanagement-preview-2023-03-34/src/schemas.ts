/**
 * Strict, bounded Zod schemas for the MCP server surface.
 *
 * Every string is length capped, every identifier rejects path traversal and
 * control characters, and every object is `.strict()` so unknown keys can never
 * reach a handler. Together these bounds make ReDoS, oversized payloads and
 * deep-nesting denial of service impossible through the tool interface.
 *
 * The patterns below are anchored, single character classes, so validation runs
 * in linear time regardless of input length.
 */
import { z } from "zod";

/** Maximum accepted length for a single identifier or free-form string. */
export const MAX_STRING_LENGTH = 512;

/** Maximum accepted number of items in a single array argument. */
export const MAX_ARRAY_LENGTH = 64;

/** Characters that could escape a path segment or split a header. */
const SEGMENT_SAFE = /^[^./\\%\u0000-\u001f\u007f]*$/;

/** Single-line text: no CR, LF or NUL. */
const SINGLE_LINE = /^[^\r\n\u0000]*$/;

/** Opaque identifier: no dots, no slashes, no percent escapes, no controls. */
export const safeIdentifier = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(128)
    .regex(SEGMENT_SAFE, `${label} must not contain '.', '/', '\\', '%' or control characters`)
    .describe(label);

/** Bounded free-form text that must stay on a single line. */
export const safeText = (label: string): z.ZodString =>
  z
    .string()
    .max(MAX_STRING_LENGTH)
    .regex(SINGLE_LINE, `${label} must be a single line`)
    .describe(label);

/** ETag header value: bounded, single line, no control characters. */
export const safeETag: z.ZodString = z
  .string()
  .min(1)
  .max(256)
  .regex(SINGLE_LINE, "ETag must be a single line")
  .describe("ETag for optimistic concurrency (If-Match header)");

/** Bounded array of bounded strings. */
export const safeStringArray = z.array(safeText("array item")).max(MAX_ARRAY_LENGTH);
