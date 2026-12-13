---
name: apisguru-apis-hetras-certification-net-hotel-v0-swagger
description: Call the hetras Hotel API Version 0 API (version v0, 21 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hetras-certification.net-hotel-v0-swagger. Use when a task mentions hetras Hotel API Version 0 or operations such as HotelsGetHotels, HotelsGetHotel, CodesGetCodes.
---

# hetras Hotel API Version 0

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the hetras Hotel API Version 0 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hetras-certification.net-hotel-v0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hetras-certification.net-hotel-v0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.hetras-certification.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (21)

- `HotelsGetHotels` — `GET /api/hotel/v0/hotels`: Get a list of all the hotels of a chain your application has access to.
- `HotelsGetHotel` — `GET /api/hotel/v0/hotels/{hotelId}`: Get the details of the hotel with the speccified hotel id.
- `CodesGetCodes` — `GET /api/hotel/v0/hotels/{hotelId}/codes`: Get a list of codes for the specified hotel either filtered by type or code.
- `CodesGetCode` — `GET /api/hotel/v0/hotels/{hotelId}/codes/{id}`: Get all the details for a specific code available for the hotel.
- `RatePlansGetRateplans` — `GET /api/hotel/v0/hotels/{hotelId}/rateplans`: Get a list of rateplans for the specified hotel id matching the filter criteria.
- `RatePlansGetRateplansCount` — `GET /api/hotel/v0/hotels/{hotelId}/rateplans/$count`: Get the count of all rateplans in the hotel matching the given filter criteria.
- `RatePlansBatchUpdateRates` — `PUT /api/hotel/v0/hotels/{hotelId}/rateplans/batch/$rates`: Update a list of base rateplans for a given period and a given base price for single occupancy.
- `RatePlansGetRateplan` — `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}`: Get all the details for a specific rateplan in the hotel.
- `RatePlansGetRates` — `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates`: Get the setup of the daily rates for a specific rateplan and a defined timeperiod.
- `RatePlansPatchRates` — `PATCH /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates`: Partially update a rate of the specified rateplan for the defined time period.
- `RatePlansGetRatesCount` — `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/$count`: Get the count of all active and loaded daily rates for the defined rateplan in a specified time…
- `RatePlansGetRate` — `GET /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}`: Get the setup of a daily rate for a specific business day and rateplan.
- `RatePlansPatchRate` — `PATCH /api/hotel/v0/hotels/{hotelId}/rateplans/{rateplanCode}/rates/{businessDay}`: Partially update a rate of the specified rateplan for a defined business day.
- `RoomTypesGetRoomTypes` — `GET /api/hotel/v0/hotels/{hotelId}/room_types`: Get a list with the details of all room types for for the specified hotel id.
- `RoomTypesGetRoomType` — `GET /api/hotel/v0/hotels/{hotelId}/room_types/{code}`: Get all the details for a specific room type in the hotel.
- `RoomsGetRooms` — `GET /api/hotel/v0/hotels/{hotelId}/rooms`: Get a list of rooms using the provided filtering and pagination criteria.
- `RoomsGetRoomsCount` — `GET /api/hotel/v0/hotels/{hotelId}/rooms/$count`: Get the count of all rooms in the hotel matching the given filter criteria.
- `RoomsGetAvailableRooms` — `GET /api/hotel/v0/hotels/{hotelId}/rooms/available`: Request available rooms using a given criteria.
- `RoomsGetRoom` — `GET /api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}`: Get all the details for a specific room in the hotel.
- `RoomsPatchRoom` — `PATCH /api/hotel/v0/hotels/{hotelId}/rooms/{roomNumber}`: Partially updates a room.
- `YieldableRatesSavePrices` — `PUT /api/hotel/v0/hotels/{hotelId}/yieldable_rateplans/{rateplanCode}/$rates`: Saves Yieldable Rate Prices for existing Yieldable Rateplan.

## Verify

Run `bun test` inside `packages/apisguru-apis-hetras-certification.net-hotel-v0-swagger/`.
