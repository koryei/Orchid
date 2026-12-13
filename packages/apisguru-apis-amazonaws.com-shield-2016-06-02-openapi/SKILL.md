---
name: apisguru-apis-amazonaws-com-shield-2016-06-02-openapi
description: Call the AWS Shield API (version 2016-06-02, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-shield-2016-06-02-openapi. Use when a task mentions AWS Shield or operations such as AssociateDRTLogBucket, AssociateDRTRole, AssociateHealthCheck.
---

# AWS Shield

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Shield API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-shield-2016-06-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-shield-2016-06-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://shield.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 36 shown)

- `AssociateDRTLogBucket` — `POST /#X-Amz-Target=AWSShield_20160616.AssociateDRTLogBucket`: Authorizes the Shield Response Team (SRT) to access the specified Amazon S3 bucket containing log…
- `AssociateDRTRole` — `POST /#X-Amz-Target=AWSShield_20160616.AssociateDRTRole`: Authorizes the Shield Response Team (SRT) using the specified role, to access your Amazon Web…
- `AssociateHealthCheck` — `POST /#X-Amz-Target=AWSShield_20160616.AssociateHealthCheck`: Adds health-based detection to the Shield Advanced protection for a resource.
- `AssociateProactiveEngagementDetails` — `POST /#X-Amz-Target=AWSShield_20160616.AssociateProactiveEngagementDetails`: Initializes proactive engagement and sets the list of contacts for the Shield Response Team (SRT)…
- `CreateProtection` — `POST /#X-Amz-Target=AWSShield_20160616.CreateProtection`: Enables Shield Advanced for a specific Amazon Web Services resource.
- `CreateProtectionGroup` — `POST /#X-Amz-Target=AWSShield_20160616.CreateProtectionGroup`: Creates a grouping of protected resources so they can be handled as a collective.
- `CreateSubscription` — `POST /#X-Amz-Target=AWSShield_20160616.CreateSubscription`: Activates Shield Advanced for an account.
- `DeleteProtection` — `POST /#X-Amz-Target=AWSShield_20160616.DeleteProtection`: Deletes an Shield Advanced Protection .
- `DeleteProtectionGroup` — `POST /#X-Amz-Target=AWSShield_20160616.DeleteProtectionGroup`: Removes the specified protection group.
- `DeleteSubscription` — `POST /#X-Amz-Target=AWSShield_20160616.DeleteSubscription`: Removes Shield Advanced from an account.
- `DescribeAttack` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeAttack`: Describes the details of a DDoS attack.
- `DescribeAttackStatistics` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeAttackStatistics`: Provides information about the number and type of attacks Shield has detected in the last year for…
- `DescribeDRTAccess` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeDRTAccess`: Returns the current role and list of Amazon S3 log buckets used by the Shield Response Team (SRT)…
- `DescribeEmergencyContactSettings` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeEmergencyContactSettings`: A list of email addresses and phone numbers that the Shield Response Team (SRT) can use to contact…
- `DescribeProtection` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeProtection`: Lists the details of a Protection object.
- `DescribeProtectionGroup` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeProtectionGroup`: Returns the specification for the specified protection group.
- `DescribeSubscription` — `POST /#X-Amz-Target=AWSShield_20160616.DescribeSubscription`: Provides details about the Shield Advanced subscription for an account.
- `DisableApplicationLayerAutomaticResponse` — `POST /#X-Amz-Target=AWSShield_20160616.DisableApplicationLayerAutomaticResponse`: Disable the Shield Advanced automatic application layer DDoS mitigation feature for the protected…
- `DisableProactiveEngagement` — `POST /#X-Amz-Target=AWSShield_20160616.DisableProactiveEngagement`: Removes authorization from the Shield Response Team (SRT) to notify contacts about escalations to…
- `DisassociateDRTLogBucket` — `POST /#X-Amz-Target=AWSShield_20160616.DisassociateDRTLogBucket`: Removes the Shield Response Team's (SRT) access to the specified Amazon S3 bucket containing the…
- `DisassociateDRTRole` — `POST /#X-Amz-Target=AWSShield_20160616.DisassociateDRTRole`: Removes the Shield Response Team's (SRT) access to your Amazon Web Services account.
- `DisassociateHealthCheck` — `POST /#X-Amz-Target=AWSShield_20160616.DisassociateHealthCheck`: Removes health-based detection from the Shield Advanced protection for a resource.
- `EnableApplicationLayerAutomaticResponse` — `POST /#X-Amz-Target=AWSShield_20160616.EnableApplicationLayerAutomaticResponse`: Enable the Shield Advanced automatic application layer DDoS mitigation for the protected resource.
- `EnableProactiveEngagement` — `POST /#X-Amz-Target=AWSShield_20160616.EnableProactiveEngagement`: Authorizes the Shield Response Team (SRT) to use email and phone to notify contacts about…
- `GetSubscriptionState` — `POST /#X-Amz-Target=AWSShield_20160616.GetSubscriptionState`: Returns the SubscriptionState , either Active or Inactive .

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-shield-2016-06-02-openapi/`.
