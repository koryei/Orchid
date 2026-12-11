/**
 * Endpoint rows 1-60 of the Amazon API Gateway (2015-07-09) OpenAPI document.
 *
 * Each row is `"METHOD /path OperationId"`; rows are separated by `;` so the
 * whole table stays one short string in the bundle.
 */
export const ENDPOINT_ROWS_PART_1 =
  "POST /apikeys CreateApiKey;" +
  "GET /apikeys GetApiKeys;" +
  "POST /restapis/{restapi_id}/authorizers CreateAuthorizer;" +
  "GET /restapis/{restapi_id}/authorizers GetAuthorizers;" +
  "POST /domainnames/{domain_name}/basepathmappings CreateBasePathMapping;" +
  "GET /domainnames/{domain_name}/basepathmappings GetBasePathMappings;" +
  "POST /restapis/{restapi_id}/deployments CreateDeployment;" +
  "GET /restapis/{restapi_id}/deployments GetDeployments;" +
  "POST /restapis/{restapi_id}/documentation/parts CreateDocumentationPart;" +
  "GET /restapis/{restapi_id}/documentation/parts GetDocumentationParts;" +
  "PUT /restapis/{restapi_id}/documentation/parts ImportDocumentationParts;" +
  "POST /restapis/{restapi_id}/documentation/versions CreateDocumentationVersion;" +
  "GET /restapis/{restapi_id}/documentation/versions GetDocumentationVersions;" +
  "POST /domainnames CreateDomainName;" +
  "GET /domainnames GetDomainNames;" +
  "POST /restapis/{restapi_id}/models CreateModel;" +
  "GET /restapis/{restapi_id}/models GetModels;" +
  "POST /restapis/{restapi_id}/requestvalidators CreateRequestValidator;" +
  "GET /restapis/{restapi_id}/requestvalidators GetRequestValidators;" +
  "POST /restapis/{restapi_id}/resources/{parent_id} CreateResource;" +
  "POST /restapis CreateRestApi;" +
  "GET /restapis GetRestApis;" +
  "POST /restapis/{restapi_id}/stages CreateStage;" +
  "GET /restapis/{restapi_id}/stages GetStages;" +
  "POST /usageplans CreateUsagePlan;" +
  "GET /usageplans GetUsagePlans;" +
  "POST /usageplans/{usageplanId}/keys CreateUsagePlanKey;" +
  "GET /usageplans/{usageplanId}/keys GetUsagePlanKeys;" +
  "POST /vpclinks CreateVpcLink;" +
  "GET /vpclinks GetVpcLinks;" +
  "DELETE /apikeys/{api_Key} DeleteApiKey;" +
  "GET /apikeys/{api_Key} GetApiKey;" +
  "PATCH /apikeys/{api_Key} UpdateApiKey;" +
  "DELETE /restapis/{restapi_id}/authorizers/{authorizer_id} DeleteAuthorizer;" +
  "GET /restapis/{restapi_id}/authorizers/{authorizer_id} GetAuthorizer;" +
  "POST /restapis/{restapi_id}/authorizers/{authorizer_id} TestInvokeAuthorizer;" +
  "PATCH /restapis/{restapi_id}/authorizers/{authorizer_id} UpdateAuthorizer;" +
  "DELETE /domainnames/{domain_name}/basepathmappings/{base_path} DeleteBasePathMapping;" +
  "GET /domainnames/{domain_name}/basepathmappings/{base_path} GetBasePathMapping;" +
  "PATCH /domainnames/{domain_name}/basepathmappings/{base_path} UpdateBasePathMapping;" +
  "DELETE /clientcertificates/{clientcertificate_id} DeleteClientCertificate;" +
  "GET /clientcertificates/{clientcertificate_id} GetClientCertificate;" +
  "PATCH /clientcertificates/{clientcertificate_id} UpdateClientCertificate;" +
  "DELETE /restapis/{restapi_id}/deployments/{deployment_id} DeleteDeployment;" +
  "GET /restapis/{restapi_id}/deployments/{deployment_id} GetDeployment;" +
  "PATCH /restapis/{restapi_id}/deployments/{deployment_id} UpdateDeployment;" +
  "DELETE /restapis/{restapi_id}/documentation/parts/{part_id} DeleteDocumentationPart;" +
  "GET /restapis/{restapi_id}/documentation/parts/{part_id} GetDocumentationPart;" +
  "PATCH /restapis/{restapi_id}/documentation/parts/{part_id} UpdateDocumentationPart;" +
  "DELETE /restapis/{restapi_id}/documentation/versions/{doc_version} DeleteDocumentationVersion;" +
  "GET /restapis/{restapi_id}/documentation/versions/{doc_version} GetDocumentationVersion;" +
  "PATCH /restapis/{restapi_id}/documentation/versions/{doc_version} UpdateDocumentationVersion;" +
  "DELETE /domainnames/{domain_name} DeleteDomainName;" +
  "GET /domainnames/{domain_name} GetDomainName;" +
  "PATCH /domainnames/{domain_name} UpdateDomainName;" +
  "DELETE /restapis/{restapi_id}/gatewayresponses/{response_type} DeleteGatewayResponse;" +
  "GET /restapis/{restapi_id}/gatewayresponses/{response_type} GetGatewayResponse;" +
  "PUT /restapis/{restapi_id}/gatewayresponses/{response_type} PutGatewayResponse;" +
  "PATCH /restapis/{restapi_id}/gatewayresponses/{response_type} UpdateGatewayResponse";
