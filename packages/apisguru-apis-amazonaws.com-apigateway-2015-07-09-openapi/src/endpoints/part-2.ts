/**
 * Endpoint rows 61-119 of the Amazon API Gateway (2015-07-09) OpenAPI document.
 *
 * Each row is `"METHOD /path OperationId"`; rows are separated by `;`.
 */
export const ENDPOINT_ROWS_PART_2 =
  "DELETE /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration DeleteIntegration;" +
  "GET /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration GetIntegration;" +
  "PUT /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration PutIntegration;" +
  "PATCH /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration UpdateIntegration;" +
  "DELETE /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration/responses/{status_code} DeleteIntegrationResponse;" +
  "GET /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration/responses/{status_code} GetIntegrationResponse;" +
  "PUT /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration/responses/{status_code} PutIntegrationResponse;" +
  "PATCH /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/integration/responses/{status_code} UpdateIntegrationResponse;" +
  "DELETE /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method} DeleteMethod;" +
  "GET /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method} GetMethod;" +
  "PUT /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method} PutMethod;" +
  "POST /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method} TestInvokeMethod;" +
  "PATCH /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method} UpdateMethod;" +
  "DELETE /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/responses/{status_code} DeleteMethodResponse;" +
  "GET /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/responses/{status_code} GetMethodResponse;" +
  "PUT /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/responses/{status_code} PutMethodResponse;" +
  "PATCH /restapis/{restapi_id}/resources/{resource_id}/methods/{http_method}/responses/{status_code} UpdateMethodResponse;" +
  "DELETE /restapis/{restapi_id}/models/{model_name} DeleteModel;" +
  "GET /restapis/{restapi_id}/models/{model_name} GetModel;" +
  "PATCH /restapis/{restapi_id}/models/{model_name} UpdateModel;" +
  "DELETE /restapis/{restapi_id}/requestvalidators/{requestvalidator_id} DeleteRequestValidator;" +
  "GET /restapis/{restapi_id}/requestvalidators/{requestvalidator_id} GetRequestValidator;" +
  "PATCH /restapis/{restapi_id}/requestvalidators/{requestvalidator_id} UpdateRequestValidator;" +
  "DELETE /restapis/{restapi_id}/resources/{resource_id} DeleteResource;" +
  "GET /restapis/{restapi_id}/resources/{resource_id} GetResource;" +
  "PATCH /restapis/{restapi_id}/resources/{resource_id} UpdateResource;" +
  "DELETE /restapis/{restapi_id} DeleteRestApi;" +
  "GET /restapis/{restapi_id} GetRestApi;" +
  "PUT /restapis/{restapi_id} PutRestApi;" +
  "PATCH /restapis/{restapi_id} UpdateRestApi;" +
  "DELETE /restapis/{restapi_id}/stages/{stage_name} DeleteStage;" +
  "GET /restapis/{restapi_id}/stages/{stage_name} GetStage;" +
  "PATCH /restapis/{restapi_id}/stages/{stage_name} UpdateStage;" +
  "DELETE /usageplans/{usageplanId} DeleteUsagePlan;" +
  "GET /usageplans/{usageplanId} GetUsagePlan;" +
  "PATCH /usageplans/{usageplanId} UpdateUsagePlan;" +
  "DELETE /usageplans/{usageplanId}/keys/{keyId} DeleteUsagePlanKey;" +
  "GET /usageplans/{usageplanId}/keys/{keyId} GetUsagePlanKey;" +
  "DELETE /vpclinks/{vpclink_id} DeleteVpcLink;" +
  "GET /vpclinks/{vpclink_id} GetVpcLink;" +
  "PATCH /vpclinks/{vpclink_id} UpdateVpcLink;" +
  "DELETE /restapis/{restapi_id}/stages/{stage_name}/cache/authorizers FlushStageAuthorizersCache;" +
  "DELETE /restapis/{restapi_id}/stages/{stage_name}/cache/data FlushStageCache;" +
  "POST /clientcertificates GenerateClientCertificate;" +
  "GET /clientcertificates GetClientCertificates;" +
  "GET /account GetAccount;" +
  "PATCH /account UpdateAccount;" +
  "GET /restapis/{restapi_id}/stages/{stage_name}/exports/{export_type} GetExport;" +
  "GET /restapis/{restapi_id}/gatewayresponses GetGatewayResponses;" +
  "GET /restapis/{restapi_id}/models/{model_name}/default_template GetModelTemplate;" +
  "GET /restapis/{restapi_id}/resources GetResources;" +
  "GET /restapis/{restapi_id}/stages/{stage_name}/sdks/{sdk_type} GetSdk;" +
  "GET /sdktypes/{sdktype_id} GetSdkType;" +
  "GET /sdktypes GetSdkTypes;" +
  "GET /tags/{resource_arn} GetTags;" +
  "PUT /tags/{resource_arn} TagResource;" +
  "GET /usageplans/{usageplanId}/usage#startDate&endDate GetUsage;" +
  "POST /apikeys#mode=import&format ImportApiKeys;" +
  "POST /restapis#mode=import ImportRestApi;" +
  "DELETE /tags/{resource_arn}#tagKeys UntagResource;" +
  "PATCH /usageplans/{usageplanId}/keys/{keyId}/usage UpdateUsage";
