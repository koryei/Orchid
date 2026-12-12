/**
 * Typed client for the Network Security API, covering 100% of the operations
 * declared in the OpenAPI document.
 */

import { RequestEngine } from "./engine";
import type { QueryBag } from "./models";
import type {
  AddAddressGroupItemsRequest,
  AddressGroup,
  AuthorizationPolicy,
  CancelOperationRequest,
  ClientOptions,
  ClientTlsPolicy,
  CloneAddressGroupItemsRequest,
  Empty,
  FirewallEndpoint,
  FirewallEndpointAssociation,
  GatewaySecurityPolicy,
  GatewaySecurityPolicyRule,
  IamPolicy,
  ListAddressGroupReferencesResponse,
  ListAddressGroupsResponse,
  ListAuthorizationPoliciesResponse,
  ListClientTlsPoliciesResponse,
  ListFirewallEndpointAssociationsResponse,
  ListFirewallEndpointsResponse,
  ListGatewaySecurityPoliciesResponse,
  ListGatewaySecurityPolicyRulesResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListParams,
  ListSecurityProfileGroupsResponse,
  ListSecurityProfilesResponse,
  ListServerTlsPoliciesResponse,
  ListTlsInspectionPoliciesResponse,
  ListUrlListsResponse,
  Operation,
  PageParams,
  RemoveAddressGroupItemsRequest,
  RequestOptions,
  SecurityProfile,
  SecurityProfileGroup,
  ServerTlsPolicy,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
  TlsInspectionPolicy,
  UrlList,
} from "./models";

/**
 * Typed client for the Network Security API.
 *
 * @example
 * const client = new NetworkSecurityClient({ auth: { getToken: async () => token } });
 * const groups = await client.listAddressGroups("projects/p/locations/global");
 */
export class NetworkSecurityClient extends RequestEngine {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  /** Dispatch one operation with its path parameters, query bag and body. */
  private op<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    query: QueryBag,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    return this.call<T>(method, template, params, query, options, body);
  }

  /** Adds items to an address group. */
  addAddressGroupItems(addressGroup: string, body: AddAddressGroupItemsRequest, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{addressGroup}:addItems", { addressGroup }, {}, options, body);
  }

  /** Clones items from one address group to another. */
  cloneAddressGroupItems(addressGroup: string, body: CloneAddressGroupItemsRequest, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{addressGroup}:cloneItems", { addressGroup }, {}, options, body);
  }

  /** Lists references of an address group. */
  listAddressGroupReferences(addressGroup: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListAddressGroupReferencesResponse> {
    return this.op("GET", "/v1beta1/{addressGroup}:listReferences", { addressGroup }, params, options);
  }

  /** Removes items from an address group. */
  removeAddressGroupItems(addressGroup: string, body: RemoveAddressGroupItemsRequest, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{addressGroup}:removeItems", { addressGroup }, {}, options, body);
  }

  /** Deletes a single URL list. */
  deleteUrlList(name: string, params: { force?: boolean } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("DELETE", "/v1beta1/{name}", { name }, params, options);
  }

  /** Gets details of a single URL list. */
  getUrlList(name: string, options: RequestOptions = {}): Promise<UrlList> {
    return this.op("GET", "/v1beta1/{name}", { name }, {}, options);
  }

  /** Updates the parameters of a single URL list. */
  patchUrlList(name: string, body: UrlList, params: { updateMask?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("PATCH", "/v1beta1/{name}", { name }, params, options, body);
  }

  /** Lists information about the supported locations for this service. */
  listLocations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListLocationsResponse> {
    return this.op("GET", "/v1beta1/{name}/locations", { name }, params, options);
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(name: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.op("GET", "/v1beta1/{name}/operations", { name }, params, options);
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.op("POST", "/v1beta1/{name}:cancel", { name }, {}, options, body);
  }

  /** Lists address groups in a given project and location. */
  listAddressGroups(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListAddressGroupsResponse> {
    return this.op("GET", "/v1beta1/{parent}/addressGroups", { parent }, params, options);
  }

  /** Creates a new address group in a given project and location. */
  createAddressGroup(parent: string, body: AddressGroup, params: { addressGroupId?: string; requestId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/addressGroups", { parent }, params, options, body);
  }

  /** Lists authorization policies in a given project and location. */
  listAuthorizationPolicies(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListAuthorizationPoliciesResponse> {
    return this.op("GET", "/v1beta1/{parent}/authorizationPolicies", { parent }, params, options);
  }

  /** Creates a new authorization policy in a given project and location. */
  createAuthorizationPolicy(parent: string, body: AuthorizationPolicy, params: { authorizationPolicyId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/authorizationPolicies", { parent }, params, options, body);
  }

  /** Lists client TLS policies in a given project and location. */
  listClientTlsPolicies(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListClientTlsPoliciesResponse> {
    return this.op("GET", "/v1beta1/{parent}/clientTlsPolicies", { parent }, params, options);
  }

  /** Creates a new client TLS policy in a given project and location. */
  createClientTlsPolicy(parent: string, body: ClientTlsPolicy, params: { clientTlsPolicyId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/clientTlsPolicies", { parent }, params, options, body);
  }

  /** Lists firewall endpoint associations in a given project and location. */
  listFirewallEndpointAssociations(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListFirewallEndpointAssociationsResponse> {
    return this.op("GET", "/v1beta1/{parent}/firewallEndpointAssociations", { parent }, params, options);
  }

  /** Creates a new firewall endpoint association in a given project and location. */
  createFirewallEndpointAssociation(parent: string, body: FirewallEndpointAssociation, params: { firewallEndpointAssociationId?: string; requestId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/firewallEndpointAssociations", { parent }, params, options, body);
  }

  /** Lists firewall endpoints in a given project or organization and location. */
  listFirewallEndpoints(parent: string, params: ListParams = {}, options: RequestOptions = {}): Promise<ListFirewallEndpointsResponse> {
    return this.op("GET", "/v1beta1/{parent}/firewallEndpoints", { parent }, params, options);
  }

  /** Creates a new firewall endpoint in a given project or organization and location. */
  createFirewallEndpoint(parent: string, body: FirewallEndpoint, params: { firewallEndpointId?: string; requestId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/firewallEndpoints", { parent }, params, options, body);
  }

  /** Lists gateway security policies in a given project and location. */
  listGatewaySecurityPolicies(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListGatewaySecurityPoliciesResponse> {
    return this.op("GET", "/v1beta1/{parent}/gatewaySecurityPolicies", { parent }, params, options);
  }

  /** Creates a new gateway security policy in a given project and location. */
  createGatewaySecurityPolicy(parent: string, body: GatewaySecurityPolicy, params: { gatewaySecurityPolicyId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/gatewaySecurityPolicies", { parent }, params, options, body);
  }

  /** Lists gateway security policy rules in a given policy. */
  listGatewaySecurityPolicyRules(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListGatewaySecurityPolicyRulesResponse> {
    return this.op("GET", "/v1beta1/{parent}/rules", { parent }, params, options);
  }

  /** Creates a new gateway security policy rule in a given policy. */
  createGatewaySecurityPolicyRule(parent: string, body: GatewaySecurityPolicyRule, params: { gatewaySecurityPolicyRuleId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/rules", { parent }, params, options, body);
  }

  /** Lists security profile groups in a given organization and location. */
  listSecurityProfileGroups(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListSecurityProfileGroupsResponse> {
    return this.op("GET", "/v1beta1/{parent}/securityProfileGroups", { parent }, params, options);
  }

  /** Creates a new security profile group in a given organization and location. */
  createSecurityProfileGroup(parent: string, body: SecurityProfileGroup, params: { securityProfileGroupId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/securityProfileGroups", { parent }, params, options, body);
  }

  /** Lists security profiles in a given organization and location. */
  listSecurityProfiles(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListSecurityProfilesResponse> {
    return this.op("GET", "/v1beta1/{parent}/securityProfiles", { parent }, params, options);
  }

  /** Creates a new security profile in a given organization and location. */
  createSecurityProfile(parent: string, body: SecurityProfile, params: { securityProfileId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/securityProfiles", { parent }, params, options, body);
  }

  /** Lists server TLS policies in a given project and location. */
  listServerTlsPolicies(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListServerTlsPoliciesResponse> {
    return this.op("GET", "/v1beta1/{parent}/serverTlsPolicies", { parent }, params, options);
  }

  /** Creates a new server TLS policy in a given project and location. */
  createServerTlsPolicy(parent: string, body: ServerTlsPolicy, params: { serverTlsPolicyId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/serverTlsPolicies", { parent }, params, options, body);
  }

  /** Lists TLS inspection policies in a given project and location. */
  listTlsInspectionPolicies(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListTlsInspectionPoliciesResponse> {
    return this.op("GET", "/v1beta1/{parent}/tlsInspectionPolicies", { parent }, params, options);
  }

  /** Creates a new TLS inspection policy in a given project and location. */
  createTlsInspectionPolicy(parent: string, body: TlsInspectionPolicy, params: { tlsInspectionPolicyId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/tlsInspectionPolicies", { parent }, params, options, body);
  }

  /** Lists URL lists in a given project and location. */
  listUrlLists(parent: string, params: PageParams = {}, options: RequestOptions = {}): Promise<ListUrlListsResponse> {
    return this.op("GET", "/v1beta1/{parent}/urlLists", { parent }, params, options);
  }

  /** Creates a new URL list in a given project and location. */
  createUrlList(parent: string, body: UrlList, params: { urlListId?: string } = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.op("POST", "/v1beta1/{parent}/urlLists", { parent }, params, options, body);
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(resource: string, params: { requestedPolicyVersion?: number } = {}, options: RequestOptions = {}): Promise<IamPolicy> {
    return this.op("GET", "/v1beta1/{resource}:getIamPolicy", { resource }, { "options.requestedPolicyVersion": params.requestedPolicyVersion }, options);
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, options: RequestOptions = {}): Promise<IamPolicy> {
    return this.op("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, {}, options, body);
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest, options: RequestOptions = {}): Promise<TestIamPermissionsResponse> {
    return this.op("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, {}, options, body);
  }
}

/** Convenience factory mirroring `new NetworkSecurityClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkSecurityClient {
  return new NetworkSecurityClient(options);
}
