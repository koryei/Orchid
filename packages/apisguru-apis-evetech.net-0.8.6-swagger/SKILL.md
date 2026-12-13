---
name: apisguru-apis-evetech-net-0-8-6-swagger
description: Call the EVE Swagger Interface API (version 0.8.6, 206 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-evetech.net-0.8.6-swagger. Use when a task mentions EVE Swagger Interface or operations such as getalliances, getalliancesallianceid, getalliancesallianceidcontacts.
---

# EVE Swagger Interface

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the EVE Swagger Interface API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-evetech.net-0.8.6-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-evetech.net-0.8.6-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://esi.evetech.net/latest`.
4. Authentication: OAuth 2.0 (`evesso`).

## Operations (25 of 206 shown)

- `getalliances` — `GET /alliances/`: List all alliances
- `getalliancesallianceid` — `GET /alliances/{alliance_id}/`: Get alliance information
- `getalliancesallianceidcontacts` — `GET /alliances/{alliance_id}/contacts/`: Get alliance contacts
- `getalliancesallianceidcontactslabels` — `GET /alliances/{alliance_id}/contacts/labels/`: Get alliance contact labels
- `getalliancesallianceidcorporations` — `GET /alliances/{alliance_id}/corporations/`: List alliance's corporations
- `getalliancesallianceidicons` — `GET /alliances/{alliance_id}/icons/`: Get alliance icon
- `postcharactersaffiliation` — `POST /characters/affiliation/`: Character affiliation
- `getcharacterscharacterid` — `GET /characters/{character_id}/`: Get character's public information
- `getcharacterscharacteridagentsresearch` — `GET /characters/{character_id}/agents_research/`: Get agents research
- `getcharacterscharacteridassets` — `GET /characters/{character_id}/assets/`: Get character assets
- `postcharacterscharacteridassetslocations` — `POST /characters/{character_id}/assets/locations/`: Get character asset locations
- `postcharacterscharacteridassetsnames` — `POST /characters/{character_id}/assets/names/`: Get character asset names
- `getcharacterscharacteridattributes` — `GET /characters/{character_id}/attributes/`: Get character attributes
- `getcharacterscharacteridblueprints` — `GET /characters/{character_id}/blueprints/`: Get blueprints
- `getcharacterscharacteridbookmarks` — `GET /characters/{character_id}/bookmarks/`: List bookmarks
- `getcharacterscharacteridbookmarksfolders` — `GET /characters/{character_id}/bookmarks/folders/`: List bookmark folders
- `getcharacterscharacteridcalendar` — `GET /characters/{character_id}/calendar/`: List calendar event summaries
- `getcharacterscharacteridcalendareventid` — `GET /characters/{character_id}/calendar/{event_id}/`: Get an event
- `putcharacterscharacteridcalendareventid` — `PUT /characters/{character_id}/calendar/{event_id}/`: Respond to an event
- `getcharacterscharacteridcalendareventidattendees` — `GET /characters/{character_id}/calendar/{event_id}/attendees/`: Get attendees
- `getcharacterscharacteridclones` — `GET /characters/{character_id}/clones/`: Get clones
- `getcharacterscharacteridcontacts` — `GET /characters/{character_id}/contacts/`: Get contacts
- `putcharacterscharacteridcontacts` — `PUT /characters/{character_id}/contacts/`: Edit contacts
- `postcharacterscharacteridcontacts` — `POST /characters/{character_id}/contacts/`: Add contacts
- `deletecharacterscharacteridcontacts` — `DELETE /characters/{character_id}/contacts/`: Delete contacts

## Verify

Run `bun test` inside `packages/apisguru-apis-evetech.net-0.8.6-swagger/`.
