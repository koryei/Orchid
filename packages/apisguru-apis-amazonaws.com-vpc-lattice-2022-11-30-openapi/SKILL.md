---
name: apisguru-apis-amazonaws-com-vpc-lattice-2022-11-30-openapi
description: Call the Amazon VPC Lattice API (version 2022-11-30, 52 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-vpc-lattice-2022-11-30-openapi. Use when a task mentions Amazon VPC Lattice or operations such as ListRules, CreateRule, BatchUpdateRule.
---

# Amazon VPC Lattice

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon VPC Lattice API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-vpc-lattice-2022-11-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-vpc-lattice-2022-11-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://vpc-lattice.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 52 shown)

- `ListRules` — `GET /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules`: Lists the rules for the listener.
- `CreateRule` — `POST /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules`: Creates a listener rule.
- `BatchUpdateRule` — `PATCH /services/{serviceIdentifier}/listeners/{listenerIdentifier}/rules`: Updates the listener rules in a batch.
- `CreateAccessLogSubscription` — `POST /accesslogsubscriptions`: Enables access logs to be sent to Amazon CloudWatch, Amazon S3, and Amazon Kinesis Data Firehose.
- `ListListeners` — `GET /services/{serviceIdentifier}/listeners`: Lists the listeners for the specified service.
- `CreateListener` — `POST /services/{serviceIdentifier}/listeners`: Creates a listener for a service.
- `ListServices` — `GET /services`: Lists the services owned by the caller account or shared with the caller account.
- `CreateService` — `POST /services`: Creates a service.
- `ListServiceNetworks` — `GET /servicenetworks`: Lists the service networks owned by the caller account or shared with the caller account.
- `CreateServiceNetwork` — `POST /servicenetworks`: Creates a service network.
- `ListServiceNetworkServiceAssociations` — `GET /servicenetworkserviceassociations`: Lists the associations between the service network and the service.
- `CreateServiceNetworkServiceAssociation` — `POST /servicenetworkserviceassociations`: Associates a service with a service network.
- `ListServiceNetworkVpcAssociations` — `GET /servicenetworkvpcassociations`: Lists the service network and VPC associations.
- `CreateServiceNetworkVpcAssociation` — `POST /servicenetworkvpcassociations`: Associates a VPC with a service network.
- `ListTargetGroups` — `GET /targetgroups`: Lists your target groups.
- `CreateTargetGroup` — `POST /targetgroups`: Creates a target group.
- `GetAccessLogSubscription` — `GET /accesslogsubscriptions/{accessLogSubscriptionIdentifier}`: Retrieves information about the specified access log subscription.
- `DeleteAccessLogSubscription` — `DELETE /accesslogsubscriptions/{accessLogSubscriptionIdentifier}`: Deletes the specified access log subscription.
- `UpdateAccessLogSubscription` — `PATCH /accesslogsubscriptions/{accessLogSubscriptionIdentifier}`: Updates the specified access log subscription.
- `GetAuthPolicy` — `GET /authpolicy/{resourceIdentifier}`: Retrieves information about the auth policy for the specified service or service network.
- `PutAuthPolicy` — `PUT /authpolicy/{resourceIdentifier}`: Creates or updates the auth policy.
- `DeleteAuthPolicy` — `DELETE /authpolicy/{resourceIdentifier}`: Deletes the specified auth policy.
- `GetListener` — `GET /services/{serviceIdentifier}/listeners/{listenerIdentifier}`: Retrieves information about the specified listener for the specified service.
- `DeleteListener` — `DELETE /services/{serviceIdentifier}/listeners/{listenerIdentifier}`: Deletes the specified listener.
- `UpdateListener` — `PATCH /services/{serviceIdentifier}/listeners/{listenerIdentifier}`: Updates the specified listener for the specified service.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-vpc-lattice-2022-11-30-openapi/`.
