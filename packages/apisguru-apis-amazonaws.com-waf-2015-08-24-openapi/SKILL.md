---
name: apisguru-apis-amazonaws-com-waf-2015-08-24-openapi
description: Call the AWS WAF API (version 2015-08-24, 77 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-waf-2015-08-24-openapi. Use when a task mentions AWS WAF or operations such as CreateByteMatchSet, CreateGeoMatchSet, CreateIPSet.
---

# AWS WAF

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS WAF API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-waf-2015-08-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-waf-2015-08-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://waf.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 77 shown)

- `CreateByteMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateByteMatchSet`: This is AWS WAF Classic documentation.
- `CreateGeoMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateGeoMatchSet`: This is AWS WAF Classic documentation.
- `CreateIPSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateIPSet`: This is AWS WAF Classic documentation.
- `CreateRateBasedRule` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateRateBasedRule`: This is AWS WAF Classic documentation.
- `CreateRegexMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateRegexMatchSet`: This is AWS WAF Classic documentation.
- `CreateRegexPatternSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateRegexPatternSet`: This is AWS WAF Classic documentation.
- `CreateRule` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateRule`: This is AWS WAF Classic documentation.
- `CreateRuleGroup` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateRuleGroup`: This is AWS WAF Classic documentation.
- `CreateSizeConstraintSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateSizeConstraintSet`: This is AWS WAF Classic documentation.
- `CreateSqlInjectionMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateSqlInjectionMatchSet`: This is AWS WAF Classic documentation.
- `CreateWebACL` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateWebACL`: This is AWS WAF Classic documentation.
- `CreateWebACLMigrationStack` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateWebACLMigrationStack`: Creates an AWS CloudFormation WAFV2 template for the specified web ACL in the specified Amazon S3…
- `CreateXssMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.CreateXssMatchSet`: This is AWS WAF Classic documentation.
- `DeleteByteMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteByteMatchSet`: This is AWS WAF Classic documentation.
- `DeleteGeoMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteGeoMatchSet`: This is AWS WAF Classic documentation.
- `DeleteIPSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteIPSet`: This is AWS WAF Classic documentation.
- `DeleteLoggingConfiguration` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteLoggingConfiguration`: This is AWS WAF Classic documentation.
- `DeletePermissionPolicy` — `POST /#X-Amz-Target=AWSWAF_20150824.DeletePermissionPolicy`: This is AWS WAF Classic documentation.
- `DeleteRateBasedRule` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteRateBasedRule`: This is AWS WAF Classic documentation.
- `DeleteRegexMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteRegexMatchSet`: This is AWS WAF Classic documentation.
- `DeleteRegexPatternSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteRegexPatternSet`: This is AWS WAF Classic documentation.
- `DeleteRule` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteRule`: This is AWS WAF Classic documentation.
- `DeleteRuleGroup` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteRuleGroup`: This is AWS WAF Classic documentation.
- `DeleteSizeConstraintSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteSizeConstraintSet`: This is AWS WAF Classic documentation.
- `DeleteSqlInjectionMatchSet` — `POST /#X-Amz-Target=AWSWAF_20150824.DeleteSqlInjectionMatchSet`: This is AWS WAF Classic documentation.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-waf-2015-08-24-openapi/`.
