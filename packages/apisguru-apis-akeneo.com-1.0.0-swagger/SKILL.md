---
name: apisguru-apis-akeneo-com-1-0-0-swagger
description: Call the Akeneo PIM REST API API (version 1.0.0, 144 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-akeneo.com-1.0.0-swagger. Use when a task mentions Akeneo PIM REST API or operations such as posttoken, getendpoints, getassetcategories.
---

# Akeneo PIM REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Akeneo PIM REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-akeneo.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-akeneo.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://demo.akeneo.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 144 shown)

- `posttoken` — `POST /api/oauth/v1/token`: Get authentication token
- `getendpoints` — `GET /api/rest/v1`: Get list of all endpoints
- `getassetcategories` — `GET /api/rest/v1/asset-categories`: Get list of PAM asset categories
- `postassetcategories` — `POST /api/rest/v1/asset-categories`: Create a new PAM asset category
- `patchassetcategories` — `PATCH /api/rest/v1/asset-categories`: Update/create several PAM asset categories
- `getassetcategoriescode` — `GET /api/rest/v1/asset-categories/{code}`: Get a PAM asset category
- `patchassetcategoriescode` — `PATCH /api/rest/v1/asset-categories/{code}`: Update/create a PAM asset category
- `getassetfamilies` — `GET /api/rest/v1/asset-families`: Get list of asset families
- `getassets` — `GET /api/rest/v1/asset-families/{asset_family_code}/assets`: Get the list of the assets of a given asset family
- `patchassets` — `PATCH /api/rest/v1/asset-families/{asset_family_code}/assets`: Update/create several assets
- `getassetscode` — `GET /api/rest/v1/asset-families/{asset_family_code}/assets/{code}`: Get an asset of a given asset family
- `deleteassetscode` — `DELETE /api/rest/v1/asset-families/{asset_family_code}/assets/{code}`: Delete an asset
- `patchassetcode` — `PATCH /api/rest/v1/asset-families/{asset_family_code}/assets/{code}`: Update/create an asset
- `getassetfamiliescodeattributes` — `GET /api/rest/v1/asset-families/{asset_family_code}/attributes`: Get the list of attributes of a given asset family
- `getassetfamilyattributesattributecodeoptions` — `GET /api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options`: Get a list of attribute options of a given attribute for a given asset family
- `getassetattributesattributecodeoptionscode` — `GET /api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options/{code}`: Get an attribute option for a given attribute of a given asset family
- `patchassetattributesattributecodeoptionscode` — `PATCH /api/rest/v1/asset-families/{asset_family_code}/attributes/{attribute_code}/options/{code}`: Update/create an asset attribute option for a given asset family
- `getassetfamilyattributescode` — `GET /api/rest/v1/asset-families/{asset_family_code}/attributes/{code}`: Get an attribute of a given asset family
- `patchassetfamilyattributescode` — `PATCH /api/rest/v1/asset-families/{asset_family_code}/attributes/{code}`: Update/create an attribute of a given asset family
- `getassetfamilycode` — `GET /api/rest/v1/asset-families/{code}`: Get an asset family
- `patchassetfamilycode` — `PATCH /api/rest/v1/asset-families/{code}`: Update/create an asset family
- `postassetmediafiles` — `POST /api/rest/v1/asset-media-files`: Create a new media file for an asset
- `getassetmediafilescode` — `GET /api/rest/v1/asset-media-files/{code}`: Download the media file associated to an asset
- `getassettags` — `GET /api/rest/v1/asset-tags`: Get list of PAM asset tags
- `getassettagscode` — `GET /api/rest/v1/asset-tags/{code}`: Get a PAM asset tag

## Verify

Run `bun test` inside `packages/apisguru-apis-akeneo.com-1.0.0-swagger/`.
