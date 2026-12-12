---
name: apisguru-apis-setlist-fm-1-0-swagger
description: Call the setlist.fm API API (version 1.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-setlist.fm-1.0-swagger. Use when a task mentions setlist.fm API or operations such as resource1.0artistmbidgetArtistGET, resource1.0artistmbidsetlistsgetArtistSetlistsGET, resource1.0citygeoIdgetCityGET.
---

# setlist.fm API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the setlist.fm API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-setlist.fm-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-setlist.fm-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/rest`.
4. Authentication: none declared in the OpenAPI document.

## Operations (15)

- `resource1.0artistmbidgetArtistGET` — `GET /1.0/artist/{mbid}`: .
- `resource1.0artistmbidsetlistsgetArtistSetlistsGET` — `GET /1.0/artist/{mbid}/setlists`: .
- `resource1.0citygeoIdgetCityGET` — `GET /1.0/city/{geoId}`: Get a city by its unique geoId.
- `resource1.0searchartistsgetArtistsGET` — `GET /1.0/search/artists`: Search for artists.
- `resource1.0searchcitiesgetCitiesGET` — `GET /1.0/search/cities`: Search for a city.
- `resource1.0searchcountriesgetCountriesGET` — `GET /1.0/search/countries`: Get a complete list of all supported countries.
- `resource1.0searchsetlistsgetSetlistsGET` — `GET /1.0/search/setlists`: Search for setlists.
- `resource1.0searchvenuesgetVenuesGET` — `GET /1.0/search/venues`: Search for venues.
- `resource1.0setlistversionversionIdgetSetlistVersionGET` — `GET /1.0/setlist/version/{versionId}`: .
- `resource1.0setlistsetlistIdgetSetlistGET` — `GET /1.0/setlist/{setlistId}`: .
- `resource1.0useruserIdgetUserGET` — `GET /1.0/user/{userId}`: Get a user by userId.
- `resource1.0useruserIdattendedgetUserAttendedSetlistsGET` — `GET /1.0/user/{userId}/attended`: .
- `resource1.0useruserIdeditedgetUserEditedSetlistsGET` — `GET /1.0/user/{userId}/edited`: .
- `resource1.0venuevenueIdgetVenueGET` — `GET /1.0/venue/{venueId}`: Get a venue by its unique id.
- `resource1.0venuevenueIdsetlistsgetVenueSetlistsGET` — `GET /1.0/venue/{venueId}/setlists`: .

## Verify

Run `bun test` inside `packages/apisguru-apis-setlist.fm-1.0-swagger/`.
