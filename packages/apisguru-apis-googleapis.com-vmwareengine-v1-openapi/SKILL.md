---
name: apisguru-apis-googleapis-com-vmwareengine-v1-openapi
description: Call the VMware Engine API API (version v1, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-vmwareengine-v1-openapi. Use when a task mentions VMware Engine API or operations such as vmwareengine.projects.locations.vmwareEngineNetworks.get, vmwareengine.projects.locations.vmwareEngineNetworks.delete, vmwareengine.projects.locations.vmwareEngineNetworks.patch.
---

# VMware Engine API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the VMware Engine API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-vmwareengine-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-vmwareengine-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://vmwareengine.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 43 shown)

- `vmwareengine.projects.locations.vmwareEngineNetworks.get` — `GET /v1/{name}`: Retrieves a VmwareEngineNetwork resource by its resource name.
- `vmwareengine.projects.locations.vmwareEngineNetworks.delete` — `DELETE /v1/{name}`: Deletes a VmwareEngineNetwork resource.
- `vmwareengine.projects.locations.vmwareEngineNetworks.patch` — `PATCH /v1/{name}`: Modifies a VMware Engine network resource.
- `vmwareengine.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `vmwareengine.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `vmwareengine.projects.locations.dnsBindPermission.grant` — `POST /v1/{name}:grant`: Grants the bind permission to the customer provided principal(user / service account) to bind…
- `vmwareengine.projects.locations.privateClouds.managementDnsZoneBindings.repair` — `POST /v1/{name}:repair`: Retries to create a ManagementDnsZoneBinding resource that is in failed state.
- `vmwareengine.projects.locations.dnsBindPermission.revoke` — `POST /v1/{name}:revoke`: Revokes the bind permission from the customer provided principal(user / service account) on the…
- `vmwareengine.projects.locations.privateClouds.undelete` — `POST /v1/{name}:undelete`: Restores a private cloud that was previously scheduled for deletion by DeletePrivateCloud.
- `vmwareengine.projects.locations.networkPolicies.fetchExternalAddresses` — `GET /v1/{networkPolicy}:fetchExternalAddresses`: Lists external IP addresses assigned to VMware workload VMs within the scope of the given network…
- `vmwareengine.projects.locations.privateClouds.clusters.list` — `GET /v1/{parent}/clusters`: Lists Cluster resources in a given private cloud.
- `vmwareengine.projects.locations.privateClouds.clusters.create` — `POST /v1/{parent}/clusters`: Creates a new cluster in a given private cloud.
- `vmwareengine.projects.locations.networkPolicies.externalAccessRules.list` — `GET /v1/{parent}/externalAccessRules`: Lists ExternalAccessRule resources in the specified network policy.
- `vmwareengine.projects.locations.networkPolicies.externalAccessRules.create` — `POST /v1/{parent}/externalAccessRules`: Creates a new external access rule in a given network policy.
- `vmwareengine.projects.locations.privateClouds.externalAddresses.list` — `GET /v1/{parent}/externalAddresses`: Lists external IP addresses assigned to VMware workload VMs in a given private cloud.
- `vmwareengine.projects.locations.privateClouds.externalAddresses.create` — `POST /v1/{parent}/externalAddresses`: Creates a new ExternalAddress resource in a given private cloud.
- `vmwareengine.projects.locations.privateClouds.hcxActivationKeys.list` — `GET /v1/{parent}/hcxActivationKeys`: Lists HcxActivationKey resources in a given private cloud.
- `vmwareengine.projects.locations.privateClouds.hcxActivationKeys.create` — `POST /v1/{parent}/hcxActivationKeys`: Creates a new HCX activation key in a given private cloud.
- `vmwareengine.projects.locations.privateClouds.loggingServers.list` — `GET /v1/{parent}/loggingServers`: Lists logging servers configured for a given private cloud.
- `vmwareengine.projects.locations.privateClouds.loggingServers.create` — `POST /v1/{parent}/loggingServers`: Create a new logging server for a given private cloud.
- `vmwareengine.projects.locations.privateClouds.managementDnsZoneBindings.list` — `GET /v1/{parent}/managementDnsZoneBindings`: Lists Consumer VPCs bound to Management DNS Zone of a given private cloud.
- `vmwareengine.projects.locations.privateClouds.managementDnsZoneBindings.create` — `POST /v1/{parent}/managementDnsZoneBindings`: Creates a new ManagementDnsZoneBinding resource in a private cloud.
- `vmwareengine.projects.locations.networkPeerings.list` — `GET /v1/{parent}/networkPeerings`: Lists NetworkPeering resources in a given project.
- `vmwareengine.projects.locations.networkPeerings.create` — `POST /v1/{parent}/networkPeerings`: Creates a new network peering between the peer network and VMware Engine network provided in a…
- `vmwareengine.projects.locations.networkPolicies.list` — `GET /v1/{parent}/networkPolicies`: Lists NetworkPolicy resources in a specified project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-vmwareengine-v1-openapi/`.
