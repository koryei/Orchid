import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Pims API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-pims.io-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const language = z.enum(["de", "en", "fr"]);
const pageSize = z.number().int().positive().max(500);
const id = z.number().int().positive();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const flag = z.boolean();

const eventSort = z.enum([
  "label",
  "-label",
  "datetime",
  "-datetime",
  "venue_label",
  "-venue_label",
  "city",
  "-city",
]);
const promotionSort = z.enum(["date", "-date", "total_cost", "-total_cost"]);
const dateSort = z.enum(["date", "-date"]);
const labelOrderSort = z.enum(["label", "-label", "order", "-order"]);
const seriesSort = z.enum([
  "label",
  "-label",
  "first_date",
  "-first_date",
  "last_date",
  "-last_date",
]);
const venueSort = z.enum(["label", "-label", "city", "-city", "country", "-country"]);

const eventsFilter = {
  from_datetime: date.optional().describe("Find only the events starting after this date."),
  to_datetime: date.optional().describe("Find only the events starting before this date."),
  city: z.string().min(1).optional().describe("Venue city (or metropolitan area) filter."),
  sort: eventSort.optional().describe("Sort order of the events."),
};

const promotionsFilter = {
  label: z.string().min(1).optional().describe("Promotion label contains this value."),
  from_date: date.optional().describe("Find only the promotions starting after this date."),
  to_date: date.optional().describe("Find only the promotions ending before this date."),
  type: z.string().min(1).optional().describe("Promotion type identifier."),
  family: z.string().min(1).optional().describe("Promotion family identifier."),
  sort: promotionSort.optional().describe("Sort order of the promotions."),
};

const ticketCountsFilter = {
  from_date: date.optional().describe("Find only the ticket counts after this date."),
  to_date: date.optional().describe("Find only the ticket counts before this date."),
  show_ignored: flag.optional().describe("Show ignored categories, price ranges and channels."),
  show_not_approved: flag.optional().describe("Show non-approved ticket counts too."),
  sort: dateSort.optional().describe("Sort order of the ticket counts."),
};

const listMeta = {
  page_size: pageSize.optional().describe("Maximum number of items in the response."),
  acceptLanguage: language.optional().describe("Language used for translatable labels."),
};

const eventId = id.describe("ID of the targeted event.");
const seriesId = id.describe("ID of the targeted series.");
const venueId = id.describe("ID of the targeted venue.");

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

function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve(errorResult(parsed.error));
  }
  return execute(parsed.data).then(textResult, errorResult);
}

function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  handler: (input: unknown) => Promise<McpToolResult>
): McpTool<Schema> {
  return { name, description, method, path, operationId, inputSchema, handler };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const categoriesSchema = z
    .object({
      label: z.string().min(1).optional().describe("Category label filter."),
      show_ignored: flag.optional().describe("Include ignored categories."),
      sort: labelOrderSort.optional().describe("Sort order of the categories."),
      ...listMeta,
    })
    .strict();

  const categorySchema = z.object({ category_id: id.describe("ID of the targeted category."), ...listMeta }).strict();

  const channelsSchema = z
    .object({
      label: z.string().min(1).optional().describe("Channel label filter."),
      show_ignored: flag.optional().describe("Include ignored channels."),
      sort: labelOrderSort.optional().describe("Sort order of the channels."),
      ...listMeta,
    })
    .strict();

  const channelSchema = z.object({ channel_id: id.describe("ID of the targeted channel."), ...listMeta }).strict();

  const eventsSchema = z
    .object({
      label: z.string().min(1).optional().describe("Find only the events whose label contains this value."),
      ...eventsFilter,
      ...listMeta,
    })
    .strict();

  const eventSchema = z.object({ event_id: eventId, ...listMeta }).strict();

  const capacitiesSchema = z
    .object({
      event_id: eventId,
      show_ignored: flag.optional().describe("Include ignored capacities."),
      sort: dateSort.optional().describe("Sort order of the capacities."),
      page_size: listMeta.page_size,
    })
    .strict();

  const capacitySchema = z
    .object({
      event_id: eventId,
      capacity_id: id.describe("ID of the targeted capacity."),
      show_ignored: flag.optional(),
    })
    .strict();

  const eventCategoriesSchema = z
    .object({ event_id: eventId, show_ignored: flag.optional(), page_size: listMeta.page_size })
    .strict();

  const eventCategorySchema = z
    .object({
      event_id: eventId,
      category_id: id.describe("ID of the targeted event category."),
      show_ignored: flag.optional(),
    })
    .strict();

  const eventChannelsSchema = z
    .object({ event_id: eventId, show_ignored: flag.optional(), page_size: listMeta.page_size })
    .strict();

  const eventChannelSchema = z
    .object({ event_id: eventId, channel_id: id.describe("ID of the targeted event channel.") })
    .strict();

  const eventPromotionsSchema = z
    .object({ event_id: eventId, ...promotionsFilter, ...listMeta })
    .strict();

  const ticketCountsSchema = z
    .object({ event_id: eventId, ...ticketCountsFilter, page_size: listMeta.page_size })
    .strict();

  const detailedTicketCountSchema = z
    .object({
      event_id: eventId,
      ticket_count_id: id.describe("ID of the targeted ticket count."),
      show_ignored: flag.optional(),
    })
    .strict();

  const priceRangesSchema = z
    .object({
      label: z.string().min(1).optional().describe("Price range label filter."),
      show_ignored: flag.optional().describe("Include ignored price ranges."),
      sort: labelOrderSort.optional().describe("Sort order of the price ranges."),
      ...listMeta,
    })
    .strict();

  const priceRangeSchema = z
    .object({ price_range_id: id.describe("ID of the targeted price range."), ...listMeta })
    .strict();

  const promotionsSchema = z.object({ ...promotionsFilter, ...listMeta }).strict();

  const promotionSchema = z
    .object({ promotion_id: id.describe("ID of the targeted promotion."), ...listMeta })
    .strict();

  const seriesListSchema = z
    .object({
      label: z.string().min(1).optional().describe("Series label filter."),
      from_date: date.optional().describe("Find only the series starting after this date."),
      to_date: date.optional().describe("Find only the series ending before this date."),
      type: z.enum(["TOU", "LGS"]).optional().describe("Series type filter."),
      sort: seriesSort.optional().describe("Sort order of the series."),
      ...listMeta,
    })
    .strict();

  const seriesSchema = z.object({ series_id: seriesId, ...listMeta }).strict();

  const seriesEventsSchema = z
    .object({ series_id: seriesId, ...eventsFilter, ...listMeta })
    .strict();

  const seriesPromotionsSchema = z
    .object({ series_id: seriesId, ...promotionsFilter, ...listMeta })
    .strict();

  const venuesSchema = z
    .object({
      label: z.string().min(1).optional().describe("Venue label filter."),
      city: z.string().min(1).optional().describe("Venue city filter."),
      country_code: z.string().min(1).optional().describe("ISO 3166-1 alpha-3 country code."),
      type: z.enum(["SAL", "FES"]).optional().describe("Venue type filter."),
      sort: venueSort.optional().describe("Sort order of the venues."),
      ...listMeta,
    })
    .strict();

  const venueSchema = z.object({ venue_id: venueId, ...listMeta }).strict();

  const venueEventsSchema = z
    .object({ venue_id: venueId, ...eventsFilter, ...listMeta })
    .strict();

  return [
    tool(
      "fetch_all_categories",
      "Find all categories of the customer, optionally filtered by label and sorted.",
      "GET",
      "/categories",
      "fetchAllCategories",
      categoriesSchema,
      (input) =>
        run(categoriesSchema, input, (p) =>
          client.fetchAllCategories({
            label: p.label,
            show_ignored: p.show_ignored,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_category",
      "Get one category by ID.",
      "GET",
      "/categories/{category_id}",
      "fetchOneCategory",
      categorySchema,
      (input) =>
        run(categorySchema, input, (p) =>
          client.fetchOneCategory({ category_id: p.category_id, acceptLanguage: p.acceptLanguage })
        )
    ),
    tool(
      "fetch_all_channels",
      "Find all sales channels of the customer.",
      "GET",
      "/channels",
      "fetchAllChannels",
      channelsSchema,
      (input) =>
        run(channelsSchema, input, (p) =>
          client.fetchAllChannels({
            label: p.label,
            show_ignored: p.show_ignored,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_channel",
      "Get one channel by ID.",
      "GET",
      "/channels/{channel_id}",
      "fetchOneChannel",
      channelSchema,
      (input) =>
        run(channelSchema, input, (p) =>
          client.fetchOneChannel({ channel_id: p.channel_id, acceptLanguage: p.acceptLanguage })
        )
    ),
    tool(
      "fetch_all_events",
      "Find all events, filterable by label, dates and city.",
      "GET",
      "/events",
      "fetchAllEvents",
      eventsSchema,
      (input) =>
        run(eventsSchema, input, (p) =>
          client.fetchAllEvents({
            label: p.label,
            from_datetime: p.from_datetime,
            to_datetime: p.to_datetime,
            city: p.city,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_event",
      "Get one event by ID.",
      "GET",
      "/events/{event_id}",
      "fetchOneEvent",
      eventSchema,
      (input) =>
        run(eventSchema, input, (p) =>
          client.fetchOneEvent({ event_id: p.event_id, acceptLanguage: p.acceptLanguage })
        )
    ),
    tool(
      "fetch_all_events_capacities",
      "Find all capacities (seats/places) for one event.",
      "GET",
      "/events/{event_id}/capacities",
      "fetchAllEventsCapacities",
      capacitiesSchema,
      (input) =>
        run(capacitiesSchema, input, (p) =>
          client.fetchAllEventsCapacities({
            event_id: p.event_id,
            show_ignored: p.show_ignored,
            sort: p.sort,
            page_size: p.page_size,
          })
        )
    ),
    tool(
      "fetch_one_event_capacity",
      "Get one capacity of an event by ID.",
      "GET",
      "/events/{event_id}/capacities/{capacity_id}",
      "fetchOneEventCapacity",
      capacitySchema,
      (input) =>
        run(capacitySchema, input, (p) =>
          client.fetchOneEventCapacity({
            event_id: p.event_id,
            capacity_id: p.capacity_id,
            show_ignored: p.show_ignored,
          })
        )
    ),
    tool(
      "fetch_all_events_categories",
      "Find all categories and price ranges for one event.",
      "GET",
      "/events/{event_id}/categories",
      "fetchAllEventsCategories",
      eventCategoriesSchema,
      (input) =>
        run(eventCategoriesSchema, input, (p) =>
          client.fetchAllEventsCategories({
            event_id: p.event_id,
            show_ignored: p.show_ignored,
            page_size: p.page_size,
          })
        )
    ),
    tool(
      "fetch_one_event_category",
      "Get one event category by ID.",
      "GET",
      "/events/{event_id}/categories/{category_id}",
      "fetchOneEventCategory",
      eventCategorySchema,
      (input) =>
        run(eventCategorySchema, input, (p) =>
          client.fetchOneEventCategory({
            event_id: p.event_id,
            category_id: p.category_id,
            show_ignored: p.show_ignored,
          })
        )
    ),
    tool(
      "fetch_all_events_channels",
      "Find all channels for one event.",
      "GET",
      "/events/{event_id}/channels",
      "fetchAllEventsChannels",
      eventChannelsSchema,
      (input) =>
        run(eventChannelsSchema, input, (p) =>
          client.fetchAllEventsChannels({
            event_id: p.event_id,
            show_ignored: p.show_ignored,
            page_size: p.page_size,
          })
        )
    ),
    tool(
      "fetch_one_event_channel",
      "Get one event channel by ID.",
      "GET",
      "/events/{event_id}/channels/{channel_id}",
      "fetchOneEventChannel",
      eventChannelSchema,
      (input) =>
        run(eventChannelSchema, input, (p) =>
          client.fetchOneEventChannel({ event_id: p.event_id, channel_id: p.channel_id })
        )
    ),
    tool(
      "fetch_all_events_promotions",
      "Find all promotions for one event.",
      "GET",
      "/events/{event_id}/promotions",
      "fetchAllEventsPromotions",
      eventPromotionsSchema,
      (input) =>
        run(eventPromotionsSchema, input, (p) =>
          client.fetchAllEventsPromotions({
            event_id: p.event_id,
            label: p.label,
            from_date: p.from_date,
            to_date: p.to_date,
            type: p.type,
            family: p.family,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_all_ticket_counts",
      "Find all ticket counts for one event.",
      "GET",
      "/events/{event_id}/ticket-counts",
      "fetchAllTicketCounts",
      ticketCountsSchema,
      (input) =>
        run(ticketCountsSchema, input, (p) =>
          client.fetchAllTicketCounts({
            event_id: p.event_id,
            from_date: p.from_date,
            to_date: p.to_date,
            show_ignored: p.show_ignored,
            show_not_approved: p.show_not_approved,
            sort: p.sort,
            page_size: p.page_size,
          })
        )
    ),
    tool(
      "fetch_all_detailed_ticket_counts",
      "Find all detailed ticket counts (per channel, category and price range) for one event.",
      "GET",
      "/events/{event_id}/ticket-counts/detailed",
      "fetchAllDetailedTicketCounts",
      ticketCountsSchema,
      (input) =>
        run(ticketCountsSchema, input, (p) =>
          client.fetchAllDetailedTicketCounts({
            event_id: p.event_id,
            from_date: p.from_date,
            to_date: p.to_date,
            show_ignored: p.show_ignored,
            show_not_approved: p.show_not_approved,
            sort: p.sort,
            page_size: p.page_size,
          })
        )
    ),
    tool(
      "fetch_one_detailed_ticket_count",
      "Get one detailed ticket count by ID.",
      "GET",
      "/events/{event_id}/ticket-counts/detailed/{ticket_count_id}",
      "fetchOneDetailedTicketCount",
      detailedTicketCountSchema,
      (input) =>
        run(detailedTicketCountSchema, input, (p) =>
          client.fetchOneDetailedTicketCount({
            event_id: p.event_id,
            ticket_count_id: p.ticket_count_id,
            show_ignored: p.show_ignored,
          })
        )
    ),
    tool(
      "fetch_one_ticket_count",
      "Get one ticket count by ID.",
      "GET",
      "/events/{event_id}/ticket-counts/{ticket_count_id}",
      "fetchOneTicketCount",
      detailedTicketCountSchema,
      (input) =>
        run(detailedTicketCountSchema, input, (p) =>
          client.fetchOneTicketCount({
            event_id: p.event_id,
            ticket_count_id: p.ticket_count_id,
            show_ignored: p.show_ignored,
          })
        )
    ),
    tool(
      "fetch_all_price_ranges",
      "Find all price ranges of the customer.",
      "GET",
      "/price-ranges",
      "fetchAllPriceRanges",
      priceRangesSchema,
      (input) =>
        run(priceRangesSchema, input, (p) =>
          client.fetchAllPriceRanges({
            label: p.label,
            show_ignored: p.show_ignored,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_price_range",
      "Get one price range by ID.",
      "GET",
      "/price-ranges/{price_range_id}",
      "fetchOnePriceRange",
      priceRangeSchema,
      (input) =>
        run(priceRangeSchema, input, (p) =>
          client.fetchOnePriceRange({
            price_range_id: p.price_range_id,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_all_promotions",
      "Find all promotions of the customer.",
      "GET",
      "/promotions",
      "fetchAllPromotions",
      promotionsSchema,
      (input) =>
        run(promotionsSchema, input, (p) =>
          client.fetchAllPromotions({
            label: p.label,
            from_date: p.from_date,
            to_date: p.to_date,
            type: p.type,
            family: p.family,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_promotion",
      "Get one promotion by ID.",
      "GET",
      "/promotions/{promotion_id}",
      "fetchOnePromotion",
      promotionSchema,
      (input) =>
        run(promotionSchema, input, (p) =>
          client.fetchOnePromotion({
            promotion_id: p.promotion_id,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_all_series",
      "Find all series, filterable by label, dates and type.",
      "GET",
      "/series",
      "fetchAllSeries",
      seriesListSchema,
      (input) =>
        run(seriesListSchema, input, (p) =>
          client.fetchAllSeries({
            label: p.label,
            from_date: p.from_date,
            to_date: p.to_date,
            type: p.type,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_series",
      "Get one series by ID.",
      "GET",
      "/series/{series_id}",
      "fetchOneSeries",
      seriesSchema,
      (input) =>
        run(seriesSchema, input, (p) =>
          client.fetchOneSeries({ series_id: p.series_id, acceptLanguage: p.acceptLanguage })
        )
    ),
    tool(
      "fetch_all_series_events",
      "Find all events for one series.",
      "GET",
      "/series/{series_id}/events",
      "fetchAllSeriesEvents",
      seriesEventsSchema,
      (input) =>
        run(seriesEventsSchema, input, (p) =>
          client.fetchAllSeriesEvents({
            series_id: p.series_id,
            from_datetime: p.from_datetime,
            to_datetime: p.to_datetime,
            city: p.city,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_all_series_promotions",
      "Find all promotions for one series.",
      "GET",
      "/series/{series_id}/promotions",
      "fetchAllSeriesPromotions",
      seriesPromotionsSchema,
      (input) =>
        run(seriesPromotionsSchema, input, (p) =>
          client.fetchAllSeriesPromotions({
            series_id: p.series_id,
            label: p.label,
            from_date: p.from_date,
            to_date: p.to_date,
            type: p.type,
            family: p.family,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_all_venues",
      "Find all venues, filterable by label, city, country and type.",
      "GET",
      "/venues",
      "fetchAllVenues",
      venuesSchema,
      (input) =>
        run(venuesSchema, input, (p) =>
          client.fetchAllVenues({
            label: p.label,
            city: p.city,
            country_code: p.country_code,
            type: p.type,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
    tool(
      "fetch_one_venue",
      "Get one venue by ID.",
      "GET",
      "/venues/{venue_id}",
      "fetchOneVenue",
      venueSchema,
      (input) =>
        run(venueSchema, input, (p) =>
          client.fetchOneVenue({ venue_id: p.venue_id, acceptLanguage: p.acceptLanguage })
        )
    ),
    tool(
      "fetch_all_venues_events",
      "Find all events for one venue.",
      "GET",
      "/venues/{venue_id}/events",
      "fetchAllVenuesEvents",
      venueEventsSchema,
      (input) =>
        run(venueEventsSchema, input, (p) =>
          client.fetchAllVenuesEvents({
            venue_id: p.venue_id,
            from_datetime: p.from_datetime,
            to_datetime: p.to_datetime,
            city: p.city,
            sort: p.sort,
            page_size: p.page_size,
            acceptLanguage: p.acceptLanguage,
          })
        )
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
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

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
