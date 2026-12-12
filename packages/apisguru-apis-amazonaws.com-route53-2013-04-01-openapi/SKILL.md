---
name: apisguru-apis-amazonaws-com-route53-2013-04-01-openapi
description: Call the Amazon Route 53 API (version 2013-04-01, 70 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-route53-2013-04-01-openapi. Use when a task mentions Amazon Route 53 or operations such as ActivateKeySigningKey, AssociateVPCWithHostedZone, ListCidrLocations.
---

# Amazon Route 53

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Route 53 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://route53.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 70 shown)

- `ActivateKeySigningKey` — `POST /2013-04-01/keysigningkey/{HostedZoneId}/{Name}/activate`: Activates a key-signing key (KSK) so that it can be used for signing by DNSSEC.
- `AssociateVPCWithHostedZone` — `POST /2013-04-01/hostedzone/{Id}/associatevpc`: Associates an Amazon VPC with a private hosted zone.
- `ListCidrLocations` — `GET /2013-04-01/cidrcollection/{CidrCollectionId}`: Returns a paginated list of CIDR locations for the given collection (metadata only, does not…
- `ChangeCidrCollection` — `POST /2013-04-01/cidrcollection/{CidrCollectionId}`: Creates, changes, or deletes CIDR blocks within a collection.
- `DeleteCidrCollection` — `DELETE /2013-04-01/cidrcollection/{CidrCollectionId}`: Deletes a CIDR collection in the current Amazon Web Services account.
- `ChangeResourceRecordSets` — `POST /2013-04-01/hostedzone/{Id}/rrset/`: Creates, changes, or deletes a resource record set, which contains authoritative DNS information…
- `ListTagsForResource` — `GET /2013-04-01/tags/{ResourceType}/{ResourceId}`: Lists tags for one health check or hosted zone.
- `ChangeTagsForResource` — `POST /2013-04-01/tags/{ResourceType}/{ResourceId}`: Adds, edits, or deletes tags for a health check or a hosted zone.
- `ListCidrCollections` — `GET /2013-04-01/cidrcollection`: Returns a paginated list of CIDR collections in the Amazon Web Services account (metadata only).
- `CreateCidrCollection` — `POST /2013-04-01/cidrcollection`: Creates a CIDR collection in the current Amazon Web Services account.
- `ListHealthChecks` — `GET /2013-04-01/healthcheck`: Retrieve a list of the health checks that are associated with the current Amazon Web Services…
- `CreateHealthCheck` — `POST /2013-04-01/healthcheck`: Creates a new health check.
- `ListHostedZones` — `GET /2013-04-01/hostedzone`: Retrieves a list of the public and private hosted zones that are associated with the current…
- `CreateHostedZone` — `POST /2013-04-01/hostedzone`: Creates a new public or private hosted zone.
- `CreateKeySigningKey` — `POST /2013-04-01/keysigningkey`: Creates a new key-signing key (KSK) associated with a hosted zone.
- `ListQueryLoggingConfigs` — `GET /2013-04-01/queryloggingconfig`: Lists the configurations for DNS query logging that are associated with the current Amazon Web…
- `CreateQueryLoggingConfig` — `POST /2013-04-01/queryloggingconfig`: Creates a configuration for DNS query logging.
- `ListReusableDelegationSets` — `GET /2013-04-01/delegationset`: Retrieves a list of the reusable delegation sets that are associated with the current Amazon Web…
- `CreateReusableDelegationSet` — `POST /2013-04-01/delegationset`: Creates a delegation set (a group of four name servers) that can be reused by multiple hosted…
- `CreateTrafficPolicy` — `POST /2013-04-01/trafficpolicy`: Creates a traffic policy, which you use to create multiple DNS resource record sets for one domain…
- `CreateTrafficPolicyInstance` — `POST /2013-04-01/trafficpolicyinstance`: Creates resource record sets in a specified hosted zone based on the settings in a specified…
- `CreateTrafficPolicyVersion` — `POST /2013-04-01/trafficpolicy/{Id}`: Creates a new version of an existing traffic policy.
- `ListVPCAssociationAuthorizations` — `GET /2013-04-01/hostedzone/{Id}/authorizevpcassociation`: Gets a list of the VPCs that were created by other accounts and that can be associated with a…
- `CreateVPCAssociationAuthorization` — `POST /2013-04-01/hostedzone/{Id}/authorizevpcassociation`: Authorizes the Amazon Web Services account that created a specified VPC to submit an…
- `DeactivateKeySigningKey` — `POST /2013-04-01/keysigningkey/{HostedZoneId}/{Name}/deactivate`: Deactivates a key-signing key (KSK) so that it will not be used for signing by DNSSEC.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/`.
