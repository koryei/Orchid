---
name: apisguru-apis-mashape-com-geodb-1-0-0-swagger
description: Call the GeoDB Cities API API (version 1.0.0, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mashape.com-geodb-1.0.0-swagger. Use when a task mentions GeoDB Cities API or operations such as findAdminDivisionsUsingGET, getAdminDivisionUsingGET, findCitiesNearAdminDivisionUsingGET.
---

# GeoDB Cities API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GeoDB Cities API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mashape.com-geodb-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mashape.com-geodb-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://wft-geo-db.p.rapidapi.com/v1`.
4. Authentication: API key (`UserSecurity`).

## Operations (25 of 26 shown)

- `findAdminDivisionsUsingGET` — `GET /geo/adminDivisions`: Find administrative divisions
- `getAdminDivisionUsingGET` — `GET /geo/adminDivisions/{divisionId}`: Get administrative division details
- `findCitiesNearAdminDivisionUsingGET` — `GET /geo/adminDivisions/{divisionId}/nearbyCities`: Find cities near division
- `findDivisionsNearAdminDivisionUsingGET` — `GET /geo/adminDivisions/{divisionId}/nearbyDivisions`: Find divisions near division
- `findCitiesUsingGET` — `GET /geo/cities`: Find cities
- `getCityUsingGET` — `GET /geo/cities/{cityId}`: Get city details
- `getCityDateTimeUsingGET` — `GET /geo/cities/{cityId}/dateTime`: Get city date-time
- `getCityDistanceUsingGET` — `GET /geo/cities/{cityId}/distance`: Get city distance
- `getCityLocatedInUsingGET` — `GET /geo/cities/{cityId}/locatedIn`: Get city admin region
- `findCitiesNearCityUsingGET` — `GET /geo/cities/{cityId}/nearbyCities`: Find cities near city
- `getCityTimeUsingGET` — `GET /geo/cities/{cityId}/time`: Get city time
- `getCountriesUsingGET` — `GET /geo/countries`: Find countries
- `getCountryUsingGET` — `GET /geo/countries/{countryId}`: Get country details
- `getRegionsUsingGET` — `GET /geo/countries/{countryId}/regions`: Find country regions
- `getRegionUsingGET` — `GET /geo/countries/{countryId}/regions/{regionCode}`: Get region details
- `findRegionDivisionsUsingGET` — `GET /geo/countries/{countryId}/regions/{regionCode}/adminDivisions`: Find country region administrative divisions
- `findRegionCitiesUsingGET` — `GET /geo/countries/{countryId}/regions/{regionCode}/cities`: Find country region cities
- `findCitiesNearLocationUsingGET` — `GET /geo/locations/{locationId}/nearbyCities`: Find cities near location
- `findDivisionsNearLocationUsingGET` — `GET /geo/locations/{locationId}/nearbyDivisions`: Find divisions near location
- `getCurrenciesUsingGET` — `GET /locale/currencies`: Find currencies
- `getLanguagesUsingGET` — `GET /locale/languages`: Get languages
- `getLocalesUsingGET` — `GET /locale/locales`: Get locales
- `getTimezonesUsingGET` — `GET /locale/timezones`: Get time-zones
- `getTimeZoneUsingGET` — `GET /locale/timezones/{zoneId}`: Get time-zone
- `getTimeZoneDateTimeUsingGET` — `GET /locale/timezones/{zoneId}/dateTime`: Get time-zone date-time

## Verify

Run `bun test` inside `packages/apisguru-apis-mashape.com-geodb-1.0.0-swagger/`.
