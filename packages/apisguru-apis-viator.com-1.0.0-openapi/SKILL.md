---
name: apisguru-apis-viator-com-1-0-0-openapi
description: Call the Viator API Documentation & Specification – Merchant Partners API (version 1.0.0, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-viator.com-1.0.0-openapi. Use when a task mentions Viator API Documentation & Specification – Merchant Partners or operations such as availableProducts, bookingAvailability, bookingAvailabilityDates.
---

# Viator API Documentation & Specification – Merchant Partners

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Viator API Documentation & Specification – Merchant Partners API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-viator.com-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-viator.com-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://viatorapi.viator.com/service`.
4. Authentication: API key (`API-key`), API key (`Legacy-API-key`).

## Operations (25 of 28 shown)

- `availableProducts` — `POST /available/products`: /available/products
- `bookingAvailability` — `POST /booking/availability`: /booking/availability
- `bookingAvailabilityDates` — `GET /booking/availability/dates`: /booking/availability/dates
- `bookingAvailabilityTourgrades` — `POST /booking/availability/tourgrades`: /booking/availability/tourgrades
- `bookingAvailabilityTourgradesPricingmatrix` — `POST /booking/availability/tourgrades/pricingmatrix`: /booking/availability/tourgrades/pricingmatrix
- `bookingBook` — `POST /booking/book`: /booking/book
- `bookingCalculateprice` — `POST /booking/calculateprice`: /booking/calculateprice
- `bookingHotels` — `GET /booking/hotels`: /booking/hotels
- `bookingMybookings` — `GET /booking/mybookings`: /booking/mybookings
- `bookingPastbooking` — `GET /booking/pastbooking`: /booking/pastbooking
- `bookingPricingmatrix` — `POST /booking/pricingmatrix`: /booking/pricingmatrix
- `bookingStatus` — `POST /booking/status`: /booking/status
- `bookingStatusItems` — `POST /booking/status/items`: /booking/status/items
- `bookingVoucher` — `GET /booking/voucher`: /booking/voucher
- `cancellationReasons` — `GET /bookings/cancel-reasons`: /bookings/cancel-reasons
- `cancelBooking` — `POST /bookings/{booking-reference}/cancel`: /bookings/{booking-reference}/cancel
- `cancelBookingQuote` — `GET /bookings/{booking-reference}/cancel-quote`: /bookings/{booking-reference}/cancel-quote
- `healthCheck` — `GET /health/check`: /health/check
- `merchantCancellation` — `POST /merchant/cancellation`: /merchant/cancellation
- `product` — `GET /product`: /product
- `productPhotos` — `GET /product/photos`: /product/photos
- `productReviews` — `GET /product/reviews`: /product/reviews
- `searchFreetext` — `POST /search/freetext`: /search/freetext
- `searchProducts` — `POST /search/products`: /search/products
- `searchProductsCodes` — `POST /search/products/codes`: /search/products/codes

## Verify

Run `bun test` inside `packages/apisguru-apis-viator.com-1.0.0-openapi/`.
