/**
 * MCP tool configurations of the calendars and ACL resources.
 */
import { z } from "zod";
import type { CalendarClient } from "./engine";
import { defineTool, type McpTool } from "./mcp";
import {
  alwaysIncludeEmailSchema,
  calendarIdSchema,
  commonShape,
  maxResultsSchema,
  pageTokenSchema,
  ruleIdSchema,
  sendNotificationsSchema,
  syncTokenSchema,
  timeZoneSchema,
  maxAttendeesSchema,
} from "./mcp-schemas";
import { aclRuleBodySchema, calendarBodySchema, channelBodySchema } from "./mcp-bodies";

/** Tool configurations for the calendars and acl resources. */
export function calendarTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "calendars_insert",
      description: "Creates a secondary calendar (POST /calendars).",
      method: "POST",
      path: "/calendars",
      operationId: "calendarsInsert",
      inputSchema: z.object({ ...commonShape, calendar: calendarBodySchema.optional() }).strict(),
      run: async (input, sdk) => sdk.calendarsInsert(input.calendar ?? {}, input),
    }),
    defineTool(client, {
      name: "calendars_delete",
      description: "Deletes a secondary calendar; use calendars_clear for primary calendars.",
      method: "DELETE",
      path: "/calendars/{calendarId}",
      operationId: "calendarsDelete",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk) => sdk.calendarsDelete(input.calendarId, input),
    }),
    defineTool(client, {
      name: "calendars_get",
      description: "Returns metadata for a calendar (GET /calendars/{calendarId}).",
      method: "GET",
      path: "/calendars/{calendarId}",
      operationId: "calendarsGet",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk) => sdk.calendarsGet(input.calendarId, input),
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
      run: async (input, sdk) => sdk.calendarsPatch(input.calendarId, input.calendar ?? {}, input),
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
      run: async (input, sdk) => sdk.calendarsUpdate(input.calendarId, input.calendar ?? {}, input),
    }),
    defineTool(client, {
      name: "calendars_clear",
      description: "Clears a primary calendar, deleting all of its events (POST /calendars/{calendarId}/clear).",
      method: "POST",
      path: "/calendars/{calendarId}/clear",
      operationId: "calendarsClear",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk) => sdk.calendarsClear(input.calendarId, input),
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
      run: async (input, sdk) => sdk.aclList(input.calendarId, input),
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
      run: async (input, sdk) => sdk.aclInsert(input.calendarId, input.aclRule ?? {}, input),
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
      run: async (input, sdk) => sdk.aclWatch(input.calendarId, input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "acl_delete",
      description: "Deletes an access control rule (DELETE /calendars/{calendarId}/acl/{ruleId}).",
      method: "DELETE",
      path: "/calendars/{calendarId}/acl/{ruleId}",
      operationId: "aclDelete",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema, ruleId: ruleIdSchema }).strict(),
      run: async (input, sdk) => sdk.aclDelete(input.calendarId, input.ruleId, input),
    }),
    defineTool(client, {
      name: "acl_get",
      description: "Returns an access control rule (GET /calendars/{calendarId}/acl/{ruleId}).",
      method: "GET",
      path: "/calendars/{calendarId}/acl/{ruleId}",
      operationId: "aclGet",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema, ruleId: ruleIdSchema }).strict(),
      run: async (input, sdk) => sdk.aclGet(input.calendarId, input.ruleId, input),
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
      run: async (input, sdk) => sdk.aclPatch(input.calendarId, input.ruleId, input.aclRule ?? {}, input),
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
      run: async (input, sdk) => sdk.aclUpdate(input.calendarId, input.ruleId, input.aclRule ?? {}, input),
    }),
  ];
}

/** Query parameters shared by the event reads. */
export const eventReadShape = {
  alwaysIncludeEmail: alwaysIncludeEmailSchema,
  maxAttendees: maxAttendeesSchema,
  timeZone: timeZoneSchema,
};
