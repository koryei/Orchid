---
name: apisguru-apis-amazonaws-com-config-2014-11-12-openapi
description: Call the AWS Config API (version 2014-11-12, 92 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-config-2014-11-12-openapi. Use when a task mentions AWS Config or operations such as BatchGetAggregateResourceConfig, BatchGetResourceConfig, DeleteAggregationAuthorization.
---

# AWS Config

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Config API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-config-2014-11-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-config-2014-11-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://config.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 92 shown)

- `BatchGetAggregateResourceConfig` — `POST /#X-Amz-Target=StarlingDoveService.BatchGetAggregateResourceConfig`: Returns the current configuration items for resources that are present in your Config aggregator.
- `BatchGetResourceConfig` — `POST /#X-Amz-Target=StarlingDoveService.BatchGetResourceConfig`: Returns the BaseConfigurationItem for one or more requested resources.
- `DeleteAggregationAuthorization` — `POST /#X-Amz-Target=StarlingDoveService.DeleteAggregationAuthorization`: Deletes the authorization granted to the specified configuration aggregator account in a specified…
- `DeleteConfigRule` — `POST /#X-Amz-Target=StarlingDoveService.DeleteConfigRule`: Deletes the specified Config rule and all of its evaluation results.
- `DeleteConfigurationAggregator` — `POST /#X-Amz-Target=StarlingDoveService.DeleteConfigurationAggregator`: Deletes the specified configuration aggregator and the aggregated data associated with the…
- `DeleteConfigurationRecorder` — `POST /#X-Amz-Target=StarlingDoveService.DeleteConfigurationRecorder`: Deletes the configuration recorder.
- `DeleteConformancePack` — `POST /#X-Amz-Target=StarlingDoveService.DeleteConformancePack`: Deletes the specified conformance pack and all the Config rules, remediation actions, and all…
- `DeleteDeliveryChannel` — `POST /#X-Amz-Target=StarlingDoveService.DeleteDeliveryChannel`: Deletes the delivery channel.
- `DeleteEvaluationResults` — `POST /#X-Amz-Target=StarlingDoveService.DeleteEvaluationResults`: Deletes the evaluation results for the specified Config rule.
- `DeleteOrganizationConfigRule` — `POST /#X-Amz-Target=StarlingDoveService.DeleteOrganizationConfigRule`: Deletes the specified organization Config rule and all of its evaluation results from all member…
- `DeleteOrganizationConformancePack` — `POST /#X-Amz-Target=StarlingDoveService.DeleteOrganizationConformancePack`: Deletes the specified organization conformance pack and all of the Config rules and remediation…
- `DeletePendingAggregationRequest` — `POST /#X-Amz-Target=StarlingDoveService.DeletePendingAggregationRequest`: Deletes pending authorization requests for a specified aggregator account in a specified region.
- `DeleteRemediationConfiguration` — `POST /#X-Amz-Target=StarlingDoveService.DeleteRemediationConfiguration`: Deletes the remediation configuration.
- `DeleteRemediationExceptions` — `POST /#X-Amz-Target=StarlingDoveService.DeleteRemediationExceptions`: Deletes one or more remediation exceptions mentioned in the resource keys.
- `DeleteResourceConfig` — `POST /#X-Amz-Target=StarlingDoveService.DeleteResourceConfig`: Records the configuration state for a custom resource that has been deleted.
- `DeleteRetentionConfiguration` — `POST /#X-Amz-Target=StarlingDoveService.DeleteRetentionConfiguration`: Deletes the retention configuration.
- `DeleteStoredQuery` — `POST /#X-Amz-Target=StarlingDoveService.DeleteStoredQuery`: Deletes the stored query for a single Amazon Web Services account and a single Amazon Web Services…
- `DeliverConfigSnapshot` — `POST /#X-Amz-Target=StarlingDoveService.DeliverConfigSnapshot`: Schedules delivery of a configuration snapshot to the Amazon S3 bucket in the specified delivery…
- `DescribeAggregateComplianceByConfigRules` — `POST /#X-Amz-Target=StarlingDoveService.DescribeAggregateComplianceByConfigRules`: Returns a list of compliant and noncompliant rules with the number of resources for compliant and…
- `DescribeAggregateComplianceByConformancePacks` — `POST /#X-Amz-Target=StarlingDoveService.DescribeAggregateComplianceByConformancePacks`: Returns a list of the conformance packs and their associated compliance status with the count of…
- `DescribeAggregationAuthorizations` — `POST /#X-Amz-Target=StarlingDoveService.DescribeAggregationAuthorizations`: Returns a list of authorizations granted to various aggregator accounts and regions.
- `DescribeComplianceByConfigRule` — `POST /#X-Amz-Target=StarlingDoveService.DescribeComplianceByConfigRule`: Indicates whether the specified Config rules are compliant.
- `DescribeComplianceByResource` — `POST /#X-Amz-Target=StarlingDoveService.DescribeComplianceByResource`: Indicates whether the specified Amazon Web Services resources are compliant.
- `DescribeConfigRuleEvaluationStatus` — `POST /#X-Amz-Target=StarlingDoveService.DescribeConfigRuleEvaluationStatus`: Returns status information for each of your Config managed rules.
- `DescribeConfigRules` — `POST /#X-Amz-Target=StarlingDoveService.DescribeConfigRules`: Returns details about your Config rules.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-config-2014-11-12-openapi/`.
