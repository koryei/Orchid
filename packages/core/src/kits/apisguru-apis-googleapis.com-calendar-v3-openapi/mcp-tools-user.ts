/**
 * MCP tool configurations of the calendarList and settings resources.
 */
import { z } from "zod";
import type { CalendarClient } from "./engine";
import { defineTool, type McpTool } from "./mcp";
import {
  calendarIdSchema,
  commonShape,
  maxResultsSchema,
  pageTokenSchema,
  settingSchema,
  syncTokenSchema,
} from "./mcp-schemas";
import { calendarListEntryBodySchema, channelBodySchema, colorRgbFormatSchema } from "./mcp-bodies";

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

/** Tool configurations for calendarList and settings. */
export function userTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "calendar_list_list",
      description: "Returns the calendars on the authenticated user's calendar list.",
      method: "GET",
      path: "/users/me/calendarList",
      operationId: "calendarListList",
      inputSchema: z.object({ ...calendarListShape }).strict(),
      run: async (input, sdk) => sdk.calendarListList(input),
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
      run: async (input, sdk) => sdk.calendarListInsert(input.calendarListEntry ?? {}, input),
    }),
    defineTool(client, {
      name: "calendar_list_watch",
      description: "Watch for changes to CalendarList resources (POST /users/me/calendarList/watch).",
      method: "POST",
      path: "/users/me/calendarList/watch",
      operationId: "calendarListWatch",
      inputSchema: z.object({ ...calendarListShape, channel: channelBodySchema.optional() }).strict(),
      run: async (input, sdk) => sdk.calendarListWatch(input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "calendar_list_delete",
      description: "Removes a calendar from the user's calendar list (DELETE /users/me/calendarList/{calendarId}).",
      method: "DELETE",
      path: "/users/me/calendarList/{calendarId}",
      operationId: "calendarListDelete",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk) => sdk.calendarListDelete(input.calendarId, input),
    }),
    defineTool(client, {
      name: "calendar_list_get",
      description: "Returns a calendar from the user's calendar list (GET /users/me/calendarList/{calendarId}).",
      method: "GET",
      path: "/users/me/calendarList/{calendarId}",
      operationId: "calendarListGet",
      inputSchema: z.object({ ...commonShape, calendarId: calendarIdSchema }).strict(),
      run: async (input, sdk) => sdk.calendarListGet(input.calendarId, input),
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
      run: async (input, sdk) => sdk.calendarListPatch(input.calendarId, input.calendarListEntry ?? {}, input),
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
      run: async (input, sdk) => sdk.calendarListUpdate(input.calendarId, input.calendarListEntry ?? {}, input),
    }),
    defineTool(client, {
      name: "settings_list",
      description: "Returns all user settings of the authenticated user (GET /users/me/settings).",
      method: "GET",
      path: "/users/me/settings",
      operationId: "settingsList",
      inputSchema: z.object({ ...settingsShape }).strict(),
      run: async (input, sdk) => sdk.settingsList(input),
    }),
    defineTool(client, {
      name: "settings_watch",
      description: "Watch for changes to Settings resources (POST /users/me/settings/watch).",
      method: "POST",
      path: "/users/me/settings/watch",
      operationId: "settingsWatch",
      inputSchema: z.object({ ...settingsShape, channel: channelBodySchema.optional() }).strict(),
      run: async (input, sdk) => sdk.settingsWatch(input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "settings_get",
      description: "Returns a single user setting (GET /users/me/settings/{setting}).",
      method: "GET",
      path: "/users/me/settings/{setting}",
      operationId: "settingsGet",
      inputSchema: z.object({ ...commonShape, setting: settingSchema }).strict(),
      run: async (input, sdk) => sdk.settingsGet(input.setting, input),
    }),
  ];
}
