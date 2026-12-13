---
name: apisguru-apis-amazonaws-com-workspaces-web-2020-07-08-openapi
description: Call the Amazon WorkSpaces Web API (version 2020-07-08, 58 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi. Use when a task mentions Amazon WorkSpaces Web or operations such as AssociateBrowserSettings, AssociateIpAccessSettings, AssociateNetworkSettings.
---

# Amazon WorkSpaces Web

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon WorkSpaces Web API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://workspaces-web.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 58 shown)

- `AssociateBrowserSettings` — `PUT /portals/{portalArn}/browserSettings#browserSettingsArn`: Associates a browser settings resource with a web portal.
- `AssociateIpAccessSettings` — `PUT /portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn`: Associates an IP access settings resource with a web portal.
- `AssociateNetworkSettings` — `PUT /portals/{portalArn}/networkSettings#networkSettingsArn`: Associates a network settings resource with a web portal.
- `AssociateTrustStore` — `PUT /portals/{portalArn}/trustStores#trustStoreArn`: Associates a trust store with a web portal.
- `AssociateUserAccessLoggingSettings` — `PUT /portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn`: Associates a user access logging settings resource with a web portal.
- `AssociateUserSettings` — `PUT /portals/{portalArn}/userSettings#userSettingsArn`: Associates a user settings resource with a web portal.
- `ListBrowserSettings` — `GET /browserSettings`: Retrieves a list of browser settings.
- `CreateBrowserSettings` — `POST /browserSettings`: Creates a browser settings resource that can be associated with a web portal.
- `CreateIdentityProvider` — `POST /identityProviders`: Creates an identity provider resource that is then associated with a web portal.
- `ListIpAccessSettings` — `GET /ipAccessSettings`: Retrieves a list of IP access settings.
- `CreateIpAccessSettings` — `POST /ipAccessSettings`: Creates an IP access settings resource that can be associated with a web portal.
- `ListNetworkSettings` — `GET /networkSettings`: Retrieves a list of network settings.
- `CreateNetworkSettings` — `POST /networkSettings`: Creates a network settings resource that can be associated with a web portal.
- `ListPortals` — `GET /portals`: Retrieves a list or web portals.
- `CreatePortal` — `POST /portals`: Creates a web portal.
- `ListTrustStores` — `GET /trustStores`: Retrieves a list of trust stores.
- `CreateTrustStore` — `POST /trustStores`: Creates a trust store that can be associated with a web portal.
- `ListUserAccessLoggingSettings` — `GET /userAccessLoggingSettings`: Retrieves a list of user access logging settings.
- `CreateUserAccessLoggingSettings` — `POST /userAccessLoggingSettings`: Creates a user access logging settings resource that can be associated with a web portal.
- `ListUserSettings` — `GET /userSettings`: Retrieves a list of user settings.
- `CreateUserSettings` — `POST /userSettings`: Creates a user settings resource that can be associated with a web portal.
- `GetBrowserSettings` — `GET /browserSettings/{browserSettingsArn}`: Gets browser settings.
- `DeleteBrowserSettings` — `DELETE /browserSettings/{browserSettingsArn}`: Deletes browser settings.
- `UpdateBrowserSettings` — `PATCH /browserSettings/{browserSettingsArn}`: Updates browser settings.
- `GetIdentityProvider` — `GET /identityProviders/{identityProviderArn}`: Gets the identity provider.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/`.
