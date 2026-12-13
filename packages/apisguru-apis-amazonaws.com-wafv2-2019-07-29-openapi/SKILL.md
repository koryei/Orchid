---
name: apisguru-apis-amazonaws-com-wafv2-2019-07-29-openapi
description: Call the AWS WAFV2 API (version 2019-07-29, 53 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi. Use when a task mentions AWS WAFV2 or operations such as AssociateWebACL, CheckCapacity, CreateAPIKey.
---

# AWS WAFV2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS WAFV2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://wafv2.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 53 shown)

- `AssociateWebACL` — `POST /#X-Amz-Target=AWSWAF_20190729.AssociateWebACL`: Associates a web ACL with a regional application resource, to protect the resource.
- `CheckCapacity` — `POST /#X-Amz-Target=AWSWAF_20190729.CheckCapacity`: Returns the web ACL capacity unit (WCU) requirements for a specified scope and set of rules.
- `CreateAPIKey` — `POST /#X-Amz-Target=AWSWAF_20190729.CreateAPIKey`: Creates an API key that contains a set of token domains.
- `CreateIPSet` — `POST /#X-Amz-Target=AWSWAF_20190729.CreateIPSet`: Creates an IPSet , which you use to identify web requests that originate from specific IP…
- `CreateRegexPatternSet` — `POST /#X-Amz-Target=AWSWAF_20190729.CreateRegexPatternSet`: Creates a RegexPatternSet , which you reference in a RegexPatternSetReferenceStatement , to have…
- `CreateRuleGroup` — `POST /#X-Amz-Target=AWSWAF_20190729.CreateRuleGroup`: Creates a RuleGroup per the specifications provided.
- `CreateWebACL` — `POST /#X-Amz-Target=AWSWAF_20190729.CreateWebACL`: Creates a WebACL per the specifications provided.
- `DeleteFirewallManagerRuleGroups` — `POST /#X-Amz-Target=AWSWAF_20190729.DeleteFirewallManagerRuleGroups`: Deletes all rule groups that are managed by Firewall Manager for the specified web ACL.
- `DeleteIPSet` — `POST /#X-Amz-Target=AWSWAF_20190729.DeleteIPSet`: Deletes the specified IPSet .
- `DeleteLoggingConfiguration` — `POST /#X-Amz-Target=AWSWAF_20190729.DeleteLoggingConfiguration`: Deletes the LoggingConfiguration from the specified web ACL.
- `DeletePermissionPolicy` — `POST /#X-Amz-Target=AWSWAF_20190729.DeletePermissionPolicy`: Permanently deletes an IAM policy from the specified rule group.
- `DeleteRegexPatternSet` — `POST /#X-Amz-Target=AWSWAF_20190729.DeleteRegexPatternSet`: Deletes the specified RegexPatternSet .
- `DeleteRuleGroup` — `POST /#X-Amz-Target=AWSWAF_20190729.DeleteRuleGroup`: Deletes the specified RuleGroup .
- `DeleteWebACL` — `POST /#X-Amz-Target=AWSWAF_20190729.DeleteWebACL`: Deletes the specified WebACL .
- `DescribeAllManagedProducts` — `POST /#X-Amz-Target=AWSWAF_20190729.DescribeAllManagedProducts`: Provides high-level information for the Amazon Web Services Managed Rules rule groups and Amazon…
- `DescribeManagedProductsByVendor` — `POST /#X-Amz-Target=AWSWAF_20190729.DescribeManagedProductsByVendor`: Provides high-level information for the managed rule groups owned by a specific vendor.
- `DescribeManagedRuleGroup` — `POST /#X-Amz-Target=AWSWAF_20190729.DescribeManagedRuleGroup`: Provides high-level information for a managed rule group, including descriptions of the rules.
- `DisassociateWebACL` — `POST /#X-Amz-Target=AWSWAF_20190729.DisassociateWebACL`: Disassociates the specified regional application resource from any existing web ACL association.
- `GenerateMobileSdkReleaseUrl` — `POST /#X-Amz-Target=AWSWAF_20190729.GenerateMobileSdkReleaseUrl`: Generates a presigned download URL for the specified release of the mobile SDK.
- `GetDecryptedAPIKey` — `POST /#X-Amz-Target=AWSWAF_20190729.GetDecryptedAPIKey`: Returns your API key in decrypted form.
- `GetIPSet` — `POST /#X-Amz-Target=AWSWAF_20190729.GetIPSet`: Retrieves the specified IPSet .
- `GetLoggingConfiguration` — `POST /#X-Amz-Target=AWSWAF_20190729.GetLoggingConfiguration`: Returns the LoggingConfiguration for the specified web ACL.
- `GetManagedRuleSet` — `POST /#X-Amz-Target=AWSWAF_20190729.GetManagedRuleSet`: Retrieves the specified managed rule set.
- `GetMobileSdkRelease` — `POST /#X-Amz-Target=AWSWAF_20190729.GetMobileSdkRelease`: Retrieves information for the specified mobile SDK release, including release notes and tags.
- `GetPermissionPolicy` — `POST /#X-Amz-Target=AWSWAF_20190729.GetPermissionPolicy`: Returns the IAM policy that is attached to the specified rule group.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi/`.
