---
name: apisguru-apis-threatjammer-com-1-2-27-openapi
description: Call the ThreatJammer.com User API API (version 1.2.27, 97 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-threatjammer.com-1.2.27-openapi. Use when a task mentions ThreatJammer.com User API or operations such as createprivateallowlistoftheuserv1allowlistprivatepost, getallprivateallowlistsv1allowlistprivateallget, getallprivateallowlistsbyresourcetypev1allowlistprivateallresourcetypeget.
---

# ThreatJammer.com User API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ThreatJammer.com User API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-threatjammer.com-1.2.27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-threatjammer.com-1.2.27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: not stated in the OpenAPI document, so pass your own.
4. Authentication: HTTP Bearer (`HTTPBearer`).

## Operations (25 of 97 shown)

- `createprivateallowlistoftheuserv1allowlistprivatepost` — `POST /v1/allowlist/private`: Creates a new private allowlist binded to the user.
- `getallprivateallowlistsv1allowlistprivateallget` — `GET /v1/allowlist/private/all`: Get the set of private allowlists of the user.
- `getallprivateallowlistsbyresourcetypev1allowlistprivateallresourcetypeget` — `GET /v1/allowlist/private/all/{resource_type}`: Get the set of private allowlists of the user by resource type.
- `queryresourcedenylistsv1allowlistprivateipaddressget` — `GET /v1/allowlist/private/ip/{address}`: Get the different private allowlists where the IP address was found.
- `getsingleallowlistv1allowlistprivateallowlistidget` — `GET /v1/allowlist/private/{allowlist_id}`: Get the details of a specific private allowlist of the user.
- `updateprivateallowlistoftheuserv1allowlistprivateallowlistidput` — `PUT /v1/allowlist/private/{allowlist_id}`: Update the information of an existing private allowlist of the user.
- `deletetheallowlistv1allowlistprivateallowlistiddelete` — `DELETE /v1/allowlist/private/{allowlist_id}`: Delete all the bindings between a user and a private allowlist.
- `getallowlistcontentv1allowlistprivateallowlistidcontentget` — `GET /v1/allowlist/private/{allowlist_id}/content`: Get the content of a private allowlist of the user.
- `updateprivatecontentoftheallowlistoftheuserv1allowlistprivateallowlistidcontentput` — `PUT /v1/allowlist/private/{allowlist_id}/content`: Add or remove content of a private allowlist of the user.
- `deletetheallowlistcontentv1allowlistprivateallowlistidcontentdelete` — `DELETE /v1/allowlist/private/{allowlist_id}/content`: Delete all the content of a private allowlist of the user.
- `changestatusoftheoriginallowlistv1allowlistprivateallowlistidoriginput` — `PUT /v1/allowlist/private/{allowlist_id}/origin`: Toogle the status of the origin in an allow list.
- `getallpublicallowlistsv1allowlistpublicallget` — `GET /v1/allowlist/public/all`: Get the set of public allowlists.
- `getallpublicallowlistsbyresourcetypev1allowlistpublicallresourcetypeget` — `GET /v1/allowlist/public/all/{resource_type}`: Get the set of public allowlists by resource type.
- `queryresourceallowlistsv1allowlistpublicipaddressget` — `GET /v1/allowlist/public/ip/{address}`: Get the different public allowlists where the IP address was found.
- `getpublicallowlistsownedbytheuserv1allowlistpublicownedget` — `GET /v1/allowlist/public/owned`: Get the set of owned allowlists.
- `getallownedallowlistsbyresourcetypev1allowlistpublicownedresourcetypeget` — `GET /v1/allowlist/public/owned/{resource_type}`: Get the set of public allowlists of a user by resource type.
- `getsingleallowlistv1allowlistpublicallowlistidget` — `GET /v1/allowlist/public/{allowlist_id}`: Get the details of the allowlist.
- `changestatusoftheallowlistv1allowlistpublicallowlistidput` — `PUT /v1/allowlist/public/{allowlist_id}`: Toogle the status of an allow list.
- `deletetheallowlistv1allowlistpublicallowlistiddelete` — `DELETE /v1/allowlist/public/{allowlist_id}`: Delete all the bindings between a user and an allowlist.
- `changestatusoftheoriginallowlistv1allowlistpublicallowlistidoriginput` — `PUT /v1/allowlist/public/{allowlist_id}/origin`: Toogle the status of the origin in an allow list.
- `queryIPaddressnetworkinformationv1asnipipaddressget` — `GET /v1/asn/ip/{ip_address}`: Get the IPv4 or IPv6 prefix of the IP address given.
- `queryasnprefixinformationv1asnprefixpost` — `POST /v1/asn/prefix`: Get the IPv4 or IPv6 prefix of the CIDR given.
- `queryregistrynamesv1asnregistryallget` — `GET /v1/asn/registry/all`: Get the list of the Regional Internet Registries (RIRs) entities worldwide.
- `queryregistrybythenamev1asnregistrycodeget` — `GET /v1/asn/registry/{code}`: Get the information of a Regional Internet Registries (RIRs) given.
- `querystatusnamesv1asnstatusallget` — `GET /v1/asn/status/all`: Get the list of status of an object in a registry.

## Verify

Run `bun test` inside `packages/apisguru-apis-threatjammer.com-1.2.27-openapi/`.
