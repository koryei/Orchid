---
name: apisguru-apis-powerdns-local-0-0-13-swagger
description: Call the PowerDNS Authoritative HTTP API API (version 0.0.13, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-powerdns.local-0.0.13-swagger. Use when a task mentions PowerDNS Authoritative HTTP API or operations such as listServers, listServer, cacheFlushByName.
---

# PowerDNS Authoritative HTTP API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PowerDNS Authoritative HTTP API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-powerdns.local-0.0.13-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-powerdns.local-0.0.13-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: API key (`APIKeyHeader`).

## Operations (25 of 32 shown)

- `listServers` — `GET /servers`: List all servers
- `listServer` — `GET /servers/{server_id}`: List a server
- `cacheFlushByName` — `PUT /servers/{server_id}/cache/flush`: Flush a cache-entry by name
- `getConfig` — `GET /servers/{server_id}/config`: Returns all ConfigSettings for a single server
- `getConfigSetting` — `GET /servers/{server_id}/config/{config_setting_name}`: Returns a specific ConfigSetting for a single server
- `searchData` — `GET /servers/{server_id}/search-data`: Search the data inside PowerDNS
- `getStats` — `GET /servers/{server_id}/statistics`: Query statistics.
- `listTSIGKeys` — `GET /servers/{server_id}/tsigkeys`: Get all TSIGKeys on the server, except the actual key
- `createTSIGKey` — `POST /servers/{server_id}/tsigkeys`: Add a TSIG key
- `getTSIGKey` — `GET /servers/{server_id}/tsigkeys/{tsigkey_id}`: Get a specific TSIGKeys on the server, including the actual key
- `putTSIGKey` — `PUT /servers/{server_id}/tsigkeys/{tsigkey_id}`: The TSIGKey at tsigkeyid can be changed in multiple ways: Changing the Name, this will remove the…
- `deleteTSIGKey` — `DELETE /servers/{server_id}/tsigkeys/{tsigkey_id}`: Delete the TSIGKey with tsigkeyid
- `listZones` — `GET /servers/{server_id}/zones`: List all Zones in a server
- `createZone` — `POST /servers/{server_id}/zones`: Creates a new domain, returns the Zone on creation.
- `listZone` — `GET /servers/{server_id}/zones/{zone_id}`: zone managed by a server
- `putZone` — `PUT /servers/{server_id}/zones/{zone_id}`: Modifies basic zone data.
- `deleteZone` — `DELETE /servers/{server_id}/zones/{zone_id}`: Deletes this zone, all attached metadata and rrsets.
- `patchZone` — `PATCH /servers/{server_id}/zones/{zone_id}`: Creates/modifies/deletes RRsets present in the payload and their comments. Returns 204 No Content…
- `axfrRetrieveZone` — `PUT /servers/{server_id}/zones/{zone_id}/axfr-retrieve`: Retrieve slave zone from its master.
- `listCryptokeys` — `GET /servers/{server_id}/zones/{zone_id}/cryptokeys`: Get all CryptoKeys for a zone, except the privatekey
- `createCryptokey` — `POST /servers/{server_id}/zones/{zone_id}/cryptokeys`: Creates a Cryptokey
- `getCryptokey` — `GET /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}`: Returns all data about the CryptoKey, including the privatekey.
- `modifyCryptokey` — `PUT /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}`: This method (de)activates a key from zonename specified by cryptokeyid
- `deleteCryptokey` — `DELETE /servers/{server_id}/zones/{zone_id}/cryptokeys/{cryptokey_id}`: This method deletes a key specified by cryptokeyid.
- `axfrExportZone` — `GET /servers/{server_id}/zones/{zone_id}/export`: Returns the zone in AXFR format.

## Verify

Run `bun test` inside `packages/apisguru-apis-powerdns.local-0.0.13-swagger/`.
