/**
 * Wire types for the vRealize Network Insight API (1.0.0).
 *
 * The API is hypermedia-ish: most responses are a JSON object whose `results`
 * array holds entity references. These interfaces describe the shapes the SDK
 * returns; every payload is still `Record`-compatible so unknown fields survive.
 */

/** Reference to another entity. */
export interface Reference {
  entity_id?: string;
  entity_type?: string;
}

/** Identifier plus type of an entity. */
export interface EntityId extends Reference {}

/** Entity identifier with the time it was last seen. */
export interface EntityIdWithTime extends EntityId {
  time?: number;
}

/** Named entity. */
export interface EntityName extends EntityIdWithTime {
  name?: string;
}

/** IPv4 address with netmask. */
export interface IpV4Address {
  ip_address?: string;
  netmask?: string;
  network_address?: string;
}

/** Port range descriptor. */
export interface PortRange {
  display?: string;
  start?: number;
  end?: number;
  iana_name?: string;
  iana_port_display?: string;
}

/** Vlan range descriptor. */
export interface Vlan {
  begin?: number;
  end?: number;
}

/** Base entity shape shared by every entity response. */
export interface BaseEntity extends Reference {
  name?: string;
}

/** A cursor page of entity ids. */
export interface PagedListResponse {
  cursor?: string;
  end_time?: number;
  start_time?: number;
  total_count?: number;
  results?: EntityId[];
}

/** A cursor page of entity ids with timestamps. */
export interface PagedListResponseWithTime extends PagedListResponse {
  results?: EntityIdWithTime[];
}

/** Data source reference returned by data source list endpoints. */
export interface DataSourceEntityId extends Reference {}

/** List response for data sources. */
export interface DataSourceListResponse {
  results?: DataSourceEntityId[];
  total_count?: number;
}

/** Infrastructure node reference. */
export interface NodeId extends Reference {}

/** List response for infrastructure nodes. */
export interface NodeListResult {
  results?: NodeId[];
  total_count?: number;
}

/** Infrastructure node details. */
export interface Node {
  entity_type?: string;
  id?: string;
  ip_address?: string;
  name?: string;
  node_id?: string;
  node_type?: string;
}

/** Authentication token. */
export interface Token {
  token?: string;
  expiry?: number;
}

/** Credentials accepted by `POST /auth/token`. */
export interface UserCredential {
  username?: string;
  password?: string;
  domain?: {
    domain_type?: string;
    value?: string;
  };
}

/** A single error detail. */
export interface ErrorDetail {
  code?: number;
  message?: string;
  target?: string[];
}

/** Error payload returned by the API on 4xx/5xx. */
export interface ApiError {
  code?: number;
  message?: string;
  details?: ErrorDetail[];
}

/** API version payload. */
export interface VersionResponse {
  api_version?: string;
}

/** Time range used by search and recommended-rule requests. */
export interface TimeRange {
  start_time?: number;
  end_time?: number;
}

/** Sort clause for search requests. */
export interface SortByClause {
  field?: string;
  order?: string;
}

/** Search request body. */
export interface SearchRequest {
  entity_type?: string;
  filter?: string;
  size?: number;
  cursor?: string;
  sort_by?: SortByClause;
  time_range?: TimeRange;
}

/** Names request entry. */
export interface NameRequestParam {
  entity_id?: string;
  time?: number;
}

/** Names request body. */
export interface NamesRequest {
  entities?: NameRequestParam[];
}

/** Names response body. */
export interface NamesResponse {
  entities?: EntityName[];
}

/** Group reference used by recommended-rule requests. */
export interface MicroSecGroup {
  entity?: Reference;
}

/** Recommended rules request body. */
export interface RecommendedRulesRequest {
  group_1?: MicroSecGroup;
  group_2?: MicroSecGroup;
  time_range?: TimeRange;
}

/** A single recommended firewall rule. */
export interface RecommendedRule {
  action?: string;
  destinations?: Reference[];
  sources?: Reference[];
  port_ranges?: { start?: number; end?: number }[];
  protocols?: string[];
}

/** Recommended rules response body. */
export interface RecommendedRules {
  results?: RecommendedRule[];
  time_range?: TimeRange;
}

/** SNMP v2c configuration. */
export interface SNMP2cConfig {
  community_string?: string;
}

/** SNMP v3 configuration. */
export interface SNMP3Config {
  username?: string;
  authentication_type?: string;
  authentication_password?: string;
  privacy_type?: string;
  privacy_password?: string;
  context_name?: string;
}

/** SNMP configuration accepted by the `snmp-config` endpoints. */
export interface SNMPConfig {
  snmp_enabled?: boolean;
  snmp_version?: string;
  config_snmp_2c?: SNMP2cConfig;
  config_snmp_3?: SNMP3Config;
}

/** NSX controller data collection settings. */
export interface NSXControllerDataCollection {
  enabled?: boolean;
  controller_password?: string;
}

/** Credentials for password authenticated data sources. */
export interface PasswordCredentials {
  username?: string;
  password?: string;
}

/** Base data source payload. */
export interface BaseDataSource extends Reference {
  enabled?: boolean;
  fqdn?: string;
  ip?: string;
  nickname?: string;
  notes?: string;
  proxy_id?: string;
}

/** Base data source request payload. */
export interface BaseDataSourceRequest {
  enabled?: boolean;
  fqdn?: string;
  ip?: string;
  nickname?: string;
  notes?: string;
  proxy_id?: string;
}

/** Application group. */
export interface Application extends BaseEntity {
  create_time?: number;
  created_by?: string;
  last_modified_by?: string;
  last_modified_time?: number;
}

/** Application creation request. */
export interface ApplicationRequest {
  name?: string;
}

/** Tier membership criteria. */
export interface GroupMembershipCriteria {
  membership_type?: string;
  search_membership_criteria?: {
    entity_type?: string;
    filter?: string;
  };
  ip_address_membership_criteria?: {
    ip_addresses?: string[];
  };
}

/** Tier of an application. */
export interface Tier extends BaseEntity {
  application?: Reference;
  group_membership_criteria?: GroupMembershipCriteria[];
}

/** Tier creation request. */
export interface TierRequest {
  name?: string;
  group_membership_criteria?: GroupMembershipCriteria[];
}

/** List response of tiers. */
export interface TierListResponse {
  results?: Tier[];
}

/** Firewall rule set reference. */
export interface RuleSet {
  firewall?: Reference;
  rule_set_type?: string;
  rules?: Reference[];
}

/** Generic entity detail payload: known fields plus anything the server adds. */
export type EntityDetail = Record<string, unknown>;
