/**
 * Response typings for the Managed Service for Microsoft Active Directory API v1.
 *
 * The API is Google-discovery style: request payloads are open JSON objects and
 * responses are loosely typed. These interfaces capture the documented response
 * shapes while remaining assignable from arbitrary JSON.
 */

/** Arbitrary JSON value as returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Open object payload accepted by write endpoints. */
export interface JsonObject {
  [key: string]: JsonValue | undefined;
}

/** Untrusted JSON request body forwarded verbatim to the API. */
export type JsonBody = Record<string, unknown>;

/** Field-level error detail attached to a {@link Status}. */
export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

/** Long-running operation returned by mutating endpoints. */
export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

/** Generic empty message. */
export interface Empty {
  [key: string]: JsonValue | undefined;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: JsonObject;
}

/** Response wrapper for listing locations. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** A managed Microsoft Active Directory domain. */
export interface Domain {
  name?: string;
  labels?: Record<string, string>;
  authorizedNetworks?: string[];
  reservedIpRange?: string;
  locations?: string[];
  admin?: string;
  fqdn?: string;
  createTime?: string;
  updateTime?: string;
  state?: string;
  statusMessage?: string;
  trusts?: Trust[];
  auditLogsEnabled?: boolean;
}

/** A trust relationship between two domains. */
export interface Trust {
  targetDomainName?: string;
  targetDnsIpAddresses?: string[];
  trustType?: string;
  trustDirection?: string;
  trustHandshakeSecret?: string;
  createTime?: string;
  updateTime?: string;
  state?: string;
  stateDescription?: string;
  lastTrustHeartbeatTime?: string;
  selectiveAuthentication?: boolean;
}

/** Response wrapper for listing domains. */
export interface ListDomainsResponse {
  domains?: Domain[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A Managed Microsoft AD peering. */
export interface Peering {
  name?: string;
  labels?: Record<string, string>;
  authorizedNetwork?: string;
  domainResource?: string;
  createTime?: string;
  updateTime?: string;
  state?: string;
  statusMessage?: string;
}

/** Response wrapper for listing peerings. */
export interface ListPeeringsResponse {
  peerings?: Peering[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A Managed Microsoft AD backup. */
export interface Backup {
  name?: string;
  labels?: Record<string, string>;
  createTime?: string;
  updateTime?: string;
  state?: string;
  statusMessage?: string;
  type?: string;
}

/** Response wrapper for listing backups. */
export interface ListBackupsResponse {
  backups?: Backup[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** A SQL instance integrated with Managed AD. */
export interface SqlIntegration {
  name?: string;
  sqlInstance?: string;
  createTime?: string;
  updateTime?: string;
  state?: string;
}

/** Response wrapper for listing SQL integrations. */
export interface ListSqlIntegrationsResponse {
  sqlIntegrations?: SqlIntegration[];
  nextPageToken?: string;
  unreachable?: string[];
}

/** LDAPS configuration of a domain. */
export interface LdapsSettings {
  name?: string;
  certificate?: Certificate;
  certificatePassword?: string;
  certificatePfx?: string;
  state?: string;
  updateTime?: string;
}

/** A certificate used to configure LDAPS. */
export interface Certificate {
  subject?: string;
  thumbprint?: string;
  expireTime?: string;
  issuingCertificate?: Certificate;
  subjectAlternativeName?: string[];
}

/** Result of checking migration permission for a domain. */
export interface CheckMigrationPermissionResponse {
  state?: string;
  onpremDomains?: OnPremDomainSidDetails[];
}

/** SID filtering details for an on-premises domain. */
export interface OnPremDomainSidDetails {
  name?: string;
  sidFilteringState?: string;
}

/** Offline domain join response. */
export interface DomainJoinMachineResponse {
  domainJoinBlob?: string;
}

/** Reset administrator password response. */
export interface ResetAdminPasswordResponse {
  password?: string;
}

/** An IAM policy document. */
export interface Policy {
  version?: number;
  bindings?: Binding[];
  etag?: string;
}

/** A single IAM role binding. */
export interface Binding {
  role?: string;
  members?: string[];
  condition?: Expr;
}

/** A CEL expression attached to an IAM binding. */
export interface Expr {
  expression?: string;
  title?: string;
  description?: string;
  location?: string;
}

/** Request envelope for setting an IAM policy. */
export interface SetIamPolicyRequest {
  policy?: Policy;
}

/** Request envelope for testing IAM permissions. */
export interface TestIamPermissionsRequest {
  permissions?: string[];
}

/** Response listing the permissions granted to the caller. */
export interface TestIamPermissionsResponse {
  permissions?: string[];
}
