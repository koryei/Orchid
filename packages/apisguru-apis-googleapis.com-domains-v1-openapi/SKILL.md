---
name: apisguru-apis-googleapis-com-domains-v1-openapi
description: Call the Cloud Domains API (version v1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-domains-v1-openapi. Use when a task mentions Cloud Domains, domain registration, DNS settings for a registered domain, or operations such as domains.projects.locations.registrations.register, searchDomains or configureDnsSettings.
---

# Cloud Domains API

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task is about managing domain names through Google Cloud Domains, and you want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should lead you here:

- "search for an available domain name" or "is orchid.dev taken?" → `searchDomains` (MCP tool `search_domains`).
- "how much does this domain cost?" or "can I register example.com?" → `retrieveRegisterParameters` (`retrieve_register_parameters`).
- "register a new domain" → `registerDomain` (`register_domain`), after checking parameters.
- "list my domains" or "list registrations in the project" → `listRegistrations` (`list_registrations`).
- "show details of example.com" or "what state is this registration in?" → `getRegistration` (`get_registration`).
- "change the labels on a registration" → `patchRegistration` (`patch_registration`).
- "point the domain at these name servers" or "update DNS settings" → `configureDnsSettings` (`configure_dns_settings`).
- "update contact details for the domain" → `configureContactSettings` (`configure_contact_settings`).
- "turn off auto-renew" or "lock the domain for transfer" → `configureManagementSettings` (`configure_management_settings`).
- "get the transfer authorization code" or "reset the auth code" → `retrieveAuthorizationCode` / `resetAuthorizationCode`.
- "who can access this registration?" or "grant a role on the domain" → `getIamPolicy`, `setIamPolicy`, `testIamPermissions`.
- "delete this registration" or "release the domain" → `deleteRegistration` / `exportRegistration`.
- "list locations" or "check the status of a long-running operation" → `listLocations` / `listOperations`.

Several Google Domain operations are marked deprecated in the specification (import, transfer, export and the retrieve-importable-domains call). Prefer the non-deprecated operations when a task allows it.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-domains-v1-openapi/src/client.ts`. `OrchidClient` has one method per operation, and `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-domains-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` builds a server you can call by tool name.
3. Base URL: `https://domains.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`, `Oauth2c`). Pass a token as `new OrchidClient({ token })`; it is sent as `Authorization: Bearer <token>`.

Minimal SDK call:

```ts
import { OrchidClient } from "@orchid/apisguru-apis-googleapis.com-domains-v1-openapi";

const client = new OrchidClient({ token: process.env.GOOGLE_ACCESS_TOKEN });
const page = await client.listRegistrations({ parent: "projects/demo/locations/global" });
```

## Operations (22)

- `domains.projects.locations.registrations.retrieveImportableDomains` — `GET /v1/{location}/registrations:retrieveImportableDomains`: Lists domains the caller owns in Google Domains that can be imported (deprecated).
- `domains.projects.locations.registrations.retrieveRegisterParameters` — `GET /v1/{location}/registrations:retrieveRegisterParameters`: Gets parameters needed to register a new domain name, including price and up-to-date availability.
- `domains.projects.locations.registrations.retrieveTransferParameters` — `GET /v1/{location}/registrations:retrieveTransferParameters`: Gets parameters needed to transfer a domain in (deprecated).
- `domains.projects.locations.registrations.searchDomains` — `GET /v1/{location}/registrations:searchDomains`: Searches for available domain names similar to the provided query.
- `domains.projects.locations.registrations.get` — `GET /v1/{name}`: Gets the details of a Registration resource.
- `domains.projects.locations.registrations.delete` — `DELETE /v1/{name}`: Deletes a Registration resource.
- `domains.projects.locations.registrations.patch` — `PATCH /v1/{name}`: Updates select fields of a Registration resource, notably labels.
- `domains.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `domains.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `domains.projects.locations.registrations.export` — `POST /v1/{name}:export`: Exports a Registration so Cloud Domains no longer manages it (deprecated).
- `domains.projects.locations.registrations.list` — `GET /v1/{parent}/registrations`: Lists the Registration resources in a project.
- `domains.projects.locations.registrations.import` — `POST /v1/{parent}/registrations:import`: Imports a domain name from Google Domains (deprecated).
- `domains.projects.locations.registrations.register` — `POST /v1/{parent}/registrations:register`: Registers a new domain name and creates a corresponding Registration resource.
- `domains.projects.locations.registrations.transfer` — `POST /v1/{parent}/registrations:transfer`: Transfers a domain name from another registrar (deprecated).
- `domains.projects.locations.registrations.configureContactSettings` — `POST /v1/{registration}:configureContactSettings`: Updates a Registration's contact settings.
- `domains.projects.locations.registrations.configureDnsSettings` — `POST /v1/{registration}:configureDnsSettings`: Updates a Registration's DNS settings.
- `domains.projects.locations.registrations.configureManagementSettings` — `POST /v1/{registration}:configureManagementSettings`: Updates a Registration's management settings.
- `domains.projects.locations.registrations.resetAuthorizationCode` — `POST /v1/{registration}:resetAuthorizationCode`: Resets the authorization code of the Registration to a new random string.
- `domains.projects.locations.registrations.retrieveAuthorizationCode` — `GET /v1/{registration}:retrieveAuthorizationCode`: Gets the authorization code of the Registration for transferring the domain.
- `domains.projects.locations.registrations.getIamPolicy` — `GET /v1/{resource}:getIamPolicy`: Gets the access control policy for a resource.
- `domains.projects.locations.registrations.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy on the specified resource.
- `domains.projects.locations.registrations.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the specified resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-domains-v1-openapi/`.
