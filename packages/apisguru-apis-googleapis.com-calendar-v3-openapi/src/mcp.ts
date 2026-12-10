import { z } from "zod";
import {
  ApiError,
  CalendarClient,
  type Acl,
  type AclRule,
  type Calendar,
  type CalendarList,
  type CalendarListEntry,
  type Channel,
  type Colors,
  type Event,
  type Events,
  type FreeBusyResponse,
  type Setting,
  type Settings,
} from "./client";
import { exceedsDepth, hasControlChars, isUnsafeKey, redactSecrets } from "./security";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Calendar API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Hard limit on the serialized size of one tool invocation. */
export const MAX_TOOL_INPUT_BYTES = 1_048_576;
/** Hard limit on the number of entries of a map-shaped tool input. */
export const MAX_TOOL_RECORD_KEYS = 256;
/** Hard limit on the number of items of an array-shaped tool input. */
export const MAX_TOOL_ARRAY_ITEMS = 256;

const SERVER_NAME = "apisguru-apis-googleapis.com-calendar-v3-openapi";
const SERVER_VERSION = "3.0.0";
const MAX_ID_LENGTH = 1024;
const MAX_TEXT_LENGTH = 8192;
const MAX_TOKEN_LENGTH = 4096;

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: redactSecrets(`${error.status}: ${error.message}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: redactSecrets(message) }], isError: true };
}

/** Configuration of one semantic tool, parameterised by its Zod schema. */
interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly run: (input: z.infer<Schema>, client: CalendarClient) => Promise<unknown>;
}

function serializedSize(input: unknown): number {
  try {
    return JSON.stringify(input)?.length ?? 0;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function defineTool<Schema extends z.ZodTypeAny>(client: CalendarClient, config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      if (exceedsDepth(input)) {
        return { content: [{ type: "text", text: "Invalid input: payload nesting too deep" }], isError: true };
      }
      if (serializedSize(input) > MAX_TOOL_INPUT_BYTES) {
        return { content: [{ type: "text", text: "Invalid input: payload exceeds size limit" }], isError: true };
      }
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => issue.message).join("; ");
        return { content: [{ type: "text", text: `Invalid input: ${issues}` }], isError: true };
      }
      try {
        return textResult(await config.run(parsed.data, client));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/**
 * Bounded string schema that refuses control characters (CRLF, NUL, ...).
 *
 * Every bound is a plain length check, so validation is linear in the input
 * size and cannot be driven into catastrophic backtracking.
 */
function safeText(options: { min?: number; max: number; description?: string }): z.ZodType<string> {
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
function boundedRecord(): z.ZodType<Record<string, string>> {
  const mapKey = safeText({ max: 256 }).refine((key) => !isUnsafeKey(key), {
    message: "forbidden property name",
  });
  return z
    .record(mapKey, safeText({ max: MAX_TEXT_LENGTH }))
    .refine((record) => Object.keys(record).length <= MAX_TOOL_RECORD_KEYS, {
      message: `at most ${MAX_TOOL_RECORD_KEYS} entries are allowed`,
    });
}

const calendarIdSchema = safeText({
  min: 1,
  max: MAX_ID_LENGTH,
  description: 'Calendar identifier; use "primary" for the authenticated user primary calendar',
});
const ruleIdSchema = safeText({ min: 1, max: MAX_ID_LENGTH, description: "Access control rule identifier" });
const eventIdSchema = safeText({ min: 1, max: MAX_ID_LENGTH, description: "Event identifier" });
const settingSchema = safeText({
  min: 1,
  max: MAX_ID_LENGTH,
  description: "Identifier of the user setting, e.g. timezone",
});
const pageTokenSchema = safeText({
  min: 1,
  max: MAX_TOKEN_LENGTH,
  description: "Token of the result page to return",
}).optional();
const syncTokenSchema = safeText({
  min: 1,
  max: MAX_TOKEN_LENGTH,
  description: "Incremental sync token taken from a previous nextSyncToken",
}).optional();
const maxResultsSchema = z.number().int().min(1).optional().describe("Maximum number of entries per page");
const sendNotificationsSchema = z
  .boolean()
  .optional()
  .describe("Deprecated: send notifications about the change; prefer sendUpdates");
const sendUpdatesSchema = z
  .enum(["all", "externalOnly", "none"])
  .optional()
  .describe("Guests who should receive notification e-mails");
const conferenceDataVersionSchema = z
  .number()
  .int()
  .min(0)
  .max(1)
  .optional()
  .describe("Conference data version supported by the client (0 or 1)");
const supportsAttachmentsSchema = z.boolean().optional().describe("Whether the client supports event attachments");
const maxAttendeesSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of attendees to include in the response");
const timeZoneSchema = safeText({ min: 1, max: 128, description: "IANA time zone used in the response" }).optional();
const alwaysIncludeEmailSchema = z
  .boolean()
  .optional()
  .describe("Deprecated and ignored: e-mail fields are always populated");
const eventTypesSchema = z
  .array(z.enum(["default", "focusTime", "outOfOffice", "workingLocation"]))
  .max(MAX_TOOL_ARRAY_ITEMS)
  .optional()
  .describe("Event types to return");
const extendedPropertySchema = z
  .array(safeText({ max: MAX_TEXT_LENGTH }))
  .max(MAX_TOOL_ARRAY_ITEMS)
  .optional()
  .describe("propertyName=value constraint; repeat to match all constraints");
const timeBoundSchema = safeText({
  min: 1,
  max: 64,
  description: "RFC3339 timestamp with a mandatory time zone offset",
}).optional();

const commonShape = {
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

const eventDateTimeSchema = z
  .object({
    date: safeText({ max: 64, description: "Date (yyyy-mm-dd) for an all-day event" }).optional(),
    dateTime: safeText({ max: 64, description: "RFC3339 date-time value" }).optional(),
    timeZone: safeText({ max: 128, description: "IANA time zone of the value" }).optional(),
  })
  .strict();

const reminderSchema = z
  .object({
    method: z.enum(["email", "popup"]).optional().describe("email or popup"),
    minutes: z.number().int().min(0).max(40320).optional(),
  })
  .strict();

const attendeeSchema = z
  .object({
    email: safeText({ max: 512 }).optional(),
    displayName: safeText({ max: 512 }).optional(),
    optional: z.boolean().optional(),
    responseStatus: z.enum(["needsAction", "declined", "tentative", "accepted"]).optional(),
    comment: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    additionalGuests: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

const calendarBodySchema = z
  .object({
    summary: safeText({ max: MAX_TEXT_LENGTH, description: "Title of the calendar" }).optional(),
    description: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    location: safeText({ max: MAX_TEXT_LENGTH }).optional(),
    timeZone: safeText({ max: 128, description: "IANA time zone of the calendar" }).optional(),
  })
  .strict();

const aclRuleBodySchema = z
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

const channelBodySchema = z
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

const eventBodySchema = z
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

const calendarListEntryBodySchema = z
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

const freeBusyBodySchema = z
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

const colorRgbFormatSchema = z
  .boolean()
  .optional()
  .describe("Write foregroundColor and backgroundColor instead of the index-based colorId");

const eventsListShape = {
  ...commonShape,
  alwaysIncludeEmail: alwaysIncludeEmailSchema,
  eventTypes: eventTypesSchema,
  iCalUID: safeText({ min: 1, max: MAX_ID_LENGTH, description: "iCalendar event identifier to search for" }).optional(),
  maxAttendees: maxAttendeesSchema,
  maxResults: maxResultsSchema,
  orderBy: z.enum(["startTime", "updated"]).optional().describe("Order of the returned events"),
  pageToken: pageTokenSchema,
  privateExtendedProperty: extendedPropertySchema,
  q: safeText({ max: MAX_TEXT_LENGTH, description: "Free text search terms" }).optional(),
  sharedExtendedProperty: extendedPropertySchema,
  showDeleted: z.boolean().optional().describe("Include deleted events (status cancelled)"),
  showHiddenInvitations: z.boolean().optional().describe("Include hidden invitations"),
  singleEvents: z.boolean().optional().describe("Expand recurring events into instances"),
  syncToken: syncTokenSchema,
  timeMax: timeBoundSchema,
  timeMin: timeBoundSchema,
  timeZone: timeZoneSchema,
  updatedMin: timeBoundSchema,
};

const eventsMutationShape = {
  ...commonShape,
  alwaysIncludeEmail: alwaysIncludeEmailSchema,
  conferenceDataVersion: conferenceDataVersionSchema,
  maxAttendees: maxAttendeesSchema,
  sendNotifications: sendNotificationsSchema,
  sendUpdates: sendUpdatesSchema,
  supportsAttachments: supportsAttachmentsSchema,
};

const calendarListShape = {
  ...commonShape,
  maxResults: maxResultsSchema,
  minAccessRole: z
    .enum(["freeBusyReader", "owner", "reader", "writer"])
    .optional()
    .describe("Minimum access role in the returned entries"),
  pageToken: pageTokenSchema,
  showDeleted: z.boolean().optional().describe("Include deleted calendar list entries"),
  showHidden: z.boolean().optional().describe("Include hidden entries"),
  syncToken: syncTokenSchema,
};

const settingsShape = {
  ...commonShape,
  maxResults: maxResultsSchema,
  pageToken: pageTokenSchema,
  syncToken: syncTokenSchema,
};

/** Tool configurations for the calendars and acl resources. */
function calendarTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "calendars_insert",
      description: "Creates a secondary calendar (POST /calendars).",
      method: "POST",
      path: "/calendars",
      operationId: "calendarsInsert",
      inputSchema: z.object({ ...commonShape, calendar: calendarBodySchema.optional() }).strict(),
      run: async (input, sdk): Promise<Calendar> => sdk.calendarsInsert(input.calendar ?? {}, input),
    }),
    defineTool(client, {
      name: "calendars_delete",
      description: "Deletes a secondary calendar; use calendars_clear for primary calendars.",
      method: "DELETE",
      path: "/calendars/{calendarId}",
      operationId: "calendarsDelete",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk): Promise<void> => sdk.calendarsDelete(input.calendarId, input),
    }),
    defineTool(client, {
      name: "calendars_get",
      description: "Returns metadata for a calendar (GET /calendars/{calendarId}).",
      method: "GET",
      path: "/calendars/{calendarId}",
      operationId: "calendarsGet",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk): Promise<Calendar> => sdk.calendarsGet(input.calendarId, input),
    }),
    defineTool(client, {
      name: "calendars_patch",
      description: "Updates calendar metadata using patch semantics (PATCH /calendars/{calendarId}).",
      method: "PATCH",
      path: "/calendars/{calendarId}",
      operationId: "calendarsPatch",
      inputSchema: z
        .object({ ...commonShape, calendarId: calendarIdSchema, calendar: calendarBodySchema.optional() })
        .strict(),
      run: async (input, sdk): Promise<Calendar> => sdk.calendarsPatch(input.calendarId, input.calendar ?? {}, input),
    }),
    defineTool(client, {
      name: "calendars_update",
      description: "Updates calendar metadata (PUT /calendars/{calendarId}).",
      method: "PUT",
      path: "/calendars/{calendarId}",
      operationId: "calendarsUpdate",
      inputSchema: z
        .object({ ...commonShape, calendarId: calendarIdSchema, calendar: calendarBodySchema.optional() })
        .strict(),
      run: async (input, sdk): Promise<Calendar> => sdk.calendarsUpdate(input.calendarId, input.calendar ?? {}, input),
    }),
    defineTool(client, {
      name: "calendars_clear",
      description: "Clears a primary calendar, deleting all of its events (POST /calendars/{calendarId}/clear).",
      method: "POST",
      path: "/calendars/{calendarId}/clear",
      operationId: "calendarsClear",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk): Promise<void> => sdk.calendarsClear(input.calendarId, input),
    }),
    defineTool(client, {
      name: "acl_list",
      description: "Returns the access control rules of a calendar (GET /calendars/{calendarId}/acl).",
      method: "GET",
      path: "/calendars/{calendarId}/acl",
      operationId: "aclList",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          maxResults: maxResultsSchema,
          pageToken: pageTokenSchema,
          showDeleted: z.boolean().optional().describe("Include deleted ACLs (role none)"),
          syncToken: syncTokenSchema,
        })
        .strict(),
      run: async (input, sdk): Promise<Acl> => sdk.aclList(input.calendarId, input),
    }),
    defineTool(client, {
      name: "acl_insert",
      description: "Creates an access control rule on a calendar (POST /calendars/{calendarId}/acl).",
      method: "POST",
      path: "/calendars/{calendarId}/acl",
      operationId: "aclInsert",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          sendNotifications: sendNotificationsSchema,
          aclRule: aclRuleBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<AclRule> => sdk.aclInsert(input.calendarId, input.aclRule ?? {}, input),
    }),
    defineTool(client, {
      name: "acl_watch",
      description: "Watch for changes to ACL resources (POST /calendars/{calendarId}/acl/watch).",
      method: "POST",
      path: "/calendars/{calendarId}/acl/watch",
      operationId: "aclWatch",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          maxResults: maxResultsSchema,
          pageToken: pageTokenSchema,
          showDeleted: z.boolean().optional().describe("Include deleted ACLs (role none)"),
          syncToken: syncTokenSchema,
          channel: channelBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<Channel> => sdk.aclWatch(input.calendarId, input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "acl_delete",
      description: "Deletes an access control rule (DELETE /calendars/{calendarId}/acl/{ruleId}).",
      method: "DELETE",
      path: "/calendars/{calendarId}/acl/{ruleId}",
      operationId: "aclDelete",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema, ruleId: ruleIdSchema }).strict(),
      run: async (input, sdk): Promise<void> => sdk.aclDelete(input.calendarId, input.ruleId, input),
    }),
    defineTool(client, {
      name: "acl_get",
      description: "Returns an access control rule (GET /calendars/{calendarId}/acl/{ruleId}).",
      method: "GET",
      path: "/calendars/{calendarId}/acl/{ruleId}",
      operationId: "aclGet",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema, ruleId: ruleIdSchema }).strict(),
      run: async (input, sdk): Promise<AclRule> => sdk.aclGet(input.calendarId, input.ruleId, input),
    }),
    defineTool(client, {
      name: "acl_patch",
      description: "Updates an access control rule with patch semantics (PATCH /calendars/{calendarId}/acl/{ruleId}).",
      method: "PATCH",
      path: "/calendars/{calendarId}/acl/{ruleId}",
      operationId: "aclPatch",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          ruleId: ruleIdSchema,
          sendNotifications: sendNotificationsSchema,
          aclRule: aclRuleBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<AclRule> =>
        sdk.aclPatch(input.calendarId, input.ruleId, input.aclRule ?? {}, input),
    }),
    defineTool(client, {
      name: "acl_update",
      description: "Updates an access control rule (PUT /calendars/{calendarId}/acl/{ruleId}).",
      method: "PUT",
      path: "/calendars/{calendarId}/acl/{ruleId}",
      operationId: "aclUpdate",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          ruleId: ruleIdSchema,
          sendNotifications: sendNotificationsSchema,
          aclRule: aclRuleBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<AclRule> =>
        sdk.aclUpdate(input.calendarId, input.ruleId, input.aclRule ?? {}, input),
    }),
  ];
}

/** Tool configurations for the events resource. */
function eventsTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "events_list",
      description: "Returns the events of a calendar, with filtering, paging and sync support.",
      method: "GET",
      path: "/calendars/{calendarId}/events",
      operationId: "eventsList",
      inputSchema: z.object({ ...eventsListShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk): Promise<Events> => sdk.eventsList(input.calendarId, input),
    }),
    defineTool(client, {
      name: "events_insert",
      description: "Creates an event on a calendar (POST /calendars/{calendarId}/events).",
      method: "POST",
      path: "/calendars/{calendarId}/events",
      operationId: "eventsInsert",
      inputSchema: z
        .object({
          ...eventsMutationShape,
          calendarId: calendarIdSchema,
          event: eventBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<Event> => sdk.eventsInsert(input.calendarId, input.event ?? {}, input),
    }),
    defineTool(client, {
      name: "events_import",
      description: "Imports a private copy of an existing event (POST /calendars/{calendarId}/events/import).",
      method: "POST",
      path: "/calendars/{calendarId}/events/import",
      operationId: "eventsImport",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          conferenceDataVersion: conferenceDataVersionSchema,
          supportsAttachments: supportsAttachmentsSchema,
          event: eventBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<Event> => sdk.eventsImport(input.calendarId, input.event ?? {}, input),
    }),
    defineTool(client, {
      name: "events_quick_add",
      description: "Creates an event from a simple text string (POST /calendars/{calendarId}/events/quickAdd).",
      method: "POST",
      path: "/calendars/{calendarId}/events/quickAdd",
      operationId: "eventsQuickAdd",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          text: safeText({ min: 1, max: MAX_TEXT_LENGTH, description: "Text describing the event to create" }),
          sendNotifications: sendNotificationsSchema,
          sendUpdates: sendUpdatesSchema,
        })
        .strict(),
      run: async (input, sdk): Promise<Event> => sdk.eventsQuickAdd(input.calendarId, input),
    }),
    defineTool(client, {
      name: "events_watch",
      description: "Watch for changes to Events resources (POST /calendars/{calendarId}/events/watch).",
      method: "POST",
      path: "/calendars/{calendarId}/events/watch",
      operationId: "eventsWatch",
      inputSchema: z
        .object({ ...eventsListShape, calendarId: calendarIdSchema, channel: channelBodySchema.optional() })
        .strict(),
      run: async (input, sdk): Promise<Channel> => sdk.eventsWatch(input.calendarId, input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "events_delete",
      description: "Deletes an event (DELETE /calendars/{calendarId}/events/{eventId}).",
      method: "DELETE",
      path: "/calendars/{calendarId}/events/{eventId}",
      operationId: "eventsDelete",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          eventId: eventIdSchema,
          sendNotifications: sendNotificationsSchema,
          sendUpdates: sendUpdatesSchema,
        })
        .strict(),
      run: async (input, sdk): Promise<void> => sdk.eventsDelete(input.calendarId, input.eventId, input),
    }),
    defineTool(client, {
      name: "events_get",
      description: "Returns an event by its Google Calendar identifier.",
      method: "GET",
      path: "/calendars/{calendarId}/events/{eventId}",
      operationId: "eventsGet",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          eventId: eventIdSchema,
          alwaysIncludeEmail: alwaysIncludeEmailSchema,
          maxAttendees: maxAttendeesSchema,
          timeZone: timeZoneSchema,
        })
        .strict(),
      run: async (input, sdk): Promise<Event> => sdk.eventsGet(input.calendarId, input.eventId, input),
    }),
    defineTool(client, {
      name: "events_patch",
      description: "Updates an event using patch semantics (PATCH /calendars/{calendarId}/events/{eventId}).",
      method: "PATCH",
      path: "/calendars/{calendarId}/events/{eventId}",
      operationId: "eventsPatch",
      inputSchema: z
        .object({
          ...eventsMutationShape,
          calendarId: calendarIdSchema,
          eventId: eventIdSchema,
          event: eventBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<Event> =>
        sdk.eventsPatch(input.calendarId, input.eventId, input.event ?? {}, input),
    }),
    defineTool(client, {
      name: "events_update",
      description: "Updates an event (PUT /calendars/{calendarId}/events/{eventId}).",
      method: "PUT",
      path: "/calendars/{calendarId}/events/{eventId}",
      operationId: "eventsUpdate",
      inputSchema: z
        .object({
          ...eventsMutationShape,
          calendarId: calendarIdSchema,
          eventId: eventIdSchema,
          event: eventBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<Event> =>
        sdk.eventsUpdate(input.calendarId, input.eventId, input.event ?? {}, input),
    }),
    defineTool(client, {
      name: "events_instances",
      description: "Returns the instances of a recurring event.",
      method: "GET",
      path: "/calendars/{calendarId}/events/{eventId}/instances",
      operationId: "eventsInstances",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          eventId: eventIdSchema,
          alwaysIncludeEmail: alwaysIncludeEmailSchema,
          maxAttendees: maxAttendeesSchema,
          maxResults: maxResultsSchema,
          originalStart: safeText({ min: 1, max: 64, description: "Original start time of the instance" }).optional(),
          pageToken: pageTokenSchema,
          showDeleted: z.boolean().optional().describe("Include deleted instances"),
          timeMax: timeBoundSchema,
          timeMin: timeBoundSchema,
          timeZone: timeZoneSchema,
        })
        .strict(),
      run: async (input, sdk): Promise<Events> => sdk.eventsInstances(input.calendarId, input.eventId, input),
    }),
    defineTool(client, {
      name: "events_move",
      description: "Moves an event to another calendar (POST /calendars/{calendarId}/events/{eventId}/move).",
      method: "POST",
      path: "/calendars/{calendarId}/events/{eventId}/move",
      operationId: "eventsMove",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          eventId: eventIdSchema,
          destination: safeText({ min: 1, max: MAX_ID_LENGTH, description: "Identifier of the target calendar" }),
          sendNotifications: sendNotificationsSchema,
          sendUpdates: sendUpdatesSchema,
        })
        .strict(),
      run: async (input, sdk): Promise<Event> => sdk.eventsMove(input.calendarId, input.eventId, input),
    }),
  ];
}

/** Tool configurations for channels, colors and freeBusy. */
function miscTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "channels_stop",
      description: "Stops watching resources through a notification channel (POST /channels/stop).",
      method: "POST",
      path: "/channels/stop",
      operationId: "channelsStop",
      inputSchema: z.object({ ...commonShape, channel: channelBodySchema.optional() }).strict(),
      run: async (input, sdk): Promise<void> => sdk.channelsStop(input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "colors_get",
      description: "Returns the colour definitions available for calendars and events (GET /colors).",
      method: "GET",
      path: "/colors",
      operationId: "colorsGet",
      inputSchema: z.object({ ...commonShape }).strict(),
      run: async (input, sdk): Promise<Colors> => sdk.colorsGet(input),
    }),
    defineTool(client, {
      name: "freebusy_query",
      description: "Returns free/busy information for a set of calendars (POST /freeBusy).",
      method: "POST",
      path: "/freeBusy",
      operationId: "freebusyQuery",
      inputSchema: z.object({ ...commonShape, freeBusyRequest: freeBusyBodySchema.optional() }).strict(),
      run: async (input, sdk): Promise<FreeBusyResponse> => sdk.freebusyQuery(input.freeBusyRequest ?? {}, input),
    }),
  ];
}

/** Tool configurations for calendarList and settings. */
function userTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "calendar_list_list",
      description: "Returns the calendars on the authenticated user's calendar list.",
      method: "GET",
      path: "/users/me/calendarList",
      operationId: "calendarListList",
      inputSchema: z.object({ ...calendarListShape }).strict(),
      run: async (input, sdk): Promise<CalendarList> => sdk.calendarListList(input),
    }),
    defineTool(client, {
      name: "calendar_list_insert",
      description: "Inserts an existing calendar into the user's calendar list.",
      method: "POST",
      path: "/users/me/calendarList",
      operationId: "calendarListInsert",
      inputSchema: z
        .object({
          ...commonShape,
          colorRgbFormat: colorRgbFormatSchema,
          calendarListEntry: calendarListEntryBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<CalendarListEntry> =>
        sdk.calendarListInsert(input.calendarListEntry ?? {}, input),
    }),
    defineTool(client, {
      name: "calendar_list_watch",
      description: "Watch for changes to CalendarList resources (POST /users/me/calendarList/watch).",
      method: "POST",
      path: "/users/me/calendarList/watch",
      operationId: "calendarListWatch",
      inputSchema: z.object({ ...calendarListShape, channel: channelBodySchema.optional() }).strict(),
      run: async (input, sdk): Promise<Channel> => sdk.calendarListWatch(input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "calendar_list_delete",
      description: "Removes a calendar from the user's calendar list (DELETE /users/me/calendarList/{calendarId}).",
      method: "DELETE",
      path: "/users/me/calendarList/{calendarId}",
      operationId: "calendarListDelete",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk): Promise<void> => sdk.calendarListDelete(input.calendarId, input),
    }),
    defineTool(client, {
      name: "calendar_list_get",
      description: "Returns a calendar from the user's calendar list (GET /users/me/calendarList/{calendarId}).",
      method: "GET",
      path: "/users/me/calendarList/{calendarId}",
      operationId: "calendarListGet",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk): Promise<CalendarListEntry> => sdk.calendarListGet(input.calendarId, input),
    }),
    defineTool(client, {
      name: "calendar_list_patch",
      description: "Updates a calendar list entry using patch semantics (PATCH /users/me/calendarList/{calendarId}).",
      method: "PATCH",
      path: "/users/me/calendarList/{calendarId}",
      operationId: "calendarListPatch",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          colorRgbFormat: colorRgbFormatSchema,
          calendarListEntry: calendarListEntryBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<CalendarListEntry> =>
        sdk.calendarListPatch(input.calendarId, input.calendarListEntry ?? {}, input),
    }),
    defineTool(client, {
      name: "calendar_list_update",
      description: "Updates a calendar list entry (PUT /users/me/calendarList/{calendarId}).",
      method: "PUT",
      path: "/users/me/calendarList/{calendarId}",
      operationId: "calendarListUpdate",
      inputSchema: z
        .object({
          ...commonShape,
          calendarId: calendarIdSchema,
          colorRgbFormat: colorRgbFormatSchema,
          calendarListEntry: calendarListEntryBodySchema.optional(),
        })
        .strict(),
      run: async (input, sdk): Promise<CalendarListEntry> =>
        sdk.calendarListUpdate(input.calendarId, input.calendarListEntry ?? {}, input),
    }),
    defineTool(client, {
      name: "settings_list",
      description: "Returns all user settings of the authenticated user (GET /users/me/settings).",
      method: "GET",
      path: "/users/me/settings",
      operationId: "settingsList",
      inputSchema: z.object({ ...settingsShape }).strict(),
      run: async (input, sdk): Promise<Settings> => sdk.settingsList(input),
    }),
    defineTool(client, {
      name: "settings_watch",
      description: "Watch for changes to Settings resources (POST /users/me/settings/watch).",
      method: "POST",
      path: "/users/me/settings/watch",
      operationId: "settingsWatch",
      inputSchema: z.object({ ...settingsShape, channel: channelBodySchema.optional() }).strict(),
      run: async (input, sdk): Promise<Channel> => sdk.settingsWatch(input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "settings_get",
      description: "Returns a single user setting (GET /users/me/settings/{setting}).",
      method: "GET",
      path: "/users/me/settings/{setting}",
      operationId: "settingsGet",
      inputSchema: z.object({ ...commonShape, setting: settingSchema }).strict(),
      run: async (input, sdk): Promise<Setting> => sdk.settingsGet(input.setting, input),
    }),
  ];
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of operations). */
export function createMcpTools(client: CalendarClient): readonly McpTool[] {
  return [...calendarTools(client), ...eventsTools(client), ...miscTools(client), ...userTools(client)];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CalendarClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CalendarClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CalendarClient());
