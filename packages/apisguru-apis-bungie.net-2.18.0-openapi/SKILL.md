---
name: apisguru-apis-bungie-net-2-18-0-openapi
description: Call the Bungie.Net API API (version 2.18.0, 134 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-bungie.net-2.18.0-openapi. Use when a task mentions Bungie.Net API or operations such as App.GetApplicationApiUsage, App.GetBungieApplications, CommunityContent.GetCommunityContent.
---

# Bungie.Net API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bungie.Net API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-bungie.net-2.18.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-bungie.net-2.18.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.bungie.net/Platform`.
4. Authentication: API key (`apiKey`), OAuth 2.0 (`oauth2`).

## Operations (25 of 134 shown)

- `App.GetApplicationApiUsage` — `GET /App/ApiUsage/{applicationId}/`: Get API usage by application for time frame specified.
- `App.GetBungieApplications` — `GET /App/FirstParty/`: Get list of applications created by Bungie.
- `CommunityContent.GetCommunityContent` — `GET /CommunityContent/Get/{sort}/{mediaFilter}/{page}/`: Returns community content.
- `Content.GetContentById` — `GET /Content/GetContentById/{id}/{locale}/`: Returns a content item referenced by id
- `Content.GetContentByTagAndType` — `GET /Content/GetContentByTagAndType/{tag}/{type}/{locale}/`: Returns the newest item that matches a given tag and Content Type.
- `Content.GetContentType` — `GET /Content/GetContentType/{type}/`: Gets an object describing a particular variant of content.
- `Content.RssNewsArticles` — `GET /Content/Rss/NewsArticles/{pageToken}/`: Returns a JSON string response that is the RSS feed for news articles.
- `Content.SearchContentWithText` — `GET /Content/Search/{locale}/`: Gets content based on querystring information passed in.
- `Content.SearchContentByTagAndType` — `GET /Content/SearchContentByTagAndType/{tag}/{type}/{locale}/`: Searches for Content Items that match the given Tag and Content Type.
- `Content.SearchHelpArticles` — `GET /Content/SearchHelpArticles/{searchtext}/{size}/`: Search for Help Articles.
- `Destiny2.EquipItem` — `POST /Destiny2/Actions/Items/EquipItem/`: Equip an item.
- `Destiny2.EquipItems` — `POST /Destiny2/Actions/Items/EquipItems/`: Equip a list of items by itemInstanceIds.
- `Destiny2.InsertSocketPlug` — `POST /Destiny2/Actions/Items/InsertSocketPlug/`: Insert a plug into a socketed item.
- `Destiny2.InsertSocketPlugFree` — `POST /Destiny2/Actions/Items/InsertSocketPlugFree/`: Insert a 'free' plug into an item's socket.
- `Destiny2.PullFromPostmaster` — `POST /Destiny2/Actions/Items/PullFromPostmaster/`: Extract an item from the Postmaster, with whatever implications that may entail.
- `Destiny2.SetItemLockState` — `POST /Destiny2/Actions/Items/SetLockState/`: Set the Lock State for an instanced item.
- `Destiny2.SetQuestTrackedState` — `POST /Destiny2/Actions/Items/SetTrackedState/`: Set the Tracking State for an instanced item, if that item is a Quest or Bounty.
- `Destiny2.TransferItem` — `POST /Destiny2/Actions/Items/TransferItem/`: Transfer an item to/from your vault.
- `Destiny2.ClearLoadout` — `POST /Destiny2/Actions/Loadouts/ClearLoadout/`: Clear the identifiers and items of a loadout.
- `Destiny2.EquipLoadout` — `POST /Destiny2/Actions/Loadouts/EquipLoadout/`: Equip a loadout.
- `Destiny2.SnapshotLoadout` — `POST /Destiny2/Actions/Loadouts/SnapshotLoadout/`: Snapshot a loadout with the currently equipped items.
- `Destiny2.UpdateLoadoutIdentifiers` — `POST /Destiny2/Actions/Loadouts/UpdateLoadoutIdentifiers/`: Update the color, icon, and name of a loadout.
- `Destiny2.SearchDestinyEntities` — `GET /Destiny2/Armory/Search/{type}/{searchTerm}/`: Gets a page list of Destiny items.
- `Destiny2.AwaProvideAuthorizationResult` — `POST /Destiny2/Awa/AwaProvideAuthorizationResult/`: Provide the result of the user interaction.
- `Destiny2.AwaGetActionToken` — `GET /Destiny2/Awa/GetActionToken/{correlationId}/`: Returns the action token if user approves the request.

## Verify

Run `bun test` inside `packages/apisguru-apis-bungie.net-2.18.0-openapi/`.
