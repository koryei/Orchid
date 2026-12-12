---
name: apisguru-apis-googleapis-com-dns-v2-openapi
description: Call the Cloud DNS API API (version v2, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-dns-v2-openapi. Use when a task mentions Cloud DNS API or operations such as dns.projects.get, dns.managedZones.list, dns.managedZones.create.
---

# Cloud DNS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud DNS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-dns-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-dns-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://dns.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 40 shown)

- `dns.projects.get` — `GET /dns/v2/projects/{project}/locations/{location}`: Fetches the representation of an existing Project.
- `dns.managedZones.list` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones`: Enumerates ManagedZones that have been created but not yet deleted.
- `dns.managedZones.create` — `POST /dns/v2/projects/{project}/locations/{location}/managedZones`: Creates a new ManagedZone.
- `dns.managedZones.get` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}`: Fetches the representation of an existing ManagedZone.
- `dns.managedZones.update` — `PUT /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}`: Updates an existing ManagedZone.
- `dns.managedZones.delete` — `DELETE /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}`: Deletes a previously created ManagedZone.
- `dns.managedZones.patch` — `PATCH /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}`: Applies a partial update to an existing ManagedZone.
- `dns.changes.list` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/changes`: Enumerates Changes to a ResourceRecordSet collection.
- `dns.changes.create` — `POST /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/changes`: Atomically updates the ResourceRecordSet collection.
- `dns.changes.get` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/changes/{changeId}`: Fetches the representation of an existing Change.
- `dns.dnsKeys.list` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/dnsKeys`: Enumerates DnsKeys to a ResourceRecordSet collection.
- `dns.dnsKeys.get` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/dnsKeys/{dnsKeyId}`: Fetches the representation of an existing DnsKey.
- `dns.managedZoneOperations.list` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/operations`: Enumerates Operations for the given ManagedZone.
- `dns.managedZoneOperations.get` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/operations/{operation}`: Fetches the representation of an existing Operation.
- `dns.resourceRecordSets.list` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/rrsets`: Enumerates ResourceRecordSets that you have created but not yet deleted.
- `dns.resourceRecordSets.create` — `POST /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/rrsets`: Creates a new ResourceRecordSet.
- `dns.resourceRecordSets.get` — `GET /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/rrsets/{name}/{type}`: Fetches the representation of an existing ResourceRecordSet.
- `dns.resourceRecordSets.delete` — `DELETE /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/rrsets/{name}/{type}`: Deletes a previously created ResourceRecordSet.
- `dns.resourceRecordSets.patch` — `PATCH /dns/v2/projects/{project}/locations/{location}/managedZones/{managedZone}/rrsets/{name}/{type}`: Applies a partial update to an existing ResourceRecordSet.
- `dns.policies.list` — `GET /dns/v2/projects/{project}/locations/{location}/policies`: Enumerates all Policies associated with a project.
- `dns.policies.create` — `POST /dns/v2/projects/{project}/locations/{location}/policies`: Creates a new Policy.
- `dns.policies.get` — `GET /dns/v2/projects/{project}/locations/{location}/policies/{policy}`: Fetches the representation of an existing Policy.
- `dns.policies.update` — `PUT /dns/v2/projects/{project}/locations/{location}/policies/{policy}`: Updates an existing Policy.
- `dns.policies.delete` — `DELETE /dns/v2/projects/{project}/locations/{location}/policies/{policy}`: Deletes a previously created Policy.
- `dns.policies.patch` — `PATCH /dns/v2/projects/{project}/locations/{location}/policies/{policy}`: Applies a partial update to an existing Policy.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-dns-v2-openapi/`.
