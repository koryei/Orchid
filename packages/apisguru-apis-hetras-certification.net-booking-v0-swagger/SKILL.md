---
name: apisguru-apis-hetras-certification-net-booking-v0-swagger
description: Call the hetras Booking API Version 0 API (version v0, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hetras-certification.net-booking-v0-swagger. Use when a task mentions hetras Booking API Version 0 or operations such as AddonsGet, AvailabilityGet, BlocksGetBlocksAsync.
---

# hetras Booking API Version 0

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the hetras Booking API Version 0 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hetras-certification.net-booking-v0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hetras-certification.net-booking-v0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hetras-certification.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (19)

- `AddonsGet` — `GET /api/booking/v0/addons`: Get a list of offers for addon services for the specified guest stay details.
- `AvailabilityGet` — `GET /api/booking/v0/availability`: Gets the availability and occupancy for a specific hotel and timespan.
- `BlocksGetBlocksAsync` — `GET /api/booking/v0/blocks`: Gets a list of blocks.
- `BlocksGetBlocksCountAsync` — `GET /api/booking/v0/blocks/$count`: Get total blocks count that match the given filter criteria.
- `BlocksGetSingleBlockAsync` — `GET /api/booking/v0/blocks/{blockCode}`: Gets the details for a specific block.
- `BookingsGetBookings` — `GET /api/booking/v0/bookings`: Find bookings matching the given filter criteria.
- `BookingsCreateBooking` — `POST /api/booking/v0/bookings`: Create a new booking.
- `BookingsGetBookingsCount` — `GET /api/booking/v0/bookings/$count`: Get total count of bookings matchung the given filter criteria.
- `BookingsGetBooking` — `GET /api/booking/v0/bookings/{confirmationId}`: Load all reservations for one booking by confirmation id.
- `BookingsGetReservation` — `GET /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}`: Load a specific reservation from a booking.
- `BookingsPatch` — `PATCH /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}`: Partially updates a reservation.
- `BookingsPostRoomAssignment` — `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/assign_room`: Assign a room to a reservation.
- `BookingsCancelReservation` — `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/cancel`: Cancel one reservation.
- `BookingsCheckIn` — `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_in`: Performs a check in operation for a reservation.
- `BookingsCheckOut` — `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/check_out`: Performs a check out operation for a reservation.
- `BookingsPaymentToken` — `PUT /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/payment_token`: Post a payment token for a reservation.
- `BookingsTerminalAuthorization` — `POST /api/booking/v0/bookings/{confirmationId}/reservations/{reservationNumber}/pre_authorize`: Performs a chip and pin credit card authorization for a reservation.
- `DailyRatesGetDailyRates` — `GET /api/booking/v0/daily_rates`: Get a list of daily rates given a hotel Id, a channel code and a date range.
- `RatesGet` — `GET /api/booking/v0/rates`: Get a list of room offers for the specified guest stay details.

## Verify

Run `bun test` inside `packages/apisguru-apis-hetras-certification.net-booking-v0-swagger/`.
