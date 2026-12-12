---
name: apisguru-apis-pims-io-1-0-swagger
description: Call the Pims API (version 1.0, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pims.io-1.0-swagger. Use when a task mentions Pims or operations such as fetchAllCategories, fetchOneCategory, fetchAllChannels.
---

# Pims

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Pims API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pims.io-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pims.io-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://demo.pims.io/api`.
4. Authentication: HTTP Basic (`BasicAuth`).

## Operations (25 of 28 shown)

- `fetchAllCategories` — `GET /categories`: Find all categories
- `fetchOneCategory` — `GET /categories/{category_id}`: Get one category by ID
- `fetchAllChannels` — `GET /channels`: Find all channels
- `fetchOneChannel` — `GET /channels/{channel_id}`: Get one channel by ID
- `fetchAllEvents` — `GET /events`: Find all events
- `fetchOneEvent` — `GET /events/{event_id}`: Get one event by ID
- `fetchAllEventsCapacities` — `GET /events/{event_id}/capacities`: Find all capacities for one event
- `fetchOneEventCapacity` — `GET /events/{event_id}/capacities/{capacity_id}`: Get one capacity by ID
- `fetchAllEventsCategories` — `GET /events/{event_id}/categories`: Find all categories for one event
- `fetchOneEventCategory` — `GET /events/{event_id}/categories/{category_id}`: Get one event category by ID
- `fetchAllEventsChannels` — `GET /events/{event_id}/channels`: Find all channels for one event
- `fetchOneEventChannel` — `GET /events/{event_id}/channels/{channel_id}`: Get one event channel by ID
- `fetchAllEventsPromotions` — `GET /events/{event_id}/promotions`: Find all promotions for one event
- `fetchAllTicketCounts` — `GET /events/{event_id}/ticket-counts`: Find all ticket counts for one event
- `fetchAllDetailedTicketCounts` — `GET /events/{event_id}/ticket-counts/detailed`: Find all detailed ticket counts for one event
- `fetchOneDetailedTicketCount` — `GET /events/{event_id}/ticket-counts/detailed/{ticket_count_id}`: Get one detailed ticket count by ID
- `fetchOneTicketCount` — `GET /events/{event_id}/ticket-counts/{ticket_count_id}`: Get one ticket count by ID
- `fetchAllPriceRanges` — `GET /price-ranges`: Find all price ranges
- `fetchOnePriceRange` — `GET /price-ranges/{price_range_id}`: Get one price range by ID
- `fetchAllPromotions` — `GET /promotions`: Find all promotions
- `fetchOnePromotion` — `GET /promotions/{promotion_id}`: Get one promotion by ID
- `fetchAllSeries` — `GET /series`: Find all series
- `fetchOneSeries` — `GET /series/{series_id}`: Get one series by ID
- `fetchAllSeriesEvents` — `GET /series/{series_id}/events`: Find all events for one series
- `fetchAllSeriesPromotions` — `GET /series/{series_id}/promotions`: Find all promotions for one series

## Verify

Run `bun test` inside `packages/apisguru-apis-pims.io-1.0-swagger/`.
