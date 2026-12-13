---
name: apisguru-apis-googleapis-com-appengine-v1beta-openapi
description: Call the App Engine Admin API API (version v1beta, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-appengine-v1beta-openapi. Use when a task mentions App Engine Admin API or operations such as appengine.apps.create, appengine.apps.get, appengine.apps.patch.
---

# App Engine Admin API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the App Engine Admin API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-appengine-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-appengine-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://appengine.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 44 shown)

- `appengine.apps.create` — `POST /v1beta/apps`: Creates an App Engine application for a Google Cloud Platform project.
- `appengine.apps.get` — `GET /v1beta/apps/{appsId}`: Gets information about an application.
- `appengine.apps.patch` — `PATCH /v1beta/apps/{appsId}`: Updates the specified Application resource.
- `appengine.apps.authorizedCertificates.list` — `GET /v1beta/apps/{appsId}/authorizedCertificates`: Lists all SSL certificates the user is authorized to administer.
- `appengine.apps.authorizedCertificates.create` — `POST /v1beta/apps/{appsId}/authorizedCertificates`: Uploads the specified SSL certificate.
- `appengine.apps.authorizedCertificates.get` — `GET /v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`: Gets the specified SSL certificate.
- `appengine.apps.authorizedCertificates.delete` — `DELETE /v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`: Deletes the specified SSL certificate.
- `appengine.apps.authorizedCertificates.patch` — `PATCH /v1beta/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}`: Updates the specified SSL certificate.
- `appengine.apps.authorizedDomains.list` — `GET /v1beta/apps/{appsId}/authorizedDomains`: Lists all domains the user is authorized to administer.
- `appengine.apps.domainMappings.list` — `GET /v1beta/apps/{appsId}/domainMappings`: Lists the domain mappings on an application.
- `appengine.apps.domainMappings.create` — `POST /v1beta/apps/{appsId}/domainMappings`: Maps a domain to an application.
- `appengine.apps.domainMappings.get` — `GET /v1beta/apps/{appsId}/domainMappings/{domainMappingsId}`: Gets the specified domain mapping.
- `appengine.apps.domainMappings.delete` — `DELETE /v1beta/apps/{appsId}/domainMappings/{domainMappingsId}`: Deletes the specified domain mapping.
- `appengine.apps.domainMappings.patch` — `PATCH /v1beta/apps/{appsId}/domainMappings/{domainMappingsId}`: Updates the specified domain mapping.
- `appengine.apps.firewall.ingressRules.list` — `GET /v1beta/apps/{appsId}/firewall/ingressRules`: Lists the firewall rules of an application.
- `appengine.apps.firewall.ingressRules.create` — `POST /v1beta/apps/{appsId}/firewall/ingressRules`: Creates a firewall rule for the application.
- `appengine.apps.firewall.ingressRules.get` — `GET /v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`: Gets the specified firewall rule.
- `appengine.apps.firewall.ingressRules.delete` — `DELETE /v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`: Deletes the specified firewall rule.
- `appengine.apps.firewall.ingressRules.patch` — `PATCH /v1beta/apps/{appsId}/firewall/ingressRules/{ingressRulesId}`: Updates the specified firewall rule.
- `appengine.apps.firewall.ingressRules.batchUpdate` — `POST /v1beta/apps/{appsId}/firewall/ingressRules:batchUpdate`: Replaces the entire firewall ruleset in one bulk operation.
- `appengine.apps.locations.list` — `GET /v1beta/apps/{appsId}/locations`: Lists information about the supported locations for this service.
- `appengine.apps.locations.get` — `GET /v1beta/apps/{appsId}/locations/{locationsId}`: Gets information about a location.
- `appengine.apps.operations.list` — `GET /v1beta/apps/{appsId}/operations`: Lists operations that match the specified filter in the request.
- `appengine.apps.operations.get` — `GET /v1beta/apps/{appsId}/operations/{operationsId}`: Gets the latest state of a long-running operation.
- `appengine.apps.services.list` — `GET /v1beta/apps/{appsId}/services`: Lists all the services in the application.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-appengine-v1beta-openapi/`.
