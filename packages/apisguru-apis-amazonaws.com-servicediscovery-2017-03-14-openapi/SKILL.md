---
name: apisguru-apis-amazonaws-com-servicediscovery-2017-03-14-openapi
description: Call the AWS Cloud Map API (version 2017-03-14, 26 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-servicediscovery-2017-03-14-openapi. Use when a task mentions AWS Cloud Map or operations such as CreateHttpNamespace, CreatePrivateDnsNamespace, CreatePublicDnsNamespace.
---

# AWS Cloud Map

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Cloud Map API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-servicediscovery-2017-03-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-servicediscovery-2017-03-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://servicediscovery.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 26 shown)

- `CreateHttpNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.CreateHttpNamespace`: Creates an HTTP namespace.
- `CreatePrivateDnsNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.CreatePrivateDnsNamespace`: Creates a private namespace based on DNS, which is visible only inside a specified Amazon VPC.
- `CreatePublicDnsNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.CreatePublicDnsNamespace`: Creates a public namespace based on DNS, which is visible on the internet.
- `CreateService` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.CreateService`: Creates a service.
- `DeleteNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.DeleteNamespace`: Deletes a namespace from the current account.
- `DeleteService` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.DeleteService`: Deletes a specified service.
- `DeregisterInstance` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.DeregisterInstance`: Deletes the Amazon Route 53 DNS records and health check, if any, that Cloud Map created for the…
- `DiscoverInstances` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.DiscoverInstances`: Discovers registered instances for a specified namespace and service.
- `GetInstance` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.GetInstance`: Gets information about a specified instance.
- `GetInstancesHealthStatus` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.GetInstancesHealthStatus`: Gets the current health status ( Healthy , Unhealthy , or Unknown ) of one or more instances that…
- `GetNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.GetNamespace`: Gets information about a namespace.
- `GetOperation` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.GetOperation`: Gets information about any operation that returns an operation ID in the response, such as a…
- `GetService` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.GetService`: Gets the settings for a specified service.
- `ListInstances` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.ListInstances`: Lists summary information about the instances that you registered by using a specified service.
- `ListNamespaces` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.ListNamespaces`: Lists summary information about the namespaces that were created by the current Amazon Web…
- `ListOperations` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.ListOperations`: Lists operations that match the criteria that you specify.
- `ListServices` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.ListServices`: Lists summary information for all the services that are associated with one or more specified…
- `ListTagsForResource` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.ListTagsForResource`: Lists tags for the specified resource.
- `RegisterInstance` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.RegisterInstance`: Creates or updates one or more records and, optionally, creates a health check based on the…
- `TagResource` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.TagResource`: Adds one or more tags to the specified resource.
- `UntagResource` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.UntagResource`: Removes one or more tags from the specified resource.
- `UpdateHttpNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.UpdateHttpNamespace`: Updates an HTTP namespace.
- `UpdateInstanceCustomHealthStatus` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.UpdateInstanceCustomHealthStatus`: Submits a request to change the health status of a custom health check to healthy or unhealthy.
- `UpdatePrivateDnsNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.UpdatePrivateDnsNamespace`: Updates a private DNS namespace.
- `UpdatePublicDnsNamespace` — `POST /#X-Amz-Target=Route53AutoNaming_v20170314.UpdatePublicDnsNamespace`: Updates a public DNS namespace.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-servicediscovery-2017-03-14-openapi/`.
