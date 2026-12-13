---
name: apisguru-apis-googleapis-com-androiddeviceprovisioning-v1-425fc
description: Call the Android Device Provisioning Partner API API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi. Use when a task mentions Android Device Provisioning Partner API or operations such as androiddeviceprovisioning.customers.list, androiddeviceprovisioning.partners.devices.metadata, androiddeviceprovisioning.partners.customers.list.
---

# Android Device Provisioning Partner API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Android Device Provisioning Partner API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://androiddeviceprovisioning.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (24)

- `androiddeviceprovisioning.customers.list` — `GET /v1/customers`: Lists the user's customer accounts.
- `androiddeviceprovisioning.partners.devices.metadata` — `POST /v1/partners/{metadataOwnerId}/devices/{deviceId}/metadata`: Updates reseller metadata associated with the device.
- `androiddeviceprovisioning.partners.customers.list` — `GET /v1/partners/{partnerId}/customers`: Lists the customers that are enrolled to the reseller identified by the partnerId argument.
- `androiddeviceprovisioning.partners.devices.claim` — `POST /v1/partners/{partnerId}/devices:claim`: Claims a device for a customer and adds it to zero-touch enrollment.
- `androiddeviceprovisioning.partners.devices.claimAsync` — `POST /v1/partners/{partnerId}/devices:claimAsync`: Claims a batch of devices for a customer asynchronously.
- `androiddeviceprovisioning.partners.devices.findByIdentifier` — `POST /v1/partners/{partnerId}/devices:findByIdentifier`: Finds devices by hardware identifiers, such as IMEI.
- `androiddeviceprovisioning.partners.devices.findByOwner` — `POST /v1/partners/{partnerId}/devices:findByOwner`: Finds devices claimed for customers.
- `androiddeviceprovisioning.partners.devices.getSimLockState` — `POST /v1/partners/{partnerId}/devices:getSimLockState`: Gets a device's SIM lock state.
- `androiddeviceprovisioning.partners.devices.unclaim` — `POST /v1/partners/{partnerId}/devices:unclaim`: Unclaims a device from a customer and removes it from zero-touch enrollment.
- `androiddeviceprovisioning.partners.devices.unclaimAsync` — `POST /v1/partners/{partnerId}/devices:unclaimAsync`: Unclaims a batch of devices for a customer asynchronously.
- `androiddeviceprovisioning.partners.devices.updateMetadataAsync` — `POST /v1/partners/{partnerId}/devices:updateMetadataAsync`: Updates the reseller metadata attached to a batch of devices.
- `androiddeviceprovisioning.partners.devices.get` — `GET /v1/{name}`: Gets a device.
- `androiddeviceprovisioning.customers.configurations.delete` — `DELETE /v1/{name}`: Deletes an unused configuration.
- `androiddeviceprovisioning.customers.configurations.patch` — `PATCH /v1/{name}`: Updates a configuration's field values.
- `androiddeviceprovisioning.customers.configurations.list` — `GET /v1/{parent}/configurations`: Lists a customer's configurations.
- `androiddeviceprovisioning.customers.configurations.create` — `POST /v1/{parent}/configurations`: Creates a new configuration.
- `androiddeviceprovisioning.partners.vendors.customers.list` — `GET /v1/{parent}/customers`: Lists the customers of the vendor.
- `androiddeviceprovisioning.partners.customers.create` — `POST /v1/{parent}/customers`: Creates a customer for zero-touch enrollment.
- `androiddeviceprovisioning.customers.devices.list` — `GET /v1/{parent}/devices`: Lists a customer's devices.
- `androiddeviceprovisioning.customers.devices.applyConfiguration` — `POST /v1/{parent}/devices:applyConfiguration`: Applies a Configuration to the device to register the device for zero-touch enrollment.
- `androiddeviceprovisioning.customers.devices.removeConfiguration` — `POST /v1/{parent}/devices:removeConfiguration`: Removes a configuration from device.
- `androiddeviceprovisioning.customers.devices.unclaim` — `POST /v1/{parent}/devices:unclaim`: Unclaims a device from a customer and removes it from zero-touch enrollment.
- `androiddeviceprovisioning.customers.dpcs.list` — `GET /v1/{parent}/dpcs`: Lists the DPCs (device policy controllers) that support zero-touch enrollment.
- `androiddeviceprovisioning.partners.vendors.list` — `GET /v1/{parent}/vendors`: Lists the vendors of the partner.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-androiddeviceprovisioning-v1-openapi/`.
