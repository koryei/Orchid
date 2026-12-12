---
name: apisguru-apis-googleapis-com-servicenetworking-v1-openapi
description: Call the Service Networking API API (version v1, 25 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-servicenetworking-v1-openapi. Use when a task mentions Service Networking API or operations such as servicenetworking.services.projects.global.networks.dnsZones.get, servicenetworking.services.connections.deleteConnection, servicenetworking.services.projects.global.networks.peeredDnsDomains.delete.
---

# Service Networking API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Networking API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-servicenetworking-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-servicenetworking-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://servicenetworking.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25)

- `servicenetworking.services.projects.global.networks.dnsZones.get` — `GET /v1/{name}`: Service producers can use this method to retrieve a DNS zone in the shared producer host project…
- `servicenetworking.services.connections.deleteConnection` — `POST /v1/{name}`: Deletes a private service access connection.
- `servicenetworking.services.projects.global.networks.peeredDnsDomains.delete` — `DELETE /v1/{name}`: Deletes a peered DNS domain.
- `servicenetworking.services.connections.patch` — `PATCH /v1/{name}`: Updates the allocated ranges that are assigned to a connection.
- `servicenetworking.services.projects.global.networks.getVpcServiceControls` — `GET /v1/{name}/vpcServiceControls`: Consumers use this method to find out the state of VPC Service Controls.
- `servicenetworking.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `servicenetworking.services.connections.list` — `GET /v1/{parent}/connections`: List the private connections that are configured in a service consumer's VPC network.
- `servicenetworking.services.connections.create` — `POST /v1/{parent}/connections`: Creates a private connection that establishes a VPC Network Peering connection to a VPC network in…
- `servicenetworking.services.dnsRecordSets.add` — `POST /v1/{parent}/dnsRecordSets:add`: Service producers can use this method to add DNS record sets to private DNS zones in the shared…
- `servicenetworking.services.dnsRecordSets.get` — `GET /v1/{parent}/dnsRecordSets:get`: Producers can use this method to retrieve information about the DNS record set added to the…
- `servicenetworking.services.dnsRecordSets.list` — `GET /v1/{parent}/dnsRecordSets:list`: Producers can use this method to retrieve a list of available DNS RecordSets available inside the…
- `servicenetworking.services.dnsRecordSets.remove` — `POST /v1/{parent}/dnsRecordSets:remove`: Service producers can use this method to remove DNS record sets from private DNS zones in the…
- `servicenetworking.services.dnsRecordSets.update` — `POST /v1/{parent}/dnsRecordSets:update`: Service producers can use this method to update DNS record sets from private DNS zones in the…
- `servicenetworking.services.dnsZones.add` — `POST /v1/{parent}/dnsZones:add`: Service producers can use this method to add private DNS zones in the shared producer host project…
- `servicenetworking.services.projects.global.networks.dnsZones.list` — `GET /v1/{parent}/dnsZones:list`: Service producers can use this method to retrieve a list of available DNS zones in the shared…
- `servicenetworking.services.dnsZones.remove` — `POST /v1/{parent}/dnsZones:remove`: Service producers can use this method to remove private DNS zones in the shared producer host…
- `servicenetworking.services.projects.global.networks.peeredDnsDomains.list` — `GET /v1/{parent}/peeredDnsDomains`: Lists peered DNS domains for a connection.
- `servicenetworking.services.projects.global.networks.peeredDnsDomains.create` — `POST /v1/{parent}/peeredDnsDomains`: Creates a peered DNS domain which sends requests for records in given namespace originating in the…
- `servicenetworking.services.roles.add` — `POST /v1/{parent}/roles:add`: Service producers can use this method to add roles in the shared VPC host project.
- `servicenetworking.services.addSubnetwork` — `POST /v1/{parent}:addSubnetwork`: For service producers, provisions a new subnet in a peered service's shared VPC network in the…
- `servicenetworking.services.disableVpcServiceControls` — `PATCH /v1/{parent}:disableVpcServiceControls`: Disables VPC service controls for a connection.
- `servicenetworking.services.enableVpcServiceControls` — `PATCH /v1/{parent}:enableVpcServiceControls`: Enables VPC service controls for a connection.
- `servicenetworking.services.searchRange` — `POST /v1/{parent}:searchRange`: Service producers can use this method to find a currently unused range within consumer allocated…
- `servicenetworking.services.projects.global.networks.updateConsumerConfig` — `PATCH /v1/{parent}:updateConsumerConfig`: Service producers use this method to update the configuration of their connection including the…
- `servicenetworking.services.validate` — `POST /v1/{parent}:validate`: Service producers use this method to validate if the consumer provided network, project and…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-servicenetworking-v1-openapi/`.
