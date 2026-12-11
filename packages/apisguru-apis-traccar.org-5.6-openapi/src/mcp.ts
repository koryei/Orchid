import { z } from "zod";
import { ApiError, TraccarClient, type ClientOptions, type Query } from "./client";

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

/** Semantic MCP server exposing every Traccar operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-traccar.org-5.6-openapi";
const SERVER_VERSION = "5.6";

const empty = z.object({}).strict();

const listQuery = z
  .object({
    all: z.boolean().optional().describe("Admins or managers only: fetch all entities"),
    userId: z.number().int().optional().describe("Owner user id"),
    deviceId: z.number().int().optional().describe("Device id the user has access to"),
    groupId: z.number().int().optional().describe("Group id the user has access to"),
    refresh: z.boolean().optional().describe("Force a cache refresh"),
  })
  .strict();

const entityId = z.object({ id: z.number().int().nonnegative().describe("Entity id") }).strict();

const entityBody = z
  .object({
    body: z.record(z.unknown()).describe("JSON entity payload"),
  })
  .strict();

const entityIdBody = z
  .object({
    id: z.number().int().nonnegative().describe("Entity id"),
    body: z.record(z.unknown()).describe("JSON entity payload"),
  })
  .strict();

const reportQuery = z
  .object({
    deviceId: z.array(z.number().int()).optional().describe("Device ids"),
    groupId: z.array(z.number().int()).optional().describe("Group ids"),
    from: z.string().min(1).describe("ISO 8601 start time"),
    to: z.string().min(1).describe("ISO 8601 end time"),
  })
  .strict();

const eventsReportQuery = reportQuery
  .extend({ type: z.array(z.string()).optional().describe("Event types, % matches all") })
  .strict();

const positionsQuery = z
  .object({
    deviceId: z.number().int().optional(),
    from: z.string().optional().describe("ISO 8601 start time"),
    to: z.string().optional().describe("ISO 8601 end time"),
    id: z.number().int().optional(),
  })
  .strict();

const periodQuery = z
  .object({ from: z.string().min(1).describe("ISO 8601 start time"), to: z.string().min(1).describe("ISO 8601 end time") })
  .strict();

const commandTypesQuery = z
  .object({
    deviceId: z.number().int().optional(),
    protocol: z.string().optional(),
    textChannel: z.boolean().optional(),
  })
  .strict();

const deviceSendQuery = z.object({ deviceId: z.number().int().optional() }).strict();

const sessionTokenQuery = z.object({ token: z.string().optional() }).strict();

const sessionForm = z
  .object({
    email: z.string().min(1).describe("Account email"),
    password: z.string().min(1).describe("Account password"),
  })
  .strict();

const usersQuery = z.object({ userId: z.string().optional() }).strict();

function asQuery(input: unknown): Query {
  return (input ?? {}) as Query;
}

function asId(input: unknown): number {
  return (input as { id: number }).id;
}

function asBody(input: unknown): Record<string, unknown> {
  return (input as { body: Record<string, unknown> }).body;
}

async function execute(
  schema: z.ZodTypeAny,
  input: unknown,
  run: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return { content: [{ type: "text", text: parsed.error.message }], isError: true };
  }
  try {
    const data = await run(parsed.data);
    return { content: [{ type: "text", text: data === undefined ? "ok" : JSON.stringify(data) }] };
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 0;
    const message = error instanceof Error ? error.message : "Unknown error";
    return {
      content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
      isError: true,
    };
  }
}

function tool(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: z.ZodTypeAny,
  run: (parsed: unknown) => Promise<unknown>
): McpTool {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown) => execute(inputSchema, input, run),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TraccarClient): readonly McpTool[] {
  return [
    tool("list_attributes", "Fetch a list of Attributes", "GET", "/attributes/computed", "getAttributesComputed", listQuery, async (i) => client.listAttributes(asQuery(i))),
    tool("create_attribute", "Create an Attribute", "POST", "/attributes/computed", "postAttributesComputed", entityBody, async (i) => client.createAttribute(asBody(i))),
    tool("update_attribute", "Update an Attribute", "PUT", "/attributes/computed/{id}", "putAttributesComputedId", entityIdBody, async (i) => client.updateAttribute(asId(i), asBody(i))),
    tool("delete_attribute", "Delete an Attribute", "DELETE", "/attributes/computed/{id}", "deleteAttributesComputedId", entityId, async (i) => client.deleteAttribute(asId(i))),
    tool("list_calendars", "Fetch a list of Calendars", "GET", "/calendars", "getCalendars", listQuery, async (i) => client.listCalendars(asQuery(i))),
    tool("create_calendar", "Create a Calendar", "POST", "/calendars", "postCalendars", entityBody, async (i) => client.createCalendar(asBody(i))),
    tool("update_calendar", "Update a Calendar", "PUT", "/calendars/{id}", "putCalendarsId", entityIdBody, async (i) => client.updateCalendar(asId(i), asBody(i))),
    tool("delete_calendar", "Delete a Calendar", "DELETE", "/calendars/{id}", "deleteCalendarsId", entityId, async (i) => client.deleteCalendar(asId(i))),
    tool("list_commands", "Fetch a list of Saved Commands", "GET", "/commands", "getCommands", listQuery, async (i) => client.listCommands(asQuery(i))),
    tool("create_command", "Create a Saved Command", "POST", "/commands", "postCommands", entityBody, async (i) => client.createCommand(asBody(i))),
    tool("list_sent_commands", "Fetch Saved Commands supported by a Device", "GET", "/commands/send", "getCommandsSend", deviceSendQuery, async (i) => client.listSentCommands(asQuery(i).deviceId as number | undefined)),
    tool("send_command", "Dispatch a command to a device", "POST", "/commands/send", "postCommandsSend", entityBody, async (i) => client.sendCommand(asBody(i))),
    tool("list_command_types", "Fetch available Commands for a Device or all", "GET", "/commands/types", "getCommandsTypes", commandTypesQuery, async (i) => client.listCommandTypes(asQuery(i))),
    tool("update_command", "Update a Saved Command", "PUT", "/commands/{id}", "putCommandsId", entityIdBody, async (i) => client.updateCommand(asId(i), asBody(i))),
    tool("delete_command", "Delete a Saved Command", "DELETE", "/commands/{id}", "deleteCommandsId", entityId, async (i) => client.deleteCommand(asId(i))),
    tool("list_devices", "Fetch a list of Devices", "GET", "/devices", "getDevices", listQuery, async (i) => client.listDevices(asQuery(i))),
    tool("create_device", "Create a Device", "POST", "/devices", "postDevices", entityBody, async (i) => client.createDevice(asBody(i))),
    tool("update_device", "Update a Device", "PUT", "/devices/{id}", "putDevicesId", entityIdBody, async (i) => client.updateDevice(asId(i), asBody(i))),
    tool("delete_device", "Delete a Device", "DELETE", "/devices/{id}", "deleteDevicesId", entityId, async (i) => client.deleteDevice(asId(i))),
    tool("update_device_accumulators", "Update total distance and hours of a Device", "PUT", "/devices/{id}/accumulators", "putDevicesIdAccumulators", entityIdBody, async (i) => client.updateDeviceAccumulators(asId(i), asBody(i))),
    tool("list_drivers", "Fetch a list of Drivers", "GET", "/drivers", "getDrivers", listQuery, async (i) => client.listDrivers(asQuery(i))),
    tool("create_driver", "Create a Driver", "POST", "/drivers", "postDrivers", entityBody, async (i) => client.createDriver(asBody(i))),
    tool("update_driver", "Update a Driver", "PUT", "/drivers/{id}", "putDriversId", entityIdBody, async (i) => client.updateDriver(asId(i), asBody(i))),
    tool("delete_driver", "Delete a Driver", "DELETE", "/drivers/{id}", "deleteDriversId", entityId, async (i) => client.deleteDriver(asId(i))),
    tool("get_event", "Fetch one Event", "GET", "/events/{id}", "getEventsId", entityId, async (i) => client.getEvent(asId(i))),
    tool("list_geofences", "Fetch a list of Geofences", "GET", "/geofences", "getGeofences", listQuery, async (i) => client.listGeofences(asQuery(i))),
    tool("create_geofence", "Create a Geofence", "POST", "/geofences", "postGeofences", entityBody, async (i) => client.createGeofence(asBody(i))),
    tool("update_geofence", "Update a Geofence", "PUT", "/geofences/{id}", "putGeofencesId", entityIdBody, async (i) => client.updateGeofence(asId(i), asBody(i))),
    tool("delete_geofence", "Delete a Geofence", "DELETE", "/geofences/{id}", "deleteGeofencesId", entityId, async (i) => client.deleteGeofence(asId(i))),
    tool("list_groups", "Fetch a list of Groups", "GET", "/groups", "getGroups", listQuery, async (i) => client.listGroups(asQuery(i))),
    tool("create_group", "Create a Group", "POST", "/groups", "postGroups", entityBody, async (i) => client.createGroup(asBody(i))),
    tool("update_group", "Update a Group", "PUT", "/groups/{id}", "putGroupsId", entityIdBody, async (i) => client.updateGroup(asId(i), asBody(i))),
    tool("delete_group", "Delete a Group", "DELETE", "/groups/{id}", "deleteGroupsId", entityId, async (i) => client.deleteGroup(asId(i))),
  ];
}

/** Tool catalogue for the maintenance, notification, permission, report, server, session, statistics and user operations. */
export function createReportingTools(client: TraccarClient): readonly McpTool[] {
  return [
    tool("list_maintenance", "Fetch a list of Maintenance", "GET", "/maintenance", "getMaintenance", listQuery, async (i) => client.listMaintenance(asQuery(i))),
    tool("create_maintenance", "Create a Maintenance", "POST", "/maintenance", "postMaintenance", entityBody, async (i) => client.createMaintenance(asBody(i))),
    tool("update_maintenance", "Update a Maintenance", "PUT", "/maintenance/{id}", "putMaintenanceId", entityIdBody, async (i) => client.updateMaintenance(asId(i), asBody(i))),
    tool("delete_maintenance", "Delete a Maintenance", "DELETE", "/maintenance/{id}", "deleteMaintenanceId", entityId, async (i) => client.deleteMaintenance(asId(i))),
    tool("list_notifications", "Fetch a list of Notifications", "GET", "/notifications", "getNotifications", listQuery, async (i) => client.listNotifications(asQuery(i))),
    tool("create_notification", "Create a Notification", "POST", "/notifications", "postNotifications", entityBody, async (i) => client.createNotification(asBody(i))),
    tool("send_test_notification", "Send a test notification to the current user", "POST", "/notifications/test", "postNotificationsTest", empty, async () => client.sendTestNotification()),
    tool("list_notification_types", "Fetch available Notification types", "GET", "/notifications/types", "getNotificationsTypes", empty, async () => client.listNotificationTypes()),
    tool("update_notification", "Update a Notification", "PUT", "/notifications/{id}", "putNotificationsId", entityIdBody, async (i) => client.updateNotification(asId(i), asBody(i))),
    tool("delete_notification", "Delete a Notification", "DELETE", "/notifications/{id}", "deleteNotificationsId", entityId, async (i) => client.deleteNotification(asId(i))),
    tool("link_permission", "Link an Object to another Object", "POST", "/permissions", "postPermissions", entityBody, async (i) => client.linkPermission(asBody(i))),
    tool("unlink_permission", "Unlink an Object from another Object", "DELETE", "/permissions", "deletePermissions", entityBody, async (i) => client.unlinkPermission(asBody(i))),
    tool("list_positions", "Fetches a list of Positions", "GET", "/positions", "getPositions", positionsQuery, async (i) => client.listPositions(asQuery(i))),
    tool("report_events", "Fetch Events within the time period for Devices or Groups", "GET", "/reports/events", "getReportsEvents", eventsReportQuery, async (i) => client.reportEvents(asQuery(i))),
    tool("report_route", "Fetch Positions within the time period for Devices or Groups", "GET", "/reports/route", "getReportsRoute", reportQuery, async (i) => client.reportRoute(asQuery(i))),
    tool("report_stops", "Fetch ReportStops within the time period for Devices or Groups", "GET", "/reports/stops", "getReportsStops", reportQuery, async (i) => client.reportStops(asQuery(i))),
    tool("report_summary", "Fetch ReportSummary within the time period for Devices or Groups", "GET", "/reports/summary", "getReportsSummary", reportQuery, async (i) => client.reportSummary(asQuery(i))),
    tool("report_trips", "Fetch ReportTrips within the time period for Devices or Groups", "GET", "/reports/trips", "getReportsTrips", reportQuery, async (i) => client.reportTrips(asQuery(i))),
    tool("get_server", "Fetch Server information", "GET", "/server", "getServer", empty, async () => client.getServer()),
    tool("update_server", "Update Server information", "PUT", "/server", "putServer", entityBody, async (i) => client.updateServer(asBody(i))),
    tool("close_session", "Close the Session", "DELETE", "/session", "deleteSession", empty, async () => client.closeSession()),
    tool("get_session", "Fetch Session information", "GET", "/session", "getSession", sessionTokenQuery, async (i) => client.getSession(asQuery(i).token as string | undefined)),
    tool("create_session", "Create a new Session", "POST", "/session", "postSession", sessionForm, async (i) => {
      const parsed = i as { email: string; password: string };
      return client.createSession(parsed.email, parsed.password);
    }),
    tool("get_statistics", "Fetch server Statistics", "GET", "/statistics", "getStatistics", periodQuery, async (i) => {
      const parsed = i as { from: string; to: string };
      return client.getStatistics(parsed.from, parsed.to);
    }),
    tool("list_users", "Fetch a list of Users", "GET", "/users", "getUsers", usersQuery, async (i) => client.listUsers(asQuery(i).userId as string | undefined)),
    tool("create_user", "Create a User", "POST", "/users", "postUsers", entityBody, async (i) => client.createUser(asBody(i))),
    tool("update_user", "Update a User", "PUT", "/users/{id}", "putUsersId", entityIdBody, async (i) => client.updateUser(asId(i), asBody(i))),
    tool("delete_user", "Delete a User", "DELETE", "/users/{id}", "deleteUsersId", entityId, async (i) => client.deleteUser(asId(i))),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TraccarClient): McpServer {
  const tools = [...createMcpTools(client), ...createReportingTools(client)];
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

const defaultClient = new TraccarClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = [...createMcpTools(defaultClient), ...createReportingTools(defaultClient)];

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultClient);

export type { ClientOptions };
