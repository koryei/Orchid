/**
 * Typed method surface of the Amazon WorkLink SDK, one method per operation.
 *
 * The methods are installed from the endpoint table at construction time; this
 * interface only declares their names and the shared signature.
 */

/** Response of any operation: a free-form JSON object with the documented fields. */
export interface OperationResult {
  [key: string]: unknown;
  FleetArn?: string;
  NextToken?: string;
  DomainStatus?: string;
  Tags?: Record<string, string>;
  Devices?: Array<Record<string, unknown>>;
  Domains?: Array<Record<string, unknown>>;
  FleetSummaryList?: Array<Record<string, unknown>>;
  WebsiteAuthorizationProviders?: Array<Record<string, unknown>>;
  WebsiteCertificateAuthorities?: Array<Record<string, unknown>>;
}

/** One table-driven operation method; arguments follow the operation's resource convention. */
export type OperationMethod = (a?: unknown, b?: unknown, c?: unknown) => Promise<OperationResult>;

/** Every SDK method, installed from the endpoint table. */
export interface WorklinkMethods {
  [method: string]: OperationMethod;
  associateDomain: OperationMethod;
  associateWebsiteAuthorizationProvider: OperationMethod;
  associateWebsiteCertificateAuthority: OperationMethod;
  createFleet: OperationMethod;
  deleteFleet: OperationMethod;
  describeAuditStreamConfiguration: OperationMethod;
  describeCompanyNetworkConfiguration: OperationMethod;
  describeDevice: OperationMethod;
  describeDevicePolicyConfiguration: OperationMethod;
  describeDomain: OperationMethod;
  describeFleetMetadata: OperationMethod;
  describeIdentityProviderConfiguration: OperationMethod;
  describeWebsiteCertificateAuthority: OperationMethod;
  disassociateDomain: OperationMethod;
  disassociateWebsiteAuthorizationProvider: OperationMethod;
  disassociateWebsiteCertificateAuthority: OperationMethod;
  listDevices: OperationMethod;
  listDomains: OperationMethod;
  listFleets: OperationMethod;
  listTagsForResource: OperationMethod;
  tagResource: OperationMethod;
  listWebsiteAuthorizationProviders: OperationMethod;
  listWebsiteCertificateAuthorities: OperationMethod;
  restoreDomainAccess: OperationMethod;
  revokeDomainAccess: OperationMethod;
  signOutUser: OperationMethod;
  untagResource: OperationMethod;
  updateAuditStreamConfiguration: OperationMethod;
  updateCompanyNetworkConfiguration: OperationMethod;
  updateDevicePolicyConfiguration: OperationMethod;
  updateDomainMetadata: OperationMethod;
  updateFleetMetadata: OperationMethod;
  updateIdentityProviderConfiguration: OperationMethod;
}
