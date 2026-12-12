/**
 * Full MCP tool catalogue of the Google Calendar API v3, assembled from the
 * per-resource tool groups.
 */
import type { CalendarClient } from "./engine";
import type { McpTool } from "./mcp";
import { calendarTools } from "./mcp-tools-calendar";
import { eventsTools } from "./mcp-tools-events";
import { miscTools } from "./mcp-tools-misc";
import { userTools } from "./mcp-tools-user";

/** Every tool of the API, in document order (100% of the OpenAPI operations). */
export function createCalendarTools(client: CalendarClient): readonly McpTool[] {
  return [...calendarTools(client), ...eventsTools(client), ...miscTools(client), ...userTools(client)];
}
