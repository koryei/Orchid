/**
 * Method surface of the Route 53 SDK client.
 *
 * One signature per OpenAPI operation, in the order of the route table, so
 * the client implementation can stay a single generic dispatcher.
 */
import type { JsonObject } from "./types";
import type {
  ChangeCidrCollectionResponse,
  ChangeResponse,
  CreateCidrCollectionResponse,
  CreateHealthCheckResponse,
  CreateHostedZoneResponse,
  CreateKeySigningKeyResponse,
  CreateQueryLoggingConfigResponse,
  CreateReusableDelegationSetResponse,
  CreateTrafficPolicyInstanceResponse,
  CreateTrafficPolicyResponse,
  CreateVPCAssociationAuthorizationResponse,
  GetAccountLimitResponse,
  GetChangeResponse,
  GetCheckerIpRangesResponse,
  GetDNSSECResponse,
  GetGeoLocationResponse,
  GetHealthCheckCountResponse,
  GetHealthCheckLastFailureReasonResponse,
  GetHealthCheckResponse,
  GetHealthCheckStatusResponse,
  GetHostedZoneCountResponse,
  GetHostedZoneLimitResponse,
  GetHostedZoneResponse,
  GetQueryLoggingConfigResponse,
  GetReusableDelegationSetLimitResponse,
  GetReusableDelegationSetResponse,
  GetTrafficPolicyInstanceCountResponse,
  GetTrafficPolicyInstanceResponse,
  GetTrafficPolicyResponse,
  ListCidrBlocksResponse,
  ListCidrCollectionsResponse,
  ListCidrLocationsResponse,
  ListGeoLocationsResponse,
  ListHealthChecksResponse,
  ListHostedZonesByNameResponse,
  ListHostedZonesByVPCResponse,
  ListHostedZonesResponse,
  ListQueryLoggingConfigsResponse,
  ListResourceRecordSetsResponse,
  ListReusableDelegationSetsResponse,
  ListTagsForResourceResponse,
  ListTagsForResourcesResponse,
  ListTrafficPoliciesResponse,
  ListTrafficPolicyInstancesResponse,
  ListTrafficPolicyVersionsResponse,
  ListVPCAssociationAuthorizationsResponse,
  TestDNSAnswerResponse,
} from "./types";

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every operation of the Amazon Route 53 API as a typed client method. */
export interface Route53Methods {
  activateKeySigningKey(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  associateVpcWithHostedZone(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  changeCidrCollection(input: JsonObject, options?: RequestOptions): Promise<ChangeCidrCollectionResponse>;
  deleteCidrCollection(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listCidrLocations(input: JsonObject, options?: RequestOptions): Promise<ListCidrLocationsResponse>;
  changeResourceRecordSets(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  changeTagsForResource(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  listTagsForResource(input: JsonObject, options?: RequestOptions): Promise<ListTagsForResourceResponse>;
  createCidrCollection(input: JsonObject, options?: RequestOptions): Promise<CreateCidrCollectionResponse>;
  listCidrCollections(input?: JsonObject, options?: RequestOptions): Promise<ListCidrCollectionsResponse>;
  createHealthCheck(input: JsonObject, options?: RequestOptions): Promise<CreateHealthCheckResponse>;
  listHealthChecks(input?: JsonObject, options?: RequestOptions): Promise<ListHealthChecksResponse>;
  createHostedZone(input: JsonObject, options?: RequestOptions): Promise<CreateHostedZoneResponse>;
  listHostedZones(input?: JsonObject, options?: RequestOptions): Promise<ListHostedZonesResponse>;
  createKeySigningKey(input: JsonObject, options?: RequestOptions): Promise<CreateKeySigningKeyResponse>;
  createQueryLoggingConfig(input: JsonObject, options?: RequestOptions): Promise<CreateQueryLoggingConfigResponse>;
  listQueryLoggingConfigs(input?: JsonObject, options?: RequestOptions): Promise<ListQueryLoggingConfigsResponse>;
  createReusableDelegationSet(input: JsonObject, options?: RequestOptions): Promise<CreateReusableDelegationSetResponse>;
  listReusableDelegationSets(input?: JsonObject, options?: RequestOptions): Promise<ListReusableDelegationSetsResponse>;
  createTrafficPolicy(input: JsonObject, options?: RequestOptions): Promise<CreateTrafficPolicyResponse>;
  createTrafficPolicyInstance(input: JsonObject, options?: RequestOptions): Promise<CreateTrafficPolicyInstanceResponse>;
  createTrafficPolicyVersion(input: JsonObject, options?: RequestOptions): Promise<CreateTrafficPolicyResponse>;
  createVpcAssociationAuthorization(input: JsonObject, options?: RequestOptions): Promise<CreateVPCAssociationAuthorizationResponse>;
  listVpcAssociationAuthorizations(input: JsonObject, options?: RequestOptions): Promise<ListVPCAssociationAuthorizationsResponse>;
  deactivateKeySigningKey(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  deleteHealthCheck(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getHealthCheck(input: JsonObject, options?: RequestOptions): Promise<GetHealthCheckResponse>;
  updateHealthCheck(input: JsonObject, options?: RequestOptions): Promise<GetHealthCheckResponse>;
  deleteHostedZone(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  getHostedZone(input: JsonObject, options?: RequestOptions): Promise<GetHostedZoneResponse>;
  updateHostedZoneComment(input: JsonObject, options?: RequestOptions): Promise<GetHostedZoneResponse>;
  deleteKeySigningKey(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  deleteQueryLoggingConfig(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getQueryLoggingConfig(input: JsonObject, options?: RequestOptions): Promise<GetQueryLoggingConfigResponse>;
  deleteReusableDelegationSet(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getReusableDelegationSet(input: JsonObject, options?: RequestOptions): Promise<GetReusableDelegationSetResponse>;
  deleteTrafficPolicy(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getTrafficPolicy(input: JsonObject, options?: RequestOptions): Promise<GetTrafficPolicyResponse>;
  updateTrafficPolicyComment(input: JsonObject, options?: RequestOptions): Promise<GetTrafficPolicyResponse>;
  deleteTrafficPolicyInstance(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  getTrafficPolicyInstance(input: JsonObject, options?: RequestOptions): Promise<GetTrafficPolicyInstanceResponse>;
  updateTrafficPolicyInstance(input: JsonObject, options?: RequestOptions): Promise<GetTrafficPolicyInstanceResponse>;
  deleteVpcAssociationAuthorization(input: JsonObject, options?: RequestOptions): Promise<JsonObject>;
  disableHostedZoneDnssec(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  disassociateVpcFromHostedZone(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  enableHostedZoneDnssec(input: JsonObject, options?: RequestOptions): Promise<ChangeResponse>;
  getAccountLimit(input: JsonObject, options?: RequestOptions): Promise<GetAccountLimitResponse>;
  getChange(input: JsonObject, options?: RequestOptions): Promise<GetChangeResponse>;
  getCheckerIpRanges(options?: RequestOptions): Promise<GetCheckerIpRangesResponse>;
  getDnssec(input: JsonObject, options?: RequestOptions): Promise<GetDNSSECResponse>;
  getGeoLocation(input?: JsonObject, options?: RequestOptions): Promise<GetGeoLocationResponse>;
  getHealthCheckCount(options?: RequestOptions): Promise<GetHealthCheckCountResponse>;
  getHealthCheckLastFailureReason(input: JsonObject, options?: RequestOptions): Promise<GetHealthCheckLastFailureReasonResponse>;
  getHealthCheckStatus(input: JsonObject, options?: RequestOptions): Promise<GetHealthCheckStatusResponse>;
  getHostedZoneCount(options?: RequestOptions): Promise<GetHostedZoneCountResponse>;
  getHostedZoneLimit(input: JsonObject, options?: RequestOptions): Promise<GetHostedZoneLimitResponse>;
  getReusableDelegationSetLimit(input: JsonObject, options?: RequestOptions): Promise<GetReusableDelegationSetLimitResponse>;
  getTrafficPolicyInstanceCount(options?: RequestOptions): Promise<GetTrafficPolicyInstanceCountResponse>;
  listCidrBlocks(input: JsonObject, options?: RequestOptions): Promise<ListCidrBlocksResponse>;
  listGeoLocations(input?: JsonObject, options?: RequestOptions): Promise<ListGeoLocationsResponse>;
  listHostedZonesByName(input?: JsonObject, options?: RequestOptions): Promise<ListHostedZonesByNameResponse>;
  listHostedZonesByVpc(input: JsonObject, options?: RequestOptions): Promise<ListHostedZonesByVPCResponse>;
  listResourceRecordSets(input: JsonObject, options?: RequestOptions): Promise<ListResourceRecordSetsResponse>;
  listTagsForResources(input: JsonObject, options?: RequestOptions): Promise<ListTagsForResourcesResponse>;
  listTrafficPolicies(input?: JsonObject, options?: RequestOptions): Promise<ListTrafficPoliciesResponse>;
  listTrafficPolicyInstances(input?: JsonObject, options?: RequestOptions): Promise<ListTrafficPolicyInstancesResponse>;
  listTrafficPolicyInstancesByHostedZone(input: JsonObject, options?: RequestOptions): Promise<ListTrafficPolicyInstancesResponse>;
  listTrafficPolicyInstancesByPolicy(input: JsonObject, options?: RequestOptions): Promise<ListTrafficPolicyInstancesResponse>;
  listTrafficPolicyVersions(input: JsonObject, options?: RequestOptions): Promise<ListTrafficPolicyVersionsResponse>;
  testDnsAnswer(input: JsonObject, options?: RequestOptions): Promise<TestDNSAnswerResponse>;
}
