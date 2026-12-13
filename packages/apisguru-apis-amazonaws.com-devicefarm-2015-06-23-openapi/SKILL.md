---
name: apisguru-apis-amazonaws-com-devicefarm-2015-06-23-openapi
description: Call the AWS Device Farm API (version 2015-06-23, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-devicefarm-2015-06-23-openapi. Use when a task mentions AWS Device Farm or operations such as CreateDevicePool, CreateInstanceProfile, CreateNetworkProfile.
---

# AWS Device Farm

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Device Farm API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-devicefarm-2015-06-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-devicefarm-2015-06-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://devicefarm.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 77 shown)

- `CreateDevicePool` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateDevicePool`: Creates a device pool.
- `CreateInstanceProfile` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateInstanceProfile`: Creates a profile that can be applied to one or more private fleet device instances.
- `CreateNetworkProfile` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateNetworkProfile`: Creates a network profile.
- `CreateProject` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateProject`: Creates a project.
- `CreateRemoteAccessSession` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateRemoteAccessSession`: Specifies and starts a remote access session.
- `CreateTestGridProject` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateTestGridProject`: Creates a Selenium testing project.
- `CreateTestGridUrl` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateTestGridUrl`: Creates a signed, short-term URL that can be passed to a Selenium RemoteWebDriver constructor.
- `CreateUpload` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateUpload`: Uploads an app or test scripts.
- `CreateVPCEConfiguration` — `POST /#X-Amz-Target=DeviceFarm_20150623.CreateVPCEConfiguration`: Creates a configuration record in Device Farm for your Amazon Virtual Private Cloud (VPC) endpoint.
- `DeleteDevicePool` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteDevicePool`: Deletes a device pool given the pool ARN.
- `DeleteInstanceProfile` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteInstanceProfile`: Deletes a profile that can be applied to one or more private device instances.
- `DeleteNetworkProfile` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteNetworkProfile`: Deletes a network profile.
- `DeleteProject` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteProject`: Deletes an AWS Device Farm project, given the project ARN.
- `DeleteRemoteAccessSession` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteRemoteAccessSession`: Deletes a completed remote access session and its results.
- `DeleteRun` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteRun`: Deletes the run, given the run ARN.
- `DeleteTestGridProject` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteTestGridProject`: Deletes a Selenium testing project and all content generated under it.
- `DeleteUpload` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteUpload`: Deletes an upload given the upload ARN.
- `DeleteVPCEConfiguration` — `POST /#X-Amz-Target=DeviceFarm_20150623.DeleteVPCEConfiguration`: Deletes a configuration for your Amazon Virtual Private Cloud (VPC) endpoint.
- `GetAccountSettings` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetAccountSettings`: Returns the number of unmetered iOS or unmetered Android devices that have been purchased by the…
- `GetDevice` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetDevice`: Gets information about a unique device type.
- `GetDeviceInstance` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetDeviceInstance`: Returns information about a device instance that belongs to a private device fleet.
- `GetDevicePool` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetDevicePool`: Gets information about a device pool.
- `GetDevicePoolCompatibility` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetDevicePoolCompatibility`: Gets information about compatibility with a device pool.
- `GetInstanceProfile` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetInstanceProfile`: Returns information about the specified instance profile.
- `GetJob` — `POST /#X-Amz-Target=DeviceFarm_20150623.GetJob`: Gets information about a job.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-devicefarm-2015-06-23-openapi/`.
