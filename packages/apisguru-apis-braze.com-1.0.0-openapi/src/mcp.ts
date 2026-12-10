/**
 * Semantic MCP server for the Braze REST API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { BrazeClient, QueryValue } from "./client";

/** Braze identifier parameter (campaign, canvas, segment, card, template...). */
const idParam = (description: string): z.ZodOptional<z.ZodString> =>
  z.string().min(1).describe(description).optional();

/** ISO 8601 timestamp parameter. */
const dateParam = (description: string): z.ZodOptional<z.ZodString> =>
  z.string().min(1).describe(description).optional();

/** Bounded integer parameter. */
const intParam = (min: number, max: number, description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(min).max(max).describe(description).optional();

/** Non-negative integer parameter. */
const offsetParam = (description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(0).describe(description).optional();

/** Boolean flag parameter. */
const boolParam = (description: string): z.ZodOptional<z.ZodBoolean> =>
  z.boolean().describe(description).optional();

/** Sort direction parameter. */
const sortParam = (): z.ZodOptional<z.ZodEnum<["asc", "desc"]>> =>
  z.enum(["asc", "desc"]).describe("Sort direction: asc (oldest first) or desc (newest first).").optional();

/** Time unit parameter. */
const unitParam = (): z.ZodOptional<z.ZodEnum<["day", "hour"]>> =>
  z.enum(["day", "hour"]).describe("Granularity of the returned data points.").optional();

/** Filter for objects edited after the given ISO 8601 timestamp. */
const lastEditParam = (): z.ZodOptional<z.ZodString> =>
  z.string().min(1).describe("Only return objects edited after this ISO 8601 timestamp.").optional();

/** One or many Braze external identifiers. */
const idListParam = (description: string): z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodArray<z.ZodString>]>> =>
  z
    .union([z.string().min(1), z.array(z.string().min(1)).max(50)])
    .describe(description)
    .optional();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: BrazeClient, args: unknown) => Promise<unknown>;
}

interface QueryToolConfig<K extends string> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: z.ZodType<Partial<Record<K, QueryValue>>>;
  run: (client: BrazeClient, query: Partial<Record<K, QueryValue>>) => Promise<unknown>;
}

/** Build an MCP tool backed by an SDK query-parameter method. */
function queryTool<K extends string>(config: QueryToolConfig<K>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (client, args) => config.run(client, config.schema.parse(args ?? {})),
  };
}

/** KPI series query shared by the four KPI endpoints. */
const kpiQuery = z
  .object({
    length: intParam(1, 100, "Max number of days before ending_at to include in the series."),
    ending_at: dateParam("ISO 8601 point in time when the data series should end."),
    app_id: idParam("App API identifier; omit to aggregate every app in the app group."),
  })
  .strict();

/** Canvas analytics query shared by the series and summary endpoints. */
const canvasAnalyticsQuery = z
  .object({
    canvas_id: idParam("Canvas API identifier."),
    ending_at: dateParam("ISO 8601 date on which the data export should end."),
    starting_at: dateParam("ISO 8601 date on which the data export should begin."),
    length: intParam(1, 14, "Max number of days before ending_at to include in the series."),
    include_variant_breakdown: boolParam("Whether to include variant statistics."),
    include_step_breakdown: boolParam("Whether to include step statistics."),
    include_deleted_step_data: boolParam("Whether to include statistics for deleted steps."),
  })
  .strict();

/** Pagination query shared by the content block and email template endpoints. */
const inventoryQuery = z
  .object({
    modified_after: dateParam("Only return objects updated at or after this ISO 8601 time."),
    modified_before: dateParam("Only return objects updated at or before this ISO 8601 time."),
    limit: intParam(1, 1000, "Maximum number of objects to return."),
    offset: offsetParam("Number of objects to skip before returning results."),
  })
  .strict();

/** Recipient object accepted by API-triggered messaging. */
export const recipientSchema = z
  .object({
    external_user_id: idParam("External user identifier of the recipient."),
    user_alias: z
      .union([z.string().min(1), z.record(z.string())])
      .describe("User alias of the recipient.")
      .optional(),
    trigger_properties: z
      .record(z.unknown())
      .describe("Personalization key/value pairs for the recipient.")
      .optional(),
    canvas_entry_properties: z
      .record(z.unknown())
      .describe("Canvas entry properties for the recipient.")
      .optional(),
  })
  .strict();

/** Schedule object accepted by API-triggered messaging. */
export const scheduleSpecSchema = z
  .object({
    time: dateParam("ISO 8601 time at which the message should be sent."),
    in_local_time: boolParam("Delivery time is interpreted in each recipient's local time zone."),
    at_optimal_time: boolParam("Deliver at each recipient's optimal engagement time."),
  })
  .strict();

/** Request body of the API-triggered Canvas scheduling endpoint. */
export const scheduleCanvasSchema = z
  .object({
    canvas_id: idParam("Canvas API identifier."),
    send_id: idParam("Send identifier used to group the analytics of this send."),
    recipients: z.array(recipientSchema).describe("Recipients of the message.").optional(),
    audience: z.record(z.unknown()).describe("Connected audience filters for the send.").optional(),
    broadcast: boolParam("Send to the entire audience instead of an explicit recipient list."),
    trigger_properties: z
      .record(z.unknown())
      .describe("Personalization key/value pairs for the send.")
      .optional(),
    canvas_entry_properties: z
      .record(z.unknown())
      .describe("Properties available to the first Canvas step.")
      .optional(),
    schedule: scheduleSpecSchema.optional(),
  })
  .strict();

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  queryTool<"campaign_id" | "length" | "ending_at">({
    name: "campaign_analytics",
    description: "Retrieve a daily series of send, open, click and conversion statistics for a campaign.",
    method: "GET",
    path: "/campaigns/data_series",
    operationId: "campaignAnalytics",
    schema: z
      .object({
        campaign_id: idParam("Campaign API identifier."),
        length: intParam(1, 100, "Max number of days before ending_at to include in the series."),
        ending_at: dateParam("ISO 8601 date on which the data series should end."),
      })
      .strict(),
    run: (client, query) => client.campaignAnalytics(query),
  }),
  queryTool<"campaign_id">({
    name: "campaign_details",
    description: "Retrieve metadata, message variations and conversion behaviours of one campaign.",
    method: "GET",
    path: "/campaigns/details",
    operationId: "campaignDetails",
    schema: z.object({ campaign_id: idParam("Campaign API identifier.") }).strict(),
    run: (client, query) => client.campaignDetails(query),
  }),
  queryTool<"page" | "include_archived" | "sort_direction" | "last_edit.time[gt]">({
    name: "campaign_list",
    description: "Export a paged list of campaigns with their name, API identifier and tags.",
    method: "GET",
    path: "/campaigns/list",
    operationId: "campaignList",
    schema: z
      .object({
        page: offsetParam("Page of campaigns to return (100 per page)."),
        include_archived: boolParam("Whether to include archived campaigns."),
        sort_direction: sortParam(),
        "last_edit.time[gt]": lastEditParam(),
      })
      .strict(),
    run: (client, query) => client.campaignList(query),
  }),
  queryTool<
    | "canvas_id"
    | "ending_at"
    | "starting_at"
    | "length"
    | "include_variant_breakdown"
    | "include_step_breakdown"
    | "include_deleted_step_data"
  >({
    name: "canvas_data_series",
    description: "Export the time series statistics of a Canvas, optionally broken down by variant and step.",
    method: "GET",
    path: "/canvas/data_series",
    operationId: "canvasDataSeriesAnalytics",
    schema: canvasAnalyticsQuery,
    run: (client, query) => client.canvasDataSeriesAnalytics(query),
  }),
  queryTool<
    | "canvas_id"
    | "ending_at"
    | "starting_at"
    | "length"
    | "include_variant_breakdown"
    | "include_step_breakdown"
    | "include_deleted_step_data"
  >({
    name: "canvas_data_summary",
    description: "Export rolled-up time series totals for a Canvas as a single summary.",
    method: "GET",
    path: "/canvas/data_summary",
    operationId: "canvasDataAnalyticsSummary",
    schema: canvasAnalyticsQuery,
    run: (client, query) => client.canvasDataAnalyticsSummary(query),
  }),
  queryTool<"canvas_id">({
    name: "canvas_details",
    description: "Export metadata about a Canvas: name, creation date, status, variants and steps.",
    method: "GET",
    path: "/canvas/details",
    operationId: "canvasDetails",
    schema: z.object({ canvas_id: idParam("Canvas API identifier.") }).strict(),
    run: (client, query) => client.canvasDetails(query),
  }),
  queryTool<"page" | "include_archived" | "sort_direction" | "last_edit.time[gt]">({
    name: "canvas_list",
    description: "Export a paged list of Canvases with their name, API identifier and tags.",
    method: "GET",
    path: "/canvas/list",
    operationId: "canvasList",
    schema: z
      .object({
        page: offsetParam("Page of Canvases to return (100 per page)."),
        include_archived: boolParam("Whether to include archived Canvases."),
        sort_direction: sortParam(),
        "last_edit.time[gt]": lastEditParam(),
      })
      .strict(),
    run: (client, query) => client.canvasList(query),
  }),
  {
    name: "schedule_api_triggered_canvas",
    description: "Trigger an API-triggered Canvas, scheduling delivery up to 90 days in advance.",
    method: "POST",
    path: "/canvas/trigger/schedule/create",
    operationId: "scheduleApiTriggeredCanvases",
    inputSchema: scheduleCanvasSchema,
    handler: async (client, args) =>
      client.scheduleApiTriggeredCanvases(scheduleCanvasSchema.parse(args ?? {})),
  },
  queryTool<"content_block_id" | "include_inclusion_data">({
    name: "content_block_info",
    description: "Retrieve information about an existing content block, optionally with inclusion data.",
    method: "GET",
    path: "/content_blocks/info",
    operationId: "seeContentBlockInformation",
    schema: z
      .object({
        content_block_id: idParam("Content block API identifier."),
        include_inclusion_data: boolParam("Return the message variation IDs that include this block."),
      })
      .strict(),
    run: (client, query) => client.seeContentBlockInformation(query),
  }),
  queryTool<"modified_after" | "modified_before" | "limit" | "offset">({
    name: "content_block_list",
    description: "List existing content blocks, optionally filtered by last-modified time.",
    method: "GET",
    path: "/content_blocks/list",
    operationId: "listAvailableContentBlocks",
    schema: inventoryQuery,
    run: (client, query) => client.listAvailableContentBlocks(query),
  }),
  queryTool<"start_date" | "end_date" | "limit" | "offset" | "email">({
    name: "email_hard_bounces",
    description: "Pull the email addresses that hard bounced your messages within a time window.",
    method: "GET",
    path: "/email/hard_bounces",
    operationId: "queryHardBouncedEmails",
    schema: z
      .object({
        start_date: dateParam("Start of the range in YYYY-MM-DD format."),
        end_date: dateParam("End of the range in YYYY-MM-DD format."),
        limit: intParam(1, 500, "Maximum number of results to return."),
        offset: offsetParam("Number of results to skip."),
        email: z.string().email().describe("Return the bounce state of this single address.").optional(),
      })
      .strict(),
    run: (client, query) => client.queryHardBouncedEmails(query),
  }),
  queryTool<"start_date" | "end_date" | "limit" | "offset" | "sort_direction" | "email">({
    name: "email_unsubscribes",
    description: "Return the email addresses that unsubscribed within a time window.",
    method: "GET",
    path: "/email/unsubscribes",
    operationId: "queryListOfUnsubscribedEmailAddresses",
    schema: z
      .object({
        start_date: dateParam("Start of the range in YYYY-MM-DD format."),
        end_date: dateParam("End of the range in YYYY-MM-DD format."),
        limit: intParam(2, 500, "Maximum number of results to return."),
        offset: offsetParam("Number of results to skip."),
        sort_direction: sortParam(),
        email: z.string().email().describe("Return the unsubscribe state of this single address.").optional(),
      })
      .strict(),
    run: (client, query) => client.queryListOfUnsubscribedEmailAddresses(query),
  }),
  queryTool<"event" | "length" | "unit" | "ending_at" | "app_id" | "segment_id">({
    name: "custom_events_analytics",
    description: "Retrieve a series of occurrences of one custom event over a time period.",
    method: "GET",
    path: "/events/data_series",
    operationId: "customEventsAnalytics",
    schema: z
      .object({
        event: idParam("Name of the custom event."),
        length: intParam(1, 100, "Max number of units before ending_at to include in the series."),
        unit: unitParam(),
        ending_at: dateParam("ISO 8601 point in time when the series should end."),
        app_id: idParam("App API identifier to limit analytics to one app."),
        segment_id: idParam("Segment API identifier to limit analytics to one segment."),
      })
      .strict(),
    run: (client, query) => client.customEventsAnalytics(query),
  }),
  queryTool<"page">({
    name: "custom_events_list",
    description: "Export a paged list of the custom event names recorded for your app.",
    method: "GET",
    path: "/events/list",
    operationId: "customEventsList",
    schema: z.object({ page: offsetParam("Page of event names to return (250 per page).") }).strict(),
    run: (client, query) => client.customEventsList(query),
  }),
  queryTool<"card_id" | "length" | "unit" | "ending_at">({
    name: "news_feed_card_analytics",
    description: "Retrieve a daily series of engagement statistics for one news feed card.",
    method: "GET",
    path: "/feed/data_series",
    operationId: "newsFeedCardAnalytics",
    schema: z
      .object({
        card_id: idParam("Card API identifier."),
        length: intParam(1, 100, "Max number of units before ending_at to include in the series."),
        unit: unitParam(),
        ending_at: dateParam("ISO 8601 date on which the series should end."),
      })
      .strict(),
    run: (client, query) => client.newsFeedCardAnalytics(query),
  }),
  queryTool<"card_id">({
    name: "news_feed_card_details",
    description: "Retrieve relevant information about one news feed card.",
    method: "GET",
    path: "/feed/details",
    operationId: "newsFeedCardsDetails",
    schema: z.object({ card_id: idParam("Card API identifier.") }).strict(),
    run: (client, query) => client.newsFeedCardsDetails(query),
  }),
  queryTool<"page" | "include_archived" | "sort_direction">({
    name: "news_feed_card_list",
    description: "Export a paged list of news feed cards with their name and API identifier.",
    method: "GET",
    path: "/feed/list",
    operationId: "newsFeedCardsList",
    schema: z
      .object({
        page: offsetParam("Page of cards to return (100 per page)."),
        include_archived: boolParam("Whether to include archived cards."),
        sort_direction: sortParam(),
      })
      .strict(),
    run: (client, query) => client.newsFeedCardsList(query),
  }),
  queryTool<"length" | "ending_at" | "app_id">({
    name: "kpi_daily_active_users",
    description: "Retrieve a daily series of unique daily active users.",
    method: "GET",
    path: "/kpi/dau/data_series",
    operationId: "dailyActiveUsersByDate",
    schema: kpiQuery,
    run: (client, query) => client.dailyActiveUsersByDate(query),
  }),
  queryTool<"length" | "ending_at" | "app_id">({
    name: "kpi_monthly_active_users",
    description: "Retrieve a daily series of unique active users over a 30-day rolling window.",
    method: "GET",
    path: "/kpi/mau/data_series",
    operationId: "monthlyActiveUsersForLast30Days",
    schema: kpiQuery,
    run: (client, query) => client.monthlyActiveUsersForLast30Days(query),
  }),
  queryTool<"length" | "ending_at" | "app_id">({
    name: "kpi_new_users",
    description: "Retrieve a daily series of new users.",
    method: "GET",
    path: "/kpi/new_users/data_series",
    operationId: "dailyNewUsersByDate",
    schema: kpiQuery,
    run: (client, query) => client.dailyNewUsersByDate(query),
  }),
  queryTool<"length" | "ending_at" | "app_id">({
    name: "kpi_uninstalls",
    description: "Retrieve a daily series of app uninstalls.",
    method: "GET",
    path: "/kpi/uninstalls/data_series",
    operationId: "kpIsForDailyAppUninstallsByDate",
    schema: kpiQuery,
    run: (client, query) => client.kpisForDailyAppUninstallsByDate(query),
  }),
  queryTool<"end_time">({
    name: "scheduled_broadcasts",
    description: "List upcoming scheduled Campaigns and entry Canvases before a given end time.",
    method: "GET",
    path: "/messages/scheduled_broadcasts",
    operationId: "getUpcomingScheduledCampaignsAndCanvases",
    schema: z.object({ end_time: dateParam("ISO 8601 end of the range to inspect.") }).strict(),
    run: (client, query) => client.getUpcomingScheduledCampaignsAndCanvases(query),
  }),
  queryTool<"segment_id" | "length" | "ending_at">({
    name: "segment_analytics",
    description: "Retrieve a daily series of the size of a segment over time.",
    method: "GET",
    path: "/segments/data_series",
    operationId: "segmentAnalytics",
    schema: z
      .object({
        segment_id: idParam("Segment API identifier."),
        length: intParam(1, 100, "Max number of days before ending_at to include in the series."),
        ending_at: dateParam("ISO 8601 point in time when the series should end."),
      })
      .strict(),
    run: (client, query) => client.segmentAnalytics(query),
  }),
  queryTool<"segment_id">({
    name: "segment_details",
    description: "Retrieve relevant information about one segment.",
    method: "GET",
    path: "/segments/details",
    operationId: "segmentDetails",
    schema: z.object({ segment_id: idParam("Segment API identifier.") }).strict(),
    run: (client, query) => client.segmentDetails(query),
  }),
  queryTool<"page" | "sort_direction">({
    name: "segment_list",
    description: "Export a paged list of segments with their name and analytics tracking flag.",
    method: "GET",
    path: "/segments/list",
    operationId: "segmentList",
    schema: z
      .object({
        page: offsetParam("Page of segments to return (100 per page)."),
        sort_direction: sortParam(),
      })
      .strict(),
    run: (client, query) => client.segmentList(query),
  }),
  queryTool<"campaign_id" | "send_id" | "length" | "ending_at">({
    name: "send_analytics",
    description: "Retrieve a daily series of statistics for a tracked send identifier.",
    method: "GET",
    path: "/sends/data_series",
    operationId: "sendAnalytics",
    schema: z
      .object({
        campaign_id: idParam("Campaign API identifier."),
        send_id: idParam("Send API identifier."),
        length: intParam(1, 100, "Max number of days before ending_at to include in the series."),
        ending_at: dateParam("ISO 8601 date on which the series should end."),
      })
      .strict(),
    run: (client, query) => client.sendAnalytics(query),
  }),
  queryTool<"length" | "unit" | "ending_at" | "app_id" | "segment_id">({
    name: "app_sessions_by_time",
    description: "Retrieve a series of the number of sessions for your app over a time period.",
    method: "GET",
    path: "/sessions/data_series",
    operationId: "appSessionsByTime",
    schema: z
      .object({
        length: intParam(1, 100, "Max number of units before ending_at to include in the series."),
        unit: unitParam(),
        ending_at: dateParam("ISO 8601 point in time when the series should end."),
        app_id: idParam("App API identifier to limit analytics to one app."),
        segment_id: idParam("Segment API identifier to limit analytics to one segment."),
      })
      .strict(),
    run: (client, query) => client.appSessionsByTime(query),
  }),
  queryTool<"subscription_group_id" | "external_id" | "phone">({
    name: "subscription_group_status",
    description: "Get the subscription state of a user in an SMS subscription group.",
    method: "GET",
    path: "/subscription/status/get",
    operationId: "listUser'sSubscriptionGroupStatusSms",
    schema: z
      .object({
        subscription_group_id: idParam("Subscription group identifier."),
        external_id: idListParam("External identifier(s) of the user."),
        phone: idListParam("Phone number(s) of the user in E.164 format."),
      })
      .strict(),
    run: (client, query) => client.subscriptionGroupStatus(query),
  }),
  queryTool<"external_id" | "limit" | "offset" | "phone">({
    name: "subscription_user_status",
    description: "List the subscription groups of a user.",
    method: "GET",
    path: "/subscription/user/status",
    operationId: "listUser'sSubscriptionGroupSms",
    schema: z
      .object({
        external_id: idListParam("External identifier(s) of the user."),
        limit: intParam(1, 100, "Maximum number of results to return."),
        offset: offsetParam("Number of results to skip."),
        phone: idListParam("Phone number(s) of the user in E.164 format."),
      })
      .strict(),
    run: (client, query) => client.subscriptionUserStatus(query),
  }),
  queryTool<"email_template_id">({
    name: "email_template_info",
    description: "Retrieve information about one email template.",
    method: "GET",
    path: "/templates/email/info",
    operationId: "seeEmailTemplateInformation",
    schema: z.object({ email_template_id: idParam("Email template API identifier.") }).strict(),
    run: (client, query) => client.seeEmailTemplateInformation(query),
  }),
  queryTool<"modified_after" | "modified_before" | "limit" | "offset">({
    name: "email_template_list",
    description: "List the available email templates, optionally filtered by last-modified time.",
    method: "GET",
    path: "/templates/email/list",
    operationId: "listAvailableEmailTemplates",
    schema: inventoryQuery,
    run: (client, query) => client.listAvailableEmailTemplates(query),
  }),
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: BrazeClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client. */
export function createMcpServer(client: BrazeClient): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
