import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DataInput,
  type FeedInput,
  type GroupDataInput,
  type GroupInput,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Adafruit IO REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-adafruit.com-2.0.0-swagger";
const SERVER_VERSION = "2.0.0";

function str(p: Record<string, unknown>, key: string): string {
  const value = p[key];
  if (typeof value !== "string") {
    throw new Error(`Missing required string parameter: ${key}`);
  }
  return value;
}

function optStr(p: Record<string, unknown>, key: string): string | undefined {
  const value = p[key];
  return typeof value === "string" ? value : undefined;
}

function num(p: Record<string, unknown>, key: string): number | undefined {
  const value = p[key];
  return typeof value === "number" ? value : undefined;
}

function pick<T>(p: Record<string, unknown>, key: string): T | undefined {
  const value = p[key];
  return value === undefined ? undefined : (value as T);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    const flat: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(parsed.data as object)) {
      flat[key] = value;
    }
    return textResult(await execute(flat));
  } catch (error) {
    return errorResult(error);
  }
}

// ---------------------------------------------------------------------------
// Reusable schema fragments mirroring the OpenAPI parameters and request bodies
// ---------------------------------------------------------------------------

const username = z.string().min(1).describe("Adafruit IO username");
const feedKey = z.string().min(1).describe("A valid feed key");
const groupKey = z.string().min(1).describe("A valid group key");
const resourceId = z.string().min(1).describe("Numeric identifier of the resource");
const dashboardId = z.string().min(1).describe("Dashboard identifier");
const token = z.string().min(1).describe("Webhook receiver token");
const permType = z.string().min(1).describe("Resource type: feed, group or dashboard");
const permTypeId = z.string().min(1).describe("Identifier of the typed resource");

const startTime = z.string().optional().describe("Return records created after this time");
const endTime = z.string().optional().describe("Return records created before this time");
const limit = z.number().int().positive().optional().describe("Limit the number of records returned");
const include = z
  .string()
  .optional()
  .describe("Comma separated data fields: value, lat, lon, ele, id, created_at");

const timeRange = { start_time: startTime, end_time: endTime, limit };
const dataRange = { start_time: startTime, end_time: endTime, limit, include };

const feedBody = z
  .object({
    name: z.string().optional(),
    key: z.string().optional(),
    description: z.string().optional(),
    license: z.string().optional(),
  })
  .strict();

const dashboardBody = z
  .object({ name: z.string().optional(), key: z.string().optional(), description: z.string().optional() })
  .strict();

const blockBody = z
  .object({
    name: z.string().optional(),
    key: z.string().optional(),
    description: z.string().optional(),
    visual_type: z.string().optional(),
    column: z.number().optional(),
    row: z.number().optional(),
    size_x: z.number().optional(),
    size_y: z.number().optional(),
    dashboard_id: z.number().optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const dataBody = z
  .object({
    value: z.string().optional(),
    lat: z.string().optional(),
    lon: z.string().optional(),
    ele: z.string().optional(),
    epoch: z.number().optional(),
    created_at: z.string().optional(),
  })
  .strict();

const dataBatch = z.array(dataBody).min(1).describe("A collection of data records");

const groupBody = z
  .object({ name: z.string().optional(), key: z.string().optional(), description: z.string().optional() })
  .strict();

const groupDataBody = z
  .object({
    feeds: z
      .array(z.object({ key: z.string().min(1), value: z.string() }).strict())
      .min(1)
      .describe("Feed data records with key and value"),
    created_at: z.string().optional(),
    location: z
      .object({ lat: z.number(), lon: z.number(), ele: z.number().optional() })
      .strict()
      .optional(),
  })
  .strict();

const tokenBody = z.object({ token: z.string().optional() }).strict();
const triggerBody = z.object({ name: z.string().optional() }).strict();
const permissionBody = z
  .object({
    mode: z.enum(["r", "w", "rw"]).optional(),
    scope: z.enum(["secret", "public", "user", "organization"]).optional(),
    scope_value: z.string().optional(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Tool catalogue: one entry per OpenAPI operation
// ---------------------------------------------------------------------------

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: z.ZodTypeAny;
  readonly exec: (client: OrchidClient, p: Record<string, unknown>) => Promise<unknown>;
}

const DEFS: readonly ToolDef[] = [
  // Users
  {
    name: "current_user",
    description: "Get information about the current user from GET /user.",
    method: "GET",
    path: "/user",
    operationId: "currentUser",
    schema: z.object({}).strict(),
    exec: (c) => c.currentUser(),
  },
  {
    name: "get_current_user_throttle",
    description: "Get the user's data rate limit and current activity level.",
    method: "GET",
    path: "/{username}/throttle",
    operationId: "getCurrentUserThrottle",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.getCurrentUserThrottle({ username: str(p, "username") }),
  },
  // Webhooks
  {
    name: "create_webhook_feed_data",
    description: "Send data to a feed via webhook URL.",
    method: "POST",
    path: "/webhooks/feed/:token",
    operationId: "createWebhookFeedData",
    schema: z.object({ token, value: z.string().optional() }).strict(),
    exec: (c, p) =>
      c.createWebhookFeedData({ token: str(p, "token") }, { body: { value: optStr(p, "value") } }),
  },
  {
    name: "create_raw_webhook_feed_data",
    description: "Send arbitrary data to a feed via webhook URL.",
    method: "POST",
    path: "/webhooks/feed/:token/raw",
    operationId: "createRawWebhookFeedData",
    schema: z.object({ token, body: z.unknown().optional() }).strict(),
    exec: (c, p) => c.createRawWebhookFeedData({ token: str(p, "token") }, { body: p.body }),
  },
  // Activities
  {
    name: "all_activities",
    description: "All activities for the current user.",
    method: "GET",
    path: "/{username}/activities",
    operationId: "allActivities",
    schema: z.object({ username, ...timeRange }).strict(),
    exec: (c, p) =>
      c.allActivities(
        { username: str(p, "username") },
        { query: { start_time: optStr(p, "start_time"), end_time: optStr(p, "end_time"), limit: num(p, "limit") } }
      ),
  },
  {
    name: "destroy_activities",
    description: "Delete all activities of the current user.",
    method: "DELETE",
    path: "/{username}/activities",
    operationId: "destroyActivities",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.destroyActivities({ username: str(p, "username") }),
  },
  {
    name: "get_activity",
    description: "Activities of one type for the current user.",
    method: "GET",
    path: "/{username}/activities/{type}",
    operationId: "getActivity",
    schema: z.object({ username, type: z.string().min(1), ...timeRange }).strict(),
    exec: (c, p) =>
      c.getActivity(
        { username: str(p, "username"), type: str(p, "type") },
        { query: { start_time: optStr(p, "start_time"), end_time: optStr(p, "end_time"), limit: num(p, "limit") } }
      ),
  },
  // Dashboards
  {
    name: "all_dashboards",
    description: "All dashboards for the current user.",
    method: "GET",
    path: "/{username}/dashboards",
    operationId: "allDashboards",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.allDashboards({ username: str(p, "username") }),
  },
  {
    name: "create_dashboard",
    description: "Create a new dashboard.",
    method: "POST",
    path: "/{username}/dashboards",
    operationId: "createDashboard",
    schema: z.object({ username, body: dashboardBody.optional() }).strict(),
    exec: (c, p) =>
      c.createDashboard({ username: str(p, "username") }, { body: pick(p, "body") }),
  },
  {
    name: "get_dashboard",
    description: "Returns a dashboard based on its id.",
    method: "GET",
    path: "/{username}/dashboards/{id}",
    operationId: "getDashboard",
    schema: z.object({ username, id: dashboardId }).strict(),
    exec: (c, p) => c.getDashboard({ username: str(p, "username"), id: str(p, "id") }),
  },
  {
    name: "update_dashboard",
    description: "Update properties of an existing dashboard.",
    method: "PATCH",
    path: "/{username}/dashboards/{id}",
    operationId: "updateDashboard",
    schema: z.object({ username, id: dashboardId, body: dashboardBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateDashboard({ username: str(p, "username"), id: str(p, "id") }, { body: pick(p, "body") }),
  },
  {
    name: "replace_dashboard",
    description: "Replace an existing dashboard.",
    method: "PUT",
    path: "/{username}/dashboards/{id}",
    operationId: "replaceDashboard",
    schema: z.object({ username, id: dashboardId, body: dashboardBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceDashboard({ username: str(p, "username"), id: str(p, "id") }, { body: pick(p, "body") }),
  },
  {
    name: "destroy_dashboard",
    description: "Delete an existing dashboard.",
    method: "DELETE",
    path: "/{username}/dashboards/{id}",
    operationId: "destroyDashboard",
    schema: z.object({ username, id: dashboardId }).strict(),
    exec: (c, p) => c.destroyDashboard({ username: str(p, "username"), id: str(p, "id") }),
  },
  // Blocks
  {
    name: "all_blocks",
    description: "All blocks of a dashboard.",
    method: "GET",
    path: "/{username}/dashboards/{dashboard_id}/blocks",
    operationId: "allBlocks",
    schema: z.object({ username, dashboard_id: dashboardId }).strict(),
    exec: (c, p) =>
      c.allBlocks({ username: str(p, "username"), dashboard_id: str(p, "dashboard_id") }),
  },
  {
    name: "create_block",
    description: "Create a new block on a dashboard.",
    method: "POST",
    path: "/{username}/dashboards/{dashboard_id}/blocks",
    operationId: "createBlock",
    schema: z.object({ username, dashboard_id: dashboardId, body: blockBody.optional() }).strict(),
    exec: (c, p) =>
      c.createBlock(
        { username: str(p, "username"), dashboard_id: str(p, "dashboard_id") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "get_block",
    description: "Returns a block based on its id.",
    method: "GET",
    path: "/{username}/dashboards/{dashboard_id}/blocks/{id}",
    operationId: "getBlock",
    schema: z.object({ username, dashboard_id: dashboardId, id: resourceId }).strict(),
    exec: (c, p) =>
      c.getBlock({
        username: str(p, "username"),
        dashboard_id: str(p, "dashboard_id"),
        id: str(p, "id"),
      }),
  },
  {
    name: "update_block",
    description: "Update properties of an existing block.",
    method: "PATCH",
    path: "/{username}/dashboards/{dashboard_id}/blocks/{id}",
    operationId: "updateBlock",
    schema: z.object({ username, dashboard_id: dashboardId, id: resourceId, body: blockBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateBlock(
        { username: str(p, "username"), dashboard_id: str(p, "dashboard_id"), id: str(p, "id") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "replace_block",
    description: "Replace an existing block.",
    method: "PUT",
    path: "/{username}/dashboards/{dashboard_id}/blocks/{id}",
    operationId: "replaceBlock",
    schema: z.object({ username, dashboard_id: dashboardId, id: resourceId, body: blockBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceBlock(
        { username: str(p, "username"), dashboard_id: str(p, "dashboard_id"), id: str(p, "id") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "destroy_block",
    description: "Delete an existing block.",
    method: "DELETE",
    path: "/{username}/dashboards/{dashboard_id}/blocks/{id}",
    operationId: "destroyBlock",
    schema: z.object({ username, dashboard_id: dashboardId, id: resourceId }).strict(),
    exec: (c, p) =>
      c.destroyBlock({
        username: str(p, "username"),
        dashboard_id: str(p, "dashboard_id"),
        id: str(p, "id"),
      }),
  },
  // Feeds
  {
    name: "all_feeds",
    description: "All feeds for the current user.",
    method: "GET",
    path: "/{username}/feeds",
    operationId: "allFeeds",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.allFeeds({ username: str(p, "username") }),
  },
  {
    name: "create_feed",
    description: "Create a new feed.",
    method: "POST",
    path: "/{username}/feeds",
    operationId: "createFeed",
    schema: z.object({ username, group_key: z.string().optional(), body: feedBody.optional() }).strict(),
    exec: (c, p) =>
      c.createFeed(
        { username: str(p, "username") },
        { query: { group_key: optStr(p, "group_key") }, body: pick<FeedInput>(p, "body") }
      ),
  },
  {
    name: "get_feed",
    description: "Get a feed by feed key.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}",
    operationId: "getFeed",
    schema: z.object({ username, feed_key: feedKey }).strict(),
    exec: (c, p) => c.getFeed({ username: str(p, "username"), feed_key: str(p, "feed_key") }),
  },
  {
    name: "get_feed_details",
    description: "Get a detailed feed record by feed key.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/details",
    operationId: "getFeedDetails",
    schema: z.object({ username, feed_key: feedKey }).strict(),
    exec: (c, p) => c.getFeedDetails({ username: str(p, "username"), feed_key: str(p, "feed_key") }),
  },
  {
    name: "update_feed",
    description: "Update properties of an existing feed.",
    method: "PATCH",
    path: "/{username}/feeds/{feed_key}",
    operationId: "updateFeed",
    schema: z.object({ username, feed_key: feedKey, body: feedBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateFeed(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "replace_feed",
    description: "Replace an existing feed.",
    method: "PUT",
    path: "/{username}/feeds/{feed_key}",
    operationId: "replaceFeed",
    schema: z.object({ username, feed_key: feedKey, body: feedBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceFeed(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "destroy_feed",
    description: "Delete an existing feed.",
    method: "DELETE",
    path: "/{username}/feeds/{feed_key}",
    operationId: "destroyFeed",
    schema: z.object({ username, feed_key: feedKey }).strict(),
    exec: (c, p) => c.destroyFeed({ username: str(p, "username"), feed_key: str(p, "feed_key") }),
  },
  // Data
  {
    name: "all_data",
    description: "Get all data for the given feed.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data",
    operationId: "allData",
    schema: z.object({ username, feed_key: feedKey, ...dataRange }).strict(),
    exec: (c, p) =>
      c.allData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        {
          query: {
            start_time: optStr(p, "start_time"),
            end_time: optStr(p, "end_time"),
            limit: num(p, "limit"),
            include: optStr(p, "include"),
          },
        }
      ),
  },
  {
    name: "create_data",
    description: "Create a new data record on a feed.",
    method: "POST",
    path: "/{username}/feeds/{feed_key}/data",
    operationId: "createData",
    schema: z.object({ username, feed_key: feedKey, body: dataBody.optional() }).strict(),
    exec: (c, p) =>
      c.createData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { body: pick<DataInput>(p, "body") }
      ),
  },
  {
    name: "batch_create_data",
    description: "Create multiple new data records on a feed.",
    method: "POST",
    path: "/{username}/feeds/{feed_key}/data/batch",
    operationId: "batchCreateData",
    schema: z.object({ username, feed_key: feedKey, body: dataBatch }).strict(),
    exec: (c, p) =>
      c.batchCreateData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { body: pick<readonly DataInput[]>(p, "body") }
      ),
  },
  {
    name: "chart_data",
    description: "Aggregated chart data for a feed.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/chart",
    operationId: "chartData",
    schema: z
      .object({
        username,
        feed_key: feedKey,
        start_time: startTime,
        end_time: endTime,
        resolution: z.number().int().optional().describe("Resolution size in minutes"),
        hours: z.number().int().optional().describe("Number of hours the chart should cover"),
      })
      .strict(),
    exec: (c, p) =>
      c.chartData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        {
          query: {
            start_time: optStr(p, "start_time"),
            end_time: optStr(p, "end_time"),
            resolution: num(p, "resolution"),
            hours: num(p, "hours"),
          },
        }
      ),
  },
  {
    name: "first_data",
    description: "Oldest data point in the feed queue.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/first",
    operationId: "firstData",
    schema: z.object({ username, feed_key: feedKey, include }).strict(),
    exec: (c, p) =>
      c.firstData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { query: { include: optStr(p, "include") } }
      ),
  },
  {
    name: "last_data",
    description: "Most recent data point in the feed queue.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/last",
    operationId: "lastData",
    schema: z.object({ username, feed_key: feedKey, include }).strict(),
    exec: (c, p) =>
      c.lastData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { query: { include: optStr(p, "include") } }
      ),
  },
  {
    name: "next_data",
    description: "Next newest data point in the feed queue.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/next",
    operationId: "nextData",
    schema: z.object({ username, feed_key: feedKey, include }).strict(),
    exec: (c, p) =>
      c.nextData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { query: { include: optStr(p, "include") } }
      ),
  },
  {
    name: "previous_data",
    description: "Previously processed data point without moving the queue pointer.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/previous",
    operationId: "previousData",
    schema: z.object({ username, feed_key: feedKey, include }).strict(),
    exec: (c, p) =>
      c.previousData(
        { username: str(p, "username"), feed_key: str(p, "feed_key") },
        { query: { include: optStr(p, "include") } }
      ),
  },
  {
    name: "retain_data",
    description: "Last data point as MQTT compatible CSV (value,lat,lon,ele).",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/retain",
    operationId: "retainData",
    schema: z.object({ username, feed_key: feedKey }).strict(),
    exec: (c, p) => c.retainData({ username: str(p, "username"), feed_key: str(p, "feed_key") }),
  },
  {
    name: "get_data",
    description: "Returns a data record based on feed key and id.",
    method: "GET",
    path: "/{username}/feeds/{feed_key}/data/{id}",
    operationId: "getData",
    schema: z.object({ username, feed_key: feedKey, id: resourceId, include }).strict(),
    exec: (c, p) =>
      c.getData(
        { username: str(p, "username"), feed_key: str(p, "feed_key"), id: str(p, "id") },
        { query: { include: optStr(p, "include") } }
      ),
  },
  {
    name: "update_data",
    description: "Update properties of an existing data record.",
    method: "PATCH",
    path: "/{username}/feeds/{feed_key}/data/{id}",
    operationId: "updateData",
    schema: z.object({ username, feed_key: feedKey, id: resourceId, body: dataBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateData(
        { username: str(p, "username"), feed_key: str(p, "feed_key"), id: str(p, "id") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "replace_data",
    description: "Replace an existing data record.",
    method: "PUT",
    path: "/{username}/feeds/{feed_key}/data/{id}",
    operationId: "replaceData",
    schema: z.object({ username, feed_key: feedKey, id: resourceId, body: dataBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceData(
        { username: str(p, "username"), feed_key: str(p, "feed_key"), id: str(p, "id") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "destroy_data",
    description: "Delete an existing data record.",
    method: "DELETE",
    path: "/{username}/feeds/{feed_key}/data/{id}",
    operationId: "destroyData",
    schema: z.object({ username, feed_key: feedKey, id: resourceId }).strict(),
    exec: (c, p) =>
      c.destroyData({ username: str(p, "username"), feed_key: str(p, "feed_key"), id: str(p, "id") }),
  },
  // Groups
  {
    name: "all_groups",
    description: "All groups for the current user.",
    method: "GET",
    path: "/{username}/groups",
    operationId: "allGroups",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.allGroups({ username: str(p, "username") }),
  },
  {
    name: "create_group",
    description: "Create a new group.",
    method: "POST",
    path: "/{username}/groups",
    operationId: "createGroup",
    schema: z.object({ username, body: groupBody.optional() }).strict(),
    exec: (c, p) => c.createGroup({ username: str(p, "username") }, { body: pick(p, "body") }),
  },
  {
    name: "get_group",
    description: "Returns a group based on its key.",
    method: "GET",
    path: "/{username}/groups/{group_key}",
    operationId: "getGroup",
    schema: z.object({ username, group_key: groupKey }).strict(),
    exec: (c, p) => c.getGroup({ username: str(p, "username"), group_key: str(p, "group_key") }),
  },
  {
    name: "update_group",
    description: "Update properties of an existing group.",
    method: "PATCH",
    path: "/{username}/groups/{group_key}",
    operationId: "updateGroup",
    schema: z.object({ username, group_key: groupKey, body: groupBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateGroup(
        { username: str(p, "username"), group_key: str(p, "group_key") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "replace_group",
    description: "Replace an existing group.",
    method: "PUT",
    path: "/{username}/groups/{group_key}",
    operationId: "replaceGroup",
    schema: z.object({ username, group_key: groupKey, body: groupBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceGroup(
        { username: str(p, "username"), group_key: str(p, "group_key") },
        { body: pick<GroupInput>(p, "body") }
      ),
  },
  {
    name: "destroy_group",
    description: "Delete an existing group.",
    method: "DELETE",
    path: "/{username}/groups/{group_key}",
    operationId: "destroyGroup",
    schema: z.object({ username, group_key: groupKey }).strict(),
    exec: (c, p) => c.destroyGroup({ username: str(p, "username"), group_key: str(p, "group_key") }),
  },
  {
    name: "add_feed_to_group",
    description: "Add an existing feed to a group.",
    method: "POST",
    path: "/{username}/groups/{group_key}/add",
    operationId: "addFeedToGroup",
    schema: z.object({ username, group_key: groupKey, feed_key: z.string().optional() }).strict(),
    exec: (c, p) =>
      c.addFeedToGroup(
        { username: str(p, "username"), group_key: str(p, "group_key") },
        { query: { feed_key: optStr(p, "feed_key") } }
      ),
  },
  {
    name: "remove_feed_from_group",
    description: "Remove a feed from a group.",
    method: "POST",
    path: "/{username}/groups/{group_key}/remove",
    operationId: "removeFeedFromGroup",
    schema: z.object({ username, group_key: groupKey, feed_key: z.string().optional() }).strict(),
    exec: (c, p) =>
      c.removeFeedFromGroup(
        { username: str(p, "username"), group_key: str(p, "group_key") },
        { query: { feed_key: optStr(p, "feed_key") } }
      ),
  },
  {
    name: "create_group_data",
    description: "Create new data for multiple feeds in a group.",
    method: "POST",
    path: "/{username}/groups/{group_key}/data",
    operationId: "createGroupData",
    schema: z.object({ username, group_key: groupKey, body: groupDataBody }).strict(),
    exec: (c, p) =>
      c.createGroupData(
        { username: str(p, "username"), group_key: str(p, "group_key") },
        { body: pick<GroupDataInput>(p, "body") }
      ),
  },
  {
    name: "all_group_feeds",
    description: "All feeds for the current user in a given group.",
    method: "GET",
    path: "/{username}/groups/{group_key}/feeds",
    operationId: "allGroupFeeds",
    schema: z.object({ username, group_key: groupKey }).strict(),
    exec: (c, p) => c.allGroupFeeds({ username: str(p, "username"), group_key: str(p, "group_key") }),
  },
  {
    name: "create_group_feed",
    description: "Create a new feed inside a group.",
    method: "POST",
    path: "/{username}/groups/{group_key}/feeds",
    operationId: "createGroupFeed",
    schema: z.object({ username, group_key: groupKey, body: feedBody.optional() }).strict(),
    exec: (c, p) =>
      c.createGroupFeed(
        { username: str(p, "username"), group_key: str(p, "group_key") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "all_group_feed_data",
    description: "All data for a feed belonging to a group.",
    method: "GET",
    path: "/{username}/groups/{group_key}/feeds/{feed_key}/data",
    operationId: "allGroupFeedData",
    schema: z.object({ username, group_key: groupKey, feed_key: feedKey, ...timeRange }).strict(),
    exec: (c, p) =>
      c.allGroupFeedData(
        { username: str(p, "username"), group_key: str(p, "group_key"), feed_key: str(p, "feed_key") },
        { query: { start_time: optStr(p, "start_time"), end_time: optStr(p, "end_time"), limit: num(p, "limit") } }
      ),
  },
  {
    name: "create_group_feed_data",
    description: "Create new data in a feed belonging to a group.",
    method: "POST",
    path: "/{username}/groups/{group_key}/feeds/{feed_key}/data",
    operationId: "createGroupFeedData",
    schema: z.object({ username, group_key: groupKey, feed_key: feedKey, body: dataBody.optional() }).strict(),
    exec: (c, p) =>
      c.createGroupFeedData(
        { username: str(p, "username"), group_key: str(p, "group_key"), feed_key: str(p, "feed_key") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "batch_create_group_feed_data",
    description: "Create multiple data records in a feed belonging to a group.",
    method: "POST",
    path: "/{username}/groups/{group_key}/feeds/{feed_key}/data/batch",
    operationId: "batchCreateGroupFeedData",
    schema: z.object({ username, group_key: groupKey, feed_key: feedKey, body: dataBatch }).strict(),
    exec: (c, p) =>
      c.batchCreateGroupFeedData(
        { username: str(p, "username"), group_key: str(p, "group_key"), feed_key: str(p, "feed_key") },
        { body: pick<readonly DataInput[]>(p, "body") }
      ),
  },
  // Tokens
  {
    name: "all_tokens",
    description: "All tokens for the current user.",
    method: "GET",
    path: "/{username}/tokens",
    operationId: "allTokens",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.allTokens({ username: str(p, "username") }),
  },
  {
    name: "create_token",
    description: "Create a new token.",
    method: "POST",
    path: "/{username}/tokens",
    operationId: "createToken",
    schema: z.object({ username, body: tokenBody.optional() }).strict(),
    exec: (c, p) => c.createToken({ username: str(p, "username") }, { body: pick(p, "body") }),
  },
  {
    name: "get_token",
    description: "Returns a token based on its id.",
    method: "GET",
    path: "/{username}/tokens/{id}",
    operationId: "getToken",
    schema: z.object({ username, id: resourceId }).strict(),
    exec: (c, p) => c.getToken({ username: str(p, "username"), id: str(p, "id") }),
  },
  {
    name: "update_token",
    description: "Update properties of an existing token.",
    method: "PATCH",
    path: "/{username}/tokens/{id}",
    operationId: "updateToken",
    schema: z.object({ username, id: resourceId, body: tokenBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateToken({ username: str(p, "username"), id: str(p, "id") }, { body: pick(p, "body") }),
  },
  {
    name: "replace_token",
    description: "Replace an existing token.",
    method: "PUT",
    path: "/{username}/tokens/{id}",
    operationId: "replaceToken",
    schema: z.object({ username, id: resourceId, body: tokenBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceToken({ username: str(p, "username"), id: str(p, "id") }, { body: pick(p, "body") }),
  },
  {
    name: "destroy_token",
    description: "Delete an existing token.",
    method: "DELETE",
    path: "/{username}/tokens/{id}",
    operationId: "destroyToken",
    schema: z.object({ username, id: resourceId }).strict(),
    exec: (c, p) => c.destroyToken({ username: str(p, "username"), id: str(p, "id") }),
  },
  // Triggers
  {
    name: "all_triggers",
    description: "All triggers for the current user.",
    method: "GET",
    path: "/{username}/triggers",
    operationId: "allTriggers",
    schema: z.object({ username }).strict(),
    exec: (c, p) => c.allTriggers({ username: str(p, "username") }),
  },
  {
    name: "create_trigger",
    description: "Create a new trigger.",
    method: "POST",
    path: "/{username}/triggers",
    operationId: "createTrigger",
    schema: z.object({ username, body: triggerBody.optional() }).strict(),
    exec: (c, p) => c.createTrigger({ username: str(p, "username") }, { body: pick(p, "body") }),
  },
  {
    name: "get_trigger",
    description: "Returns a trigger based on its id.",
    method: "GET",
    path: "/{username}/triggers/{id}",
    operationId: "getTrigger",
    schema: z.object({ username, id: resourceId }).strict(),
    exec: (c, p) => c.getTrigger({ username: str(p, "username"), id: str(p, "id") }),
  },
  {
    name: "update_trigger",
    description: "Update properties of an existing trigger.",
    method: "PATCH",
    path: "/{username}/triggers/{id}",
    operationId: "updateTrigger",
    schema: z.object({ username, id: resourceId, body: triggerBody.optional() }).strict(),
    exec: (c, p) =>
      c.updateTrigger({ username: str(p, "username"), id: str(p, "id") }, { body: pick(p, "body") }),
  },
  {
    name: "replace_trigger",
    description: "Replace an existing trigger.",
    method: "PUT",
    path: "/{username}/triggers/{id}",
    operationId: "replaceTrigger",
    schema: z.object({ username, id: resourceId, body: triggerBody.optional() }).strict(),
    exec: (c, p) =>
      c.replaceTrigger({ username: str(p, "username"), id: str(p, "id") }, { body: pick(p, "body") }),
  },
  {
    name: "destroy_trigger",
    description: "Delete an existing trigger.",
    method: "DELETE",
    path: "/{username}/triggers/{id}",
    operationId: "destroyTrigger",
    schema: z.object({ username, id: resourceId }).strict(),
    exec: (c, p) => c.destroyTrigger({ username: str(p, "username"), id: str(p, "id") }),
  },
  // Permissions
  {
    name: "all_permissions",
    description: "All permissions for the current user and resource type.",
    method: "GET",
    path: "/{username}/{type}/{type_id}/acl",
    operationId: "allPermissions",
    schema: z.object({ username, type: permType, type_id: permTypeId }).strict(),
    exec: (c, p) =>
      c.allPermissions({
        username: str(p, "username"),
        type: str(p, "type"),
        type_id: str(p, "type_id"),
      }),
  },
  {
    name: "create_permission",
    description: "Create a new permission.",
    method: "POST",
    path: "/{username}/{type}/{type_id}/acl",
    operationId: "createPermission",
    schema: z.object({ username, type: permType, type_id: permTypeId, body: permissionBody.optional() }).strict(),
    exec: (c, p) =>
      c.createPermission(
        { username: str(p, "username"), type: str(p, "type"), type_id: str(p, "type_id") },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "get_permission",
    description: "Returns a permission based on its id.",
    method: "GET",
    path: "/{username}/{type}/{type_id}/acl/{id}",
    operationId: "getPermission",
    schema: z.object({ username, type: permType, type_id: permTypeId, id: resourceId }).strict(),
    exec: (c, p) =>
      c.getPermission({
        username: str(p, "username"),
        type: str(p, "type"),
        type_id: str(p, "type_id"),
        id: str(p, "id"),
      }),
  },
  {
    name: "update_permission",
    description: "Update properties of an existing permission.",
    method: "PATCH",
    path: "/{username}/{type}/{type_id}/acl/{id}",
    operationId: "updatePermission",
    schema: z
      .object({ username, type: permType, type_id: permTypeId, id: resourceId, body: permissionBody.optional() })
      .strict(),
    exec: (c, p) =>
      c.updatePermission(
        {
          username: str(p, "username"),
          type: str(p, "type"),
          type_id: str(p, "type_id"),
          id: str(p, "id"),
        },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "replace_permission",
    description: "Replace an existing permission.",
    method: "PUT",
    path: "/{username}/{type}/{type_id}/acl/{id}",
    operationId: "replacePermission",
    schema: z
      .object({ username, type: permType, type_id: permTypeId, id: resourceId, body: permissionBody.optional() })
      .strict(),
    exec: (c, p) =>
      c.replacePermission(
        {
          username: str(p, "username"),
          type: str(p, "type"),
          type_id: str(p, "type_id"),
          id: str(p, "id"),
        },
        { body: pick(p, "body") }
      ),
  },
  {
    name: "destroy_permission",
    description: "Delete an existing permission.",
    method: "DELETE",
    path: "/{username}/{type}/{type_id}/acl/{id}",
    operationId: "destroyPermission",
    schema: z.object({ username, type: permType, type_id: permTypeId, id: resourceId }).strict(),
    exec: (c, p) =>
      c.destroyPermission({
        username: str(p, "username"),
        type: str(p, "type"),
        type_id: str(p, "type_id"),
        id: str(p, "id"),
      }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFS.map((def) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (p) => def.exec(client, p)),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
