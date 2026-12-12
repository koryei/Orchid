/**
 * Zod body schemas of the Google Calendar MCP tools: the JSON request bodies
 * accepted by the mutation operations.
 */
import { z } from "zod";
import { boundedRecord, safeText, MAX_ID_LENGTH, MAX_TEXT_LENGTH, MAX_TOKEN_LENGTH, MAX_TOOL_ARRAY_ITEMS } from "./mcp-schemas";

/** Start/end descriptor of an event. */
export const eventDateTimeSchema = z
  .object({
    date: safeText({ max: 64, description: "Date (yyyy-mm-dd) for an all-day event" }).optional(),
    dateTime: safeText({ max: 64, description: "RFC3339 date-time value" }).optional(),
    timeZone: safeText({ max: 128, description: "IANA time zone of the value" }).optional(),
  })
  .strict();

/** One reminder of an event. */
export const reminderSchema = z
  .object({
    method: z.enum(["email", "popup"]).optional().describe("email or popup"),
    minutes: z.number().int().min(0).max(40320).optional(),
  })
  .strict();

/** One attendee of an event. */
export const attendeeSchema = z
  .object({
    email: safeText({ max: 512 }).optional(),
    displayName: safeText({ max: 512 }).optional(),
    optional: z.boolean().optional(),
    responseStatus: z.enum(["needsAction", "declined", "tentative", "accepted"]).optional(),
    comment: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    additionalGuests: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

/** Body of the calendar insert/patch/update operations. */
export const calendarBodySchema = z
  .object({
    summary: safeText({ max: MAX_TEXT_LENGTH, description: "Title of the calendar" }).optional(),
    description: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    location: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    timeZone: safeText({ max: 128, description: "IANA time zone of the calendar" }).optional(),
  })
  .strict();

/** Body of the ACL insert/patch/update operations. */
export const aclRuleBodySchema = z
  .object({
    role: z
      .enum(["none", "freeBusyReader", "reader", "writer", "owner"])
      .optional()
      .describe("Permission granted to the scope"),
    scope: z
      .object({
        type: z.enum(["default", "user", "group", "domain"]).optional().describe("Kind of the scope"),
        value: safeText({
          max: 512,
          description: "E-mail address of the user or group, or a domain name",
        }).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

/** Body of the notification channel operations. */
export const channelBodySchema = z
  .object({
    id: safeText({ max: 256, description: "UUID or similar unique string identifying the channel" }).optional(),
    type: z.enum(["web_hook", "webhook"]).optional().describe("Delivery mechanism"),
    address: safeText({ max: 2048, description: "Address where notifications are delivered" }).optional(),
    token: safeText({ max: MAX_TOKEN_LENGTH, description: "Arbitrary string echoed with each notification" }).optional(),
    params: boundedRecord().optional(),
    payload: z.boolean().optional().describe("Whether a payload is wanted"),
    expiration: safeText({
      max: 32,
      description: "Channel expiration as a Unix timestamp in milliseconds",
    }).optional(),
  })
  .strict();

/** Body of the event insert/patch/update/import operations. */
export const eventBodySchema = z
  .object({
    id: safeText({ max: MAX_ID_LENGTH }).optional(),
    status: z.enum(["confirmed", "tentative", "cancelled"]).optional(),
    summary: safeText({ max: MAX_TEXT_LENGTH, description: "Title of the event" }).optional(),
    description: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    location: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    colorId: safeText({ max: 16 }).optional(),
    iCalUID: safeText({
      max: MAX_ID_LENGTH,
      description: "RFC5545 unique identifier, required when importing",
    }).optional(),
    start: eventDateTimeSchema.optional(),
    end: eventDateTimeSchema.optional(),
    recurrence: z
      .array(safeText({ max: 2048 }))
      .max(MAX_TOOL_ARRAY_ITEMS)
      .optional()
      .describe("RRULE, EXRULE, RDATE and EXDATE lines"),
    attendees: z.array(attendeeSchema).max(MAX_TOOL_ARRAY_ITEMS).optional(),
    reminders: z
      .object({
        useDefault: z.boolean().optional(),
        overrides: z.array(reminderSchema).max(MAX_TOOL_ARRAY_ITEMS).optional(),
      })
      .strict()
      .optional(),
    extendedProperties: z
      .object({
        private: boundedRecord().optional(),
        shared: boundedRecord().optional(),
      })
      .strict()
      .optional(),
    eventType: z.enum(["default", "outOfOffice", "focusTime", "workingLocation"]).optional(),
  })
  .strict();

/** Body of the calendar list insert/patch/update operations. */
export const calendarListEntryBodySchema = z
  .object({
    id: safeText({ max: MAX_ID_LENGTH, description: "Identifier of the calendar" }).optional(),
    summaryOverride: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    colorId: safeText({ max: 16 }).optional(),
    backgroundColor: safeText({ max: 32 }).optional(),
    foregroundColor: safeText({ max: 32 }).optional(),
    hidden: z.boolean().optional(),
    selected: z.boolean().optional(),
    defaultReminders: z.array(reminderSchema).max(MAX_TOOL_ARRAY_ITEMS).optional(),
  })
  .strict();

/** Body of the free/busy query operation. */
export const freeBusyBodySchema = z
  .object({
    timeMin: safeText({ max: 64, description: "Start of the queried interval (RFC3339)" }).optional(),
    timeMax: safeText({ max: 64, description: "End of the queried interval (RFC3339)" }).optional(),
    timeZone: safeText({ max: 128, description: "Time zone used in the response, default UTC" }).optional(),
    groupExpansionMax: z.number().int().min(1).max(100).optional(),
    calendarExpansionMax: z.number().int().min(1).max(50).optional(),
    items: z
      .array(z.object({ id: safeText({ max: MAX_ID_LENGTH }).optional() }).strict())
      .max(MAX_TOOL_ARRAY_ITEMS)
      .optional()
      .describe("Calendars and groups to query"),
  })
  .strict();

/** Colour format flag of the calendar list writes. */
export const colorRgbFormatSchema = z
  .boolean()
  .optional()
  .describe("Write foregroundColor and backgroundColor instead of the index-based colorId");
