---
name: apisguru-apis-googleapis-com-certificatemanager-v1-openapi
description: Call the Certificate Manager API (version v1, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-certificatemanager-v1-openapi. Use when a task mentions Certificate Manager API or operations such as certificatemanager.projects.locations.trustConfigs.get, certificatemanager.projects.locations.trustConfigs.delete, certificatemanager.projects.locations.trustConfigs.patch.
---

# Certificate Manager API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs the Google Cloud Certificate Manager API and
you want a typed, dependency-free client or ready-made MCP tools instead of
writing HTTP calls by hand.

Concrete phrases that should trigger it:

- "List the certificate maps in project X, location global."
- "Create a certificate map entry with hostname `www.example.com`."
- "List the certificates in `projects/p/locations/global`."
- "Create a DNS authorization for `example.com`."
- "Get the TrustConfig named `projects/p/locations/global/trustConfigs/t1`."
- "Delete that TrustConfig, using its etag."
- "Update the description of a TrustConfig."
- "List the certificate issuance configs in a location."
- "List the operations for `projects/p`, and cancel one that is still running."
- "Which locations does Certificate Manager support?"
- "Is there an MCP tool that can create a certificate?"

## How to use it

1. SDK: the client lives in
   `packages/apisguru-apis-googleapis.com-certificatemanager-v1-openapi/src/client.ts`.
   `SDK_ENDPOINTS` lists every operation (method, path, operation id), and the
   `CertificateManagerClient` class has one method per operation, e.g.
   `client.listCertificateMaps(parent, { pageSize: 10 })` or
   `client.getTrustConfig(name)`. `createClient(options)` builds the same client.
2. MCP: the tools live in
   `packages/apisguru-apis-googleapis.com-certificatemanager-v1-openapi/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict input schema. The tool
   names are `trust_configs_get`, `trust_configs_delete`, `trust_configs_patch`,
   `trust_configs_list`, `trust_configs_create`, `locations_list`,
   `operations_list`, `operations_cancel`, `certificates_list`,
   `certificates_create`, `certificate_maps_list`, `certificate_maps_create`,
   `certificate_map_entries_list`, `certificate_map_entries_create`,
   `certificate_issuance_configs_list`, `certificate_issuance_configs_create`,
   `dns_authorizations_list` and `dns_authorizations_create`.
3. Base URL: `https://certificatemanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`, implicit flow; `Oauth2c`,
   authorization code flow). Pass a token as `accessToken`, or an API key as
   `apiKey`.
5. Resource names: most calls take a full resource name such as
   `projects/p/locations/global/certificateMaps/m1`, not a short id.

```ts
import { createClient } from "apisguru-apis-googleapis.com-certificatemanager-v1-openapi";

const client = createClient({ accessToken: process.env.GOOGLE_ACCESS_TOKEN });
const parent = "projects/demo/locations/global";

const maps = await client.listCertificateMaps(parent, { pageSize: 10 });
const created = await client.createCertificateMap(parent, { description: "demo" }, { certificateMapId: "map-1" });
console.log(maps.certificateMaps?.length, created.name);
```

## Operations (18)

- `certificatemanager.projects.locations.trustConfigs.get` — `GET /v1/{name}`: Gets details of a single TrustConfig.
- `certificatemanager.projects.locations.trustConfigs.delete` — `DELETE /v1/{name}`: Deletes a single TrustConfig.
- `certificatemanager.projects.locations.trustConfigs.patch` — `PATCH /v1/{name}`: Updates a TrustConfig.
- `certificatemanager.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `certificatemanager.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `certificatemanager.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `certificatemanager.projects.locations.certificateIssuanceConfigs.list` — `GET /v1/{parent}/certificateIssuanceConfigs`: Lists CertificateIssuanceConfigs in a given project and location.
- `certificatemanager.projects.locations.certificateIssuanceConfigs.create` — `POST /v1/{parent}/certificateIssuanceConfigs`: Creates a new CertificateIssuanceConfig in a given project and location.
- `certificatemanager.projects.locations.certificateMaps.certificateMapEntries.list` — `GET /v1/{parent}/certificateMapEntries`: Lists CertificateMapEntries in a given project and location.
- `certificatemanager.projects.locations.certificateMaps.certificateMapEntries.create` — `POST /v1/{parent}/certificateMapEntries`: Creates a new CertificateMapEntry in a given project and location.
- `certificatemanager.projects.locations.certificateMaps.list` — `GET /v1/{parent}/certificateMaps`: Lists CertificateMaps in a given project and location.
- `certificatemanager.projects.locations.certificateMaps.create` — `POST /v1/{parent}/certificateMaps`: Creates a new CertificateMap in a given project and location.
- `certificatemanager.projects.locations.certificates.list` — `GET /v1/{parent}/certificates`: Lists Certificates in a given project and location.
- `certificatemanager.projects.locations.certificates.create` — `POST /v1/{parent}/certificates`: Creates a new Certificate in a given project and location.
- `certificatemanager.projects.locations.dnsAuthorizations.list` — `GET /v1/{parent}/dnsAuthorizations`: Lists DnsAuthorizations in a given project and location.
- `certificatemanager.projects.locations.dnsAuthorizations.create` — `POST /v1/{parent}/dnsAuthorizations`: Creates a new DnsAuthorization in a given project and location.
- `certificatemanager.projects.locations.trustConfigs.list` — `GET /v1/{parent}/trustConfigs`: Lists TrustConfigs in a given project and location.
- `certificatemanager.projects.locations.trustConfigs.create` — `POST /v1/{parent}/trustConfigs`: Creates a new TrustConfig in a given project and location.

## What to expect

- Most `create`, `patch` and `delete` calls return a long-running `Operation`,
  not the finished resource. Check `done`, and read `error` if it is set.
- `list` calls return one page plus `nextPageToken`. Pass it back as
  `pageToken` to get the next page.
- A non-2xx response throws `ApiError`, which carries `status` and `body`.
  `429`, `502`, `503` and `504` responses are retried automatically.

## Verify

Run `bun test` inside
`packages/apisguru-apis-googleapis.com-certificatemanager-v1-openapi/`.
