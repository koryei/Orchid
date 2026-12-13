---
name: apisguru-apis-amazonaws-com-service-quotas-2019-06-24-openapi
description: Call the Service Quotas API (version 2019-06-24, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-service-quotas-2019-06-24-openapi. Use when a task mentions Service Quotas or operations such as AssociateServiceQuotaTemplate, DeleteServiceQuotaIncreaseRequestFromTemplate, DisassociateServiceQuotaTemplate.
---

# Service Quotas

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Service Quotas API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-service-quotas-2019-06-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-service-quotas-2019-06-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://servicequotas.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `AssociateServiceQuotaTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.AssociateServiceQuotaTemplate`: Associates your quota request template with your organization.
- `DeleteServiceQuotaIncreaseRequestFromTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.DeleteServiceQuotaIncreaseRequestFromTemplate`: Deletes the quota increase request for the specified quota from your quota request template.
- `DisassociateServiceQuotaTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.DisassociateServiceQuotaTemplate`: Disables your quota request template.
- `GetAWSDefaultServiceQuota` — `POST /#X-Amz-Target=ServiceQuotasV20190624.GetAWSDefaultServiceQuota`: Retrieves the default value for the specified quota.
- `GetAssociationForServiceQuotaTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.GetAssociationForServiceQuotaTemplate`: Retrieves the status of the association for the quota request template.
- `GetRequestedServiceQuotaChange` — `POST /#X-Amz-Target=ServiceQuotasV20190624.GetRequestedServiceQuotaChange`: Retrieves information about the specified quota increase request.
- `GetServiceQuota` — `POST /#X-Amz-Target=ServiceQuotasV20190624.GetServiceQuota`: Retrieves the applied quota value for the specified quota.
- `GetServiceQuotaIncreaseRequestFromTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.GetServiceQuotaIncreaseRequestFromTemplate`: Retrieves information about the specified quota increase request in your quota request template.
- `ListAWSDefaultServiceQuotas` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListAWSDefaultServiceQuotas`: Lists the default values for the quotas for the specified AWS service.
- `ListRequestedServiceQuotaChangeHistory` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListRequestedServiceQuotaChangeHistory`: Retrieves the quota increase requests for the specified service.
- `ListRequestedServiceQuotaChangeHistoryByQuota` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListRequestedServiceQuotaChangeHistoryByQuota`: Retrieves the quota increase requests for the specified quota.
- `ListServiceQuotaIncreaseRequestsInTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListServiceQuotaIncreaseRequestsInTemplate`: Lists the quota increase requests in the specified quota request template.
- `ListServiceQuotas` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListServiceQuotas`: Lists the applied quota values for the specified AWS service.
- `ListServices` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListServices`: Lists the names and codes for the services integrated with Service Quotas.
- `ListTagsForResource` — `POST /#X-Amz-Target=ServiceQuotasV20190624.ListTagsForResource`: Returns a list of the tags assigned to the specified applied quota.
- `PutServiceQuotaIncreaseRequestIntoTemplate` — `POST /#X-Amz-Target=ServiceQuotasV20190624.PutServiceQuotaIncreaseRequestIntoTemplate`: Adds a quota increase request to your quota request template.
- `RequestServiceQuotaIncrease` — `POST /#X-Amz-Target=ServiceQuotasV20190624.RequestServiceQuotaIncrease`: Submits a quota increase request for the specified quota.
- `TagResource` — `POST /#X-Amz-Target=ServiceQuotasV20190624.TagResource`: Adds tags to the specified applied quota.
- `UntagResource` — `POST /#X-Amz-Target=ServiceQuotasV20190624.UntagResource`: Removes tags from the specified applied quota.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-service-quotas-2019-06-24-openapi/`.
