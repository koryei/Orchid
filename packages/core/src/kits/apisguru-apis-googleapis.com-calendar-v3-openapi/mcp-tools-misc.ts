/**
 * MCP tool configurations of the channels, colors and freeBusy resources.
 */
import { z } from "zod";
import type { CalendarClient } from "./engine";
import { defineTool, type McpTool } from "./mcp";
import { commonShape } from "./mcp-schemas";
import { channelBodySchema, freeBusyBodySchema } from "./mcp-bodies";

/** Tool configurations for channels, colors and freeBusy. */
export function miscTools(client: CalendarClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "channels_stop",
      description: "Stops watching resources through a notification channel (POST /channels/stop).",
      method: "POST",
      path: "/channels/stop",
      operationId: "channelsStop",
      inputSchema: z.object({ ...commonShape, channel: channelBodySchema.optional() }).strict(),
      run: async (input, sdk) => sdk.channelsStop(input.channel ?? {}, input),
    }),
    defineTool(client, {
      name: "colors_get",
      description: "Returns the colour definitions available for calendars and events (GET /colors).",
      method: "GET",
      path: "/colors",
      operationId: "colorsGet",
      inputSchema: z.object({ ...commonShape }).strict(),
      run: async (input, sdk) => sdk.colorsGet(input),
    }),
    defineTool(client, {
      name: "freebusy_query",
      description: "Returns free/busy information for a set of calendars (POST /freeBusy).",
      method: "POST",
      path: "/freeBusy",
      operationId: "freebusyQuery",
      inputSchema: z.object({ ...commonShape, freeBusyRequest: freeBusyBodySchema.optional() }).strict(),
      run: async (input, sdk) => sdk.freebusyQuery(input.freeBusyRequest ?? {}, input),
    }),
  ];
}
