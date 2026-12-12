/**
 * MCP tool configurations of the events resource.
 */
import { z } from "zod";
import type { CalendarClient } from "./engine";
import { defineTool, type McpTool } from "./mcp";
import {
  alwaysIncludeEmailSchema,
  calendarIdSchema,
  commonShape,
  conferenceDataVersionSchema,
  eventIdSchema,
  eventTypesSchema,
  extendedPropertySchema,
  maxAttendeesSchema,
  maxResultsSchema,
  pageTokenSchema,
  safeText,
  sendNotificationsSchema,
  sendUpdatesSchema,
  supportsAttachmentsSchema,
  syncTokenSchema,
  timeBoundSchema,
  timeZoneSchema,
  MAX_ID_LENGTH,
  MAX_TEXT_LENGTH,
} from "./mcp-schemas";
import { channelBodySchema, eventBodySchema } from "./mcp-bodies";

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

/** Tool configurations for the events resource. */
export function eventsTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "events_list",
      description: "Returns the events of a calendar, with filtering, paging and sync support.",
      method: "GET",
      path: "/calendars/{calendarId}/events",
      operationId: "eventsList",
      inputSchema: z.object({ ...eventsListShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk) => sdk.eventsList(input.calendarId, input),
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
      run: async (input, sdk) => sdk.eventsInsert(input.calendarId, input.event ?? {}, input),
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
      run: async (input, sdk) => sdk.eventsImport(input.calendarId, input.event ?? {}, input),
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
      run: async (input, sdk) => sdk.eventsQuickAdd(input.calendarId, input),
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
      run: async (input, sdk) => sdk.eventsWatch(input.calendarId, input.channel ?? {}, input),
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
      run: async (input, sdk) => sdk.eventsDelete(input.calendarId, input.eventId, input),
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
      run: async (input, sdk) => sdk.eventsGet(input.calendarId, input.eventId, input),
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
      run: async (input, sdk) => sdk.eventsPatch(input.calendarId, input.eventId, input.event ?? {}, input),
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
      run: async (input, sdk) => sdk.eventsUpdate(input.calendarId, input.eventId, input.event ?? {}, input),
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
      run: async (input, sdk) => sdk.eventsInstances(input.calendarId, input.eventId, input),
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
      run: async (input, sdk) => sdk.eventsMove(input.calendarId, input.eventId, input),
    }),
  ];
}
