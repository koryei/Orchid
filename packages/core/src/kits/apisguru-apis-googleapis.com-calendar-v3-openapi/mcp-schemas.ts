/**
 * Zod input schemas of every Google Calendar MCP tool.
 *
 * Every bound is a plain length check, so validation is linear in the input
 * size and cannot be driven into catastrophic backtracking.
 */
import { z } from "zod";
import { hasControlChars, isUnsafeKey } from "./security";

/** Hard limit on the number of entries of a map-shaped tool input. */
export const MAX_TOOL_RECORD_KEYS = 256;
/** Hard limit on the number of items of an array-shaped tool input. */
export const MAX_TOOL_ARRAY_ITEMS = 256;
/** Maximum length of an identifier accepted by a tool. */
export const MAX_ID_LENGTH = 1024;
/** Maximum length of a free text field accepted by a tool. */
export const MAX_TEXT_LENGTH = 8192;
/** Maximum length of an OAuth or sync token. */
export const MAX_TOKEN_LENGTH = 4096;

/**
 * Bounded string schema that refuses control characters (CRLF, NUL, ...).
 */
export function safeText(options: { min?: number; max: number; description?: string }): z.ZodType<string> {
  let base = z.string().max(options.max);
  if (options.min !== undefined) {
    base = base.min(options.min);
  }
  let schema: z.ZodType<string> = base.refine((value) => !hasControlChars(value), {
    message: "must not contain control characters",
  });
  if (options.description !== undefined) {
    schema = schema.describe(options.description);
  }
  return schema;
}

/** Bounded map schema rejecting prototype-polluting keys and oversized maps. */
export function boundedRecord(): z.ZodType<Record<string, string>> {
  const mapKey = safeText({ max: 256 }).refine((key) => !isUnsafeKey(key), {
    message: "forbidden property name",
  });
  return z
    .record(mapKey, safeText({ max: MAX_TEXT_LENGTH }))
    .refine((record) => Object.keys(record).length <= MAX_TOOL_RECORD_KEYS, {
      message: `at most ${MAX_TOOL_RECORD_KEYS} entries are allowed`,
    });
}

/** Calendar identifier path parameter. */
export const calendarIdSchema = safeText({
  min: 1,
  max: MAX_ID_LENGTH,
  description: 'Calendar identifier; use "primary" for the authenticated user primary calendar',
});

/** Access control rule identifier path parameter. */
export const ruleIdSchema = safeText({ min: 1, max: MAX_ID_LENGTH, description: "Access control rule identifier" });

/** Event identifier path parameter. */
export const eventIdSchema = safeText({ min: 1, max: MAX_ID_LENGTH, description: "Event identifier" });

/** Setting identifier path parameter. */
export const settingSchema = safeText({
  min: 1,
  max: MAX_ID_LENGTH,
  description: "Identifier of the user setting, e.g. timezone",
});

/** Optional page token query parameter. */
export const pageTokenSchema = safeText({
  min: 1,
  max: MAX_TOKEN_LENGTH,
  description: "Token of the result page to return",
}).optional();

/** Optional incremental sync token query parameter. */
export const syncTokenSchema = safeText({
  min: 1,
  max: MAX_TOKEN_LENGTH,
  description: "Incremental sync token taken from a previous nextSyncToken",
}).optional();

/** Optional page size query parameter. */
export const maxResultsSchema = z.number().int().min(1).optional().describe("Maximum number of entries per page");

/** Deprecated notification flag. */
export const sendNotificationsSchema = z
  .boolean()
  .optional()
  .describe("Deprecated: send notifications about the change; prefer sendUpdates");

/** Guest notification mode. */
export const sendUpdatesSchema = z
  .enum(["all", "externalOnly", "none"])
  .optional()
  .describe("Guests who should receive notification e-mails");

/** Conference data version (0 or 1). */
export const conferenceDataVersionSchema = z
  .number()
  .int()
  .min(0)
  .max(1)
  .optional()
  .describe("Conference data version supported by the client (0 or 1)");

/** Attachment support flag. */
export const supportsAttachmentsSchema = z
  .boolean()
  .optional()
  .describe("Whether the client supports event attachments");

/** Maximum attendee count. */
export const maxAttendeesSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of attendees to include in the response");

/** Response time zone. */
export const timeZoneSchema = safeText({
  min: 1,
  max: 128,
  description: "IANA time zone used in the response",
}).optional();

/** Deprecated attendee e-mail flag. */
export const alwaysIncludeEmailSchema = z
  .boolean()
  .optional()
  .describe("Deprecated and ignored: e-mail fields are always populated");

/** Event type filter. */
export const eventTypesSchema = z
  .array(z.enum(["default", "focusTime", "outOfOffice", "workingLocation"]))
  .max(MAX_TOOL_ARRAY_ITEMS)
  .optional()
  .describe("Event types to return");

/** Extended property constraint. */
export const extendedPropertySchema = z
  .array(safeText({ max: MAX_TEXT_LENGTH }))
  .max(MAX_TOOL_ARRAY_ITEMS)
  .optional()
  .describe("propertyName=value constraint; repeat to match all constraints");

/** RFC3339 time bound. */
export const timeBoundSchema = safeText({
  min: 1,
  max: 64,
  description: "RFC3339 timestamp with a mandatory time zone offset",
}).optional();

/** Query parameters accepted by every operation. */
export const commonShape = {
  alt: z.enum(["json"]).optional().describe("Data format for the response"),
  fields: safeText({
    max: MAX_TEXT_LENGTH,
    description: "Selector specifying which fields to include in a partial response",
  }).optional(),
  key: safeText({ min: 1, max: 512, description: "API key identifying the project" }).optional(),
  oauthToken: safeText({
    min: 1,
    max: MAX_TOKEN_LENGTH,
    description: "OAuth 2.0 token for the current user (oauth_token)",
  }).optional(),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: safeText({ max: 40, description: "Opaque user identifier for quota purposes (max 40 chars)" }).optional(),
  userIp: safeText({ min: 1, max: 64, description: "Deprecated: use quotaUser instead" }).optional(),
};
