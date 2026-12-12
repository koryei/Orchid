---
name: apisguru-apis-weatherbit-io-2-0-0-swagger
description: Call the Weatherbit - Interactive Swagger UI Documentation API (version 2.0.0, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-weatherbit.io-2.0.0-swagger. Use when a task mentions Weatherbit - Interactive Swagger UI Documentation or operations such as GET /alerts?lat={lat}&lon={lon}, GET /bulk/files/{file}, GET /current/airquality?city={city}&country={country}.
---

# Weatherbit - Interactive Swagger UI Documentation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Weatherbit - Interactive Swagger UI Documentation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-weatherbit.io-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-weatherbit.io-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.weatherbit.io/v2.0`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 47 shown)

- `GET /alerts?lat={lat}&lon={lon}`: Returns severe weather alerts issued by meteorological agencies - Given a lat/lon.
- `GET /bulk/files/{file}`: Download pre-generated bulk datasets
- `GET /current/airquality?city={city}&country={country}`: Returns current air quality conditions - Given City and/or State, Country.
- `GET /current/airquality?city_id={city_id}`: Returns current air quality conditions - Given a City ID.
- `GET /current/airquality?lat={lat}&lon={lon}`: Returns current air quality conditions - Given a lat/lon.
- `GET /current/airquality?postal_code={postal_code}`: Returns current air quality conditions - Given a Postal Code.
- `GET /current?cities={cities}`: Returns a group of observations given a list of cities
- `GET /current?city={city}&country={country}`: Returns a Current Observation - Given City and/or State, Country.
- `GET /current?city_id={city_id}`: Returns a current observation by city id.
- `GET /current?lat={lat}&lon={lon}`: Returns a Current Observation - Given a lat/lon.
- `GET /current?points={points}`: Returns a group of observations given a list of points in the format (lat1, lon1), (lat2, lon2)…
- `GET /current?postal_code={postal_code}`: Returns a current observation by postal code.
- `GET /current?station={station}`: Returns a Current Observation. - Given a station ID.
- `GET /current?stations={stations}`: Returns a group of observations given a list of stations
- `GET /forecast/airquality?city={city}&country={country}`: Returns 72 hour (hourly) Air Quality forecast - Given City and/or State, Country.
- `GET /forecast/airquality?city_id={city_id}`: Returns 72 hour (hourly) Air Quality forecast - Given a City ID.
- `GET /forecast/airquality?lat={lat}&lon={lon}`: Returns 72 hour (hourly) Air Quality forecast - Given a lat/lon.
- `GET /forecast/airquality?postal_code={postal_code}`: Returns 72 hour (hourly) Air Quality forecast - Given a Postal Code.
- `GET /forecast/daily?city={city}&country={country}`: Returns a daily forecast - Given City and/or State, Country.
- `GET /forecast/daily?city_id={city_id}`: Returns a daily forecast - Given a City ID.
- `GET /forecast/daily?lat={lat}&lon={lon}`: Returns a daily forecast - Given Lat/Lon.
- `GET /forecast/daily?postal_code={postal_code}`: Returns a daily forecast - Given a Postal Code.
- `GET /forecast/energy?lat={lat}&lon={lon}`: Returns Energy Forecast API response - Given a single lat/lon.
- `GET /forecast/hourly?city={city}&country={country}`: Returns an hourly forecast - Given City and/or State, Country.
- `GET /forecast/hourly?city_id={city_id}`: Returns an hourly forecast - Given a City ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-weatherbit.io-2.0.0-swagger/`.
