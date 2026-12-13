---
name: apisguru-apis-googleapis-com-baremetalsolution-v2-openapi
description: Call the Bare Metal Solution API API (version v2, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-baremetalsolution-v2-openapi. Use when a task mentions Bare Metal Solution API or operations such as baremetalsolution.projects.locations.instances.detachLun, baremetalsolution.projects.locations.networks.listNetworkUsage, baremetalsolution.projects.locations.volumes.snapshots.get.
---

# Bare Metal Solution API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Bare Metal Solution API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-baremetalsolution-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-baremetalsolution-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://baremetalsolution.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 30 shown)

- `baremetalsolution.projects.locations.instances.detachLun` — `POST /v2/{instance}:detachLun`: Detach LUN from Instance.
- `baremetalsolution.projects.locations.networks.listNetworkUsage` — `GET /v2/{location}/networks:listNetworkUsage`: List all Networks (and used IPs for each Network) in the vendor account associated with the…
- `baremetalsolution.projects.locations.volumes.snapshots.get` — `GET /v2/{name}`: Returns the specified snapshot resource.
- `baremetalsolution.projects.locations.volumes.snapshots.delete` — `DELETE /v2/{name}`: Deletes a volume snapshot.
- `baremetalsolution.projects.locations.volumes.patch` — `PATCH /v2/{name}`: Update details of a single storage volume.
- `baremetalsolution.projects.locations.list` — `GET /v2/{name}/locations`: Lists information about the supported locations for this service.
- `baremetalsolution.projects.locations.instances.disableInteractiveSerialConsole` — `POST /v2/{name}:disableInteractiveSerialConsole`: Disable the interactive serial console feature on an instance.
- `baremetalsolution.projects.locations.instances.enableInteractiveSerialConsole` — `POST /v2/{name}:enableInteractiveSerialConsole`: Enable the interactive serial console feature on an instance.
- `baremetalsolution.projects.locations.volumes.luns.evict` — `POST /v2/{name}:evict`: Skips lun's cooloff and deletes it now.
- `baremetalsolution.projects.locations.instances.loadAuthInfo` — `GET /v2/{name}:loadAuthInfo`: Load auth info for a server.
- `baremetalsolution.projects.locations.volumes.rename` — `POST /v2/{name}:rename`: RenameVolume sets a new name for a volume.
- `baremetalsolution.projects.locations.instances.reset` — `POST /v2/{name}:reset`: Perform an ungraceful, hard reset on a server.
- `baremetalsolution.projects.locations.instances.start` — `POST /v2/{name}:start`: Starts a server that was shutdown.
- `baremetalsolution.projects.locations.instances.stop` — `POST /v2/{name}:stop`: Stop a running server.
- `baremetalsolution.projects.locations.instances.list` — `GET /v2/{parent}/instances`: List servers in a given project and location.
- `baremetalsolution.projects.locations.volumes.luns.list` — `GET /v2/{parent}/luns`: List storage volume luns for given storage volume.
- `baremetalsolution.projects.locations.networks.list` — `GET /v2/{parent}/networks`: List network in a given project and location.
- `baremetalsolution.projects.locations.nfsShares.list` — `GET /v2/{parent}/nfsShares`: List NFS shares.
- `baremetalsolution.projects.locations.nfsShares.create` — `POST /v2/{parent}/nfsShares`: Create an NFS share.
- `baremetalsolution.projects.locations.osImages.list` — `GET /v2/{parent}/osImages`: Retrieves the list of OS images which are currently approved.
- `baremetalsolution.projects.locations.provisioningConfigs.create` — `POST /v2/{parent}/provisioningConfigs`: Create new ProvisioningConfig.
- `baremetalsolution.projects.locations.provisioningConfigs.submit` — `POST /v2/{parent}/provisioningConfigs:submit`: Submit a provisiong configuration for a given project.
- `baremetalsolution.projects.locations.provisioningQuotas.list` — `GET /v2/{parent}/provisioningQuotas`: List the budget details to provision resources on a given project.
- `baremetalsolution.projects.locations.volumes.snapshots.list` — `GET /v2/{parent}/snapshots`: Retrieves the list of snapshots for the specified volume.
- `baremetalsolution.projects.locations.volumes.snapshots.create` — `POST /v2/{parent}/snapshots`: Takes a snapshot of a boot volume.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-baremetalsolution-v2-openapi/`.
