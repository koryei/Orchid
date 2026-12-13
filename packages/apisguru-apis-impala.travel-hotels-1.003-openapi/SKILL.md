---
name: apisguru-apis-impala-travel-hotels-1-003-openapi
description: Call the Impala Hotel Booking API API (version 1.003, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-impala.travel-hotels-1.003-openapi. Use when a task mentions Impala Hotel Booking API or operations such as listBookings, createBooking, retrieveBooking.
---

# Impala Hotel Booking API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Impala Hotel Booking API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-impala.travel-hotels-1.003-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-impala.travel-hotels-1.003-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.impala.travel/v1`.
4. Authentication: API key (`APIKeyAuthentication`), HTTP Bearer (`paymentAuth`).

## Operations (10)

- `listBookings` — `GET /bookings`: List all bookings
- `createBooking` — `POST /bookings`: Create a booking
- `retrieveBooking` — `GET /bookings/{bookingId}`: Retrieve a booking
- `updateBooking` — `PUT /bookings/{bookingId}`: Change a booking
- `cancelBooking` — `DELETE /bookings/{bookingId}`: Cancel a booking
- `updateBookingContact` — `PUT /bookings/{bookingId}/booking-contact`: Change a booking contact
- `listHotels` — `GET /hotels`: List all hotels
- `retrieveHotel` — `GET /hotels/{hotelId}`: Retrieve a hotel
- `listRatePlansForHotel` — `GET /hotels/{hotelId}/rate-plans`: List all rate plans (rate calendar) for a hotel (Beta endpoint)
- `listRatePlanForHotelForRatePlanId` — `GET /hotels/{hotelId}/rate-plans/{ratePlanId}`: List a rate plan (rate calendar) for a hotel (Beta endpoint).

## Verify

Run `bun test` inside `packages/apisguru-apis-impala.travel-hotels-1.003-openapi/`.
