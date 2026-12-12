---
name: apisguru-apis-lufthansa-com-partner-1-0-openapi
description: Call the LH Partner API API (version 1.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-lufthansa.com-partner-1.0-openapi. Use when a task mentions LH Partner API or operations such as Baggage Trip and Contact, All Fares, Best Fares.
---

# LH Partner API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LH Partner API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-lufthansa.com-partner-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-lufthansa.com-partner-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.lufthansa.com/v1`.
4. Authentication: OAuth 2.0 (`auth`).

## Operations (16)

- `Baggage Trip and Contact` — `GET /baggage/baggagetripandcontact/{searchID}`: Baggage Trip and Contact
- `All Fares` — `GET /offers/fares/allfares`: All Fares
- `Best Fares` — `GET /offers/fares/bestfares`: Best Fares
- `Deep Links` — `GET /offers/fares/deeplink`: Deep Links
- `LH Deep Links - FFP` — `GET /offers/fares/deeplink/ffp`: LH Deep Links - FFP
- `LH Deep Links - ITCO` — `GET /offers/fares/deeplink/itco`: LH Deep Links - ITCO
- `Fares` — `GET /offers/fares/fares`: Fares
- `Lowest Fares` — `GET /offers/fares/lowestfares`: Lowest Fares
- `Fares Subscriptions` — `GET /offers/fares/subscriptions`: Fares Subscriptions
- `OND Route` — `GET /offers/ond/route/{origin}/{destination}`: OND Route
- `OND Status` — `GET /offers/ond/status`: OND Status
- `Top OND` — `GET /offers/ond/top`: Top OND
- `Orders` — `GET /orders/orders/{orderID}/{name}`: Orders
- `Auto Check-In` — `PUT /preflight/autocheckin/{ticketnumber}`: Auto Check-In
- `Price Offers` — `GET /promotions/priceoffers/flights/ond/{origin}/{destination}`: Price Offers
- `Seat Details` — `GET /references/seatdetails/{aircraftCode}/{cabinCode}`: Seat Details

## Verify

Run `bun test` inside `packages/apisguru-apis-lufthansa.com-partner-1.0-openapi/`.
