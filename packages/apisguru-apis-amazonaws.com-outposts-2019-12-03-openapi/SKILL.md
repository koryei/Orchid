---
name: apisguru-apis-amazonaws-com-outposts-2019-12-03-openapi
description: Call the AWS Outposts API (version 2019-12-03, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-outposts-2019-12-03-openapi. Use when a task mentions AWS Outposts or operations such as CancelOrder, CreateOrder, ListOutposts.
---

# AWS Outposts

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Outposts API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-outposts-2019-12-03-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-outposts-2019-12-03-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://outposts.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 26 shown)

- `CancelOrder` — `POST /orders/{OrderId}/cancel`: Cancels the specified order for an Outpost.
- `CreateOrder` — `POST /orders`: Creates an order for an Outpost.
- `ListOutposts` — `GET /outposts`: Lists the Outposts for your Amazon Web Services account.
- `CreateOutpost` — `POST /outposts`: Creates an Outpost.
- `ListSites` — `GET /sites`: Lists the Outpost sites for your Amazon Web Services account.
- `CreateSite` — `POST /sites`: Creates a site for an Outpost.
- `GetOutpost` — `GET /outposts/{OutpostId}`: Gets information about the specified Outpost.
- `DeleteOutpost` — `DELETE /outposts/{OutpostId}`: Deletes the specified Outpost.
- `UpdateOutpost` — `PATCH /outposts/{OutpostId}`: Updates an Outpost.
- `GetSite` — `GET /sites/{SiteId}`: Gets information about the specified Outpost site.
- `DeleteSite` — `DELETE /sites/{SiteId}`: Deletes the specified site.
- `UpdateSite` — `PATCH /sites/{SiteId}`: Updates the specified site.
- `GetCatalogItem` — `GET /catalog/item/{CatalogItemId}`: Gets information about the specified catalog item.
- `GetConnection` — `GET /connections/{ConnectionId}`: Amazon Web Services uses this action to install Outpost servers.
- `GetOrder` — `GET /orders/{OrderId}`: Gets information about the specified order.
- `GetOutpostInstanceTypes` — `GET /outposts/{OutpostId}/instanceTypes`: Gets the instance types for the specified Outpost.
- `GetSiteAddress` — `GET /sites/{SiteId}/address#AddressType`: Gets the site address of the specified site.
- `ListAssets` — `GET /outposts/{OutpostId}/assets`: Lists the hardware assets for the specified Outpost.
- `ListCatalogItems` — `GET /catalog/items`: Lists the items in the catalog.
- `ListOrders` — `GET /list-orders`: Lists the Outpost orders for your Amazon Web Services account.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists the tags for the specified resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Adds tags to the specified resource.
- `StartConnection` — `POST /connections`: Amazon Web Services uses this action to install Outpost servers.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes tags from the specified resource.
- `UpdateSiteAddress` — `PUT /sites/{SiteId}/address`: Updates the address of the specified site.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-outposts-2019-12-03-openapi/`.
