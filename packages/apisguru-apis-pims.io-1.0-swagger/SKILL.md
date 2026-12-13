---
name: apisguru-apis-pims-io-1-0-swagger
description: Call the Pims ticketing API (version 1.0, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-pims.io-1.0-swagger. Use when a task mentions Pims, events, series, venues, ticket counts or promotions, or operations such as fetchAllEvents, fetchAllTicketCounts, fetchAllVenues.
---

# Pims

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs data from the Pims API: the private API of [Pims](https://pims.io), software used by venues and promoters to manage shows and ticketing. It gives you a typed, dependency-free client or ready-made MCP tools instead of hand-written HTTP calls.

Typical requests that should trigger it:

- "List the events at the Zénith de Nantes" or "find events by label, city or date" → `fetchAllEvents`, `fetchAllVenuesEvents`, `fetchAllSeriesEvents`.
- "What are the ticket counts (sales figures) for this event?" → `fetchAllTicketCounts`, or `fetchAllDetailedTicketCounts` for a breakdown per channel, category and price range.
- "Show the promotions attached to this event or series" → `fetchAllEventsPromotions`, `fetchAllSeriesPromotions`.
- "What is the capacity of this event?" → `fetchAllEventsCapacities`, `fetchOneEventCapacity`.
- "Which venues or series are on this customer's account?" → `fetchAllVenues`, `fetchAllSeries`.
- "List the categories, channels or price ranges" → `fetchAllCategories`, `fetchAllChannels`, `fetchAllPriceRanges`.
- "Fetch one record by its ID" → any `fetchOne*` operation, such as `fetchOneEvent`, `fetchOneVenue` or `fetchOnePromotion`.

Do not use it for API operations that are not in the list below: this SDK has no create, update or delete calls, because every operation of the document is a `GET`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-pims.io-1.0-swagger/src/client.ts`. Import `createClient` or `OrchidClient`; `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-pims.io-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER.callTool(name, input)` runs one by name (for example `fetch_all_venues`).
3. Base URL: `https://demo.pims.io/api`. Each customer has its own domain, so pass `baseUrl` for anything else.
4. Authentication: HTTP Basic (`BasicAuth`). Pass `username` and `password` to the client and keep them in the environment.
5. Pagination: collection responses return 25 items by default; pass `page_size` for more.
6. Language: pass `acceptLanguage` (`de`, `en` or `fr`) to translate labels.

## Operations (28)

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
- `fetchAllVenues` — `GET /venues`: Find all venues
- `fetchOneVenue` — `GET /venues/{venue_id}`: Get one venue by ID
- `fetchAllVenuesEvents` — `GET /venues/{venue_id}/events`: Find all events for one venue

## Verify

Run `bun test` inside `packages/apisguru-apis-pims.io-1.0-swagger/`.
