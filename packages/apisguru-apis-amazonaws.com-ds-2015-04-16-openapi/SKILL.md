---
name: apisguru-apis-amazonaws-com-ds-2015-04-16-openapi
description: Call the AWS Directory Service API (version 2015-04-16, 67 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ds-2015-04-16-openapi. Use when a task mentions AWS Directory Service or operations such as AcceptSharedDirectory, AddIpRoutes, AddRegion.
---

# AWS Directory Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Directory Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ds.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 67 shown)

- `AcceptSharedDirectory` — `POST /#X-Amz-Target=DirectoryService_20150416.AcceptSharedDirectory`: Accepts a directory sharing request that was sent from the directory owner account.
- `AddIpRoutes` — `POST /#X-Amz-Target=DirectoryService_20150416.AddIpRoutes`: If the DNS server for your self-managed domain uses a publicly addressable IP address, you must…
- `AddRegion` — `POST /#X-Amz-Target=DirectoryService_20150416.AddRegion`: Adds two domain controllers in the specified Region for the specified directory.
- `AddTagsToResource` — `POST /#X-Amz-Target=DirectoryService_20150416.AddTagsToResource`: Adds or overwrites one or more tags for the specified directory.
- `CancelSchemaExtension` — `POST /#X-Amz-Target=DirectoryService_20150416.CancelSchemaExtension`: Cancels an in-progress schema extension to a Microsoft AD directory.
- `ConnectDirectory` — `POST /#X-Amz-Target=DirectoryService_20150416.ConnectDirectory`: Creates an AD Connector to connect to a self-managed directory.
- `CreateAlias` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateAlias`: Creates an alias for a directory and assigns the alias to the directory.
- `CreateComputer` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateComputer`: Creates an Active Directory computer object in the specified directory.
- `CreateConditionalForwarder` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateConditionalForwarder`: Creates a conditional forwarder associated with your Amazon Web Services directory.
- `CreateDirectory` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateDirectory`: Creates a Simple AD directory.
- `CreateLogSubscription` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateLogSubscription`: Creates a subscription to forward real-time Directory Service domain controller security logs to…
- `CreateMicrosoftAD` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateMicrosoftAD`: Creates a Microsoft AD directory in the Amazon Web Services Cloud.
- `CreateSnapshot` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateSnapshot`: Creates a snapshot of a Simple AD or Microsoft AD directory in the Amazon Web Services cloud.
- `CreateTrust` — `POST /#X-Amz-Target=DirectoryService_20150416.CreateTrust`: Directory Service for Microsoft Active Directory allows you to configure trust relationships.
- `DeleteConditionalForwarder` — `POST /#X-Amz-Target=DirectoryService_20150416.DeleteConditionalForwarder`: Deletes a conditional forwarder that has been set up for your Amazon Web Services directory.
- `DeleteDirectory` — `POST /#X-Amz-Target=DirectoryService_20150416.DeleteDirectory`: Deletes an Directory Service directory.
- `DeleteLogSubscription` — `POST /#X-Amz-Target=DirectoryService_20150416.DeleteLogSubscription`: Deletes the specified log subscription.
- `DeleteSnapshot` — `POST /#X-Amz-Target=DirectoryService_20150416.DeleteSnapshot`: Deletes a directory snapshot.
- `DeleteTrust` — `POST /#X-Amz-Target=DirectoryService_20150416.DeleteTrust`: Deletes an existing trust relationship between your Managed Microsoft AD directory and an external…
- `DeregisterCertificate` — `POST /#X-Amz-Target=DirectoryService_20150416.DeregisterCertificate`: Deletes from the system the certificate that was registered for secure LDAP or client certificate…
- `DeregisterEventTopic` — `POST /#X-Amz-Target=DirectoryService_20150416.DeregisterEventTopic`: Removes the specified directory as a publisher to the specified Amazon SNS topic.
- `DescribeCertificate` — `POST /#X-Amz-Target=DirectoryService_20150416.DescribeCertificate`: Displays information about the certificate registered for secure LDAP or client certificate…
- `DescribeClientAuthenticationSettings` — `POST /#X-Amz-Target=DirectoryService_20150416.DescribeClientAuthenticationSettings`: Retrieves information about the type of client authentication for the specified directory, if the…
- `DescribeConditionalForwarders` — `POST /#X-Amz-Target=DirectoryService_20150416.DescribeConditionalForwarders`: Obtains information about the conditional forwarders for this account.
- `DescribeDirectories` — `POST /#X-Amz-Target=DirectoryService_20150416.DescribeDirectories`: Obtains information about the directories that belong to this account.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/`.
