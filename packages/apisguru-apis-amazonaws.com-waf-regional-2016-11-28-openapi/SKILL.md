---
name: apisguru-apis-amazonaws-com-waf-regional-2016-11-28-openapi
description: Call the AWS WAF Regional API (version 2016-11-28, 81 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-waf-regional-2016-11-28-openapi. Use when a task mentions AWS WAF Regional or operations such as AssociateWebACL, CreateByteMatchSet, CreateGeoMatchSet.
---

# AWS WAF Regional

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS WAF Regional API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-waf-regional-2016-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-waf-regional-2016-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://waf-regional.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 81 shown)

- `AssociateWebACL` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.AssociateWebACL`: This is AWS WAF Classic Regional documentation.
- `CreateByteMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateByteMatchSet`: This is AWS WAF Classic documentation.
- `CreateGeoMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateGeoMatchSet`: This is AWS WAF Classic documentation.
- `CreateIPSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateIPSet`: This is AWS WAF Classic documentation.
- `CreateRateBasedRule` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateRateBasedRule`: This is AWS WAF Classic documentation.
- `CreateRegexMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateRegexMatchSet`: This is AWS WAF Classic documentation.
- `CreateRegexPatternSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateRegexPatternSet`: This is AWS WAF Classic documentation.
- `CreateRule` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateRule`: This is AWS WAF Classic documentation.
- `CreateRuleGroup` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateRuleGroup`: This is AWS WAF Classic documentation.
- `CreateSizeConstraintSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateSizeConstraintSet`: This is AWS WAF Classic documentation.
- `CreateSqlInjectionMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateSqlInjectionMatchSet`: This is AWS WAF Classic documentation.
- `CreateWebACL` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateWebACL`: This is AWS WAF Classic documentation.
- `CreateWebACLMigrationStack` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateWebACLMigrationStack`: Creates an AWS CloudFormation WAFV2 template for the specified web ACL in the specified Amazon S3…
- `CreateXssMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.CreateXssMatchSet`: This is AWS WAF Classic documentation.
- `DeleteByteMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteByteMatchSet`: This is AWS WAF Classic documentation.
- `DeleteGeoMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteGeoMatchSet`: This is AWS WAF Classic documentation.
- `DeleteIPSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteIPSet`: This is AWS WAF Classic documentation.
- `DeleteLoggingConfiguration` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteLoggingConfiguration`: This is AWS WAF Classic documentation.
- `DeletePermissionPolicy` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeletePermissionPolicy`: This is AWS WAF Classic documentation.
- `DeleteRateBasedRule` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRateBasedRule`: This is AWS WAF Classic documentation.
- `DeleteRegexMatchSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRegexMatchSet`: This is AWS WAF Classic documentation.
- `DeleteRegexPatternSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRegexPatternSet`: This is AWS WAF Classic documentation.
- `DeleteRule` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRule`: This is AWS WAF Classic documentation.
- `DeleteRuleGroup` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteRuleGroup`: This is AWS WAF Classic documentation.
- `DeleteSizeConstraintSet` — `POST /#X-Amz-Target=AWSWAF_Regional_20161128.DeleteSizeConstraintSet`: This is AWS WAF Classic documentation.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-waf-regional-2016-11-28-openapi/`.
