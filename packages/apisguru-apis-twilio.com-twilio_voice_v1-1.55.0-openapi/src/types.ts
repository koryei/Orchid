/**
 * Response and request-body types for the Twilio Voice API v1 (1.55.0),
 * derived from `specs/valid/apisguru-apis-twilio.com-twilio_voice_v1-1.55.0-openapi.json`.
 */

/** Pagination envelope returned alongside every Twilio list resource. */
export interface VoiceMeta {
  first_page_url?: string | null;
  key?: string | null;
  next_page_url?: string | null;
  page?: number | null;
  page_size?: number | null;
  previous_page_url?: string | null;
  url?: string | null;
}

/** HTTP verbs Twilio accepts for callback URLs. */
export type HttpMethod = "HEAD" | "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** `voice.v1.byoc_trunk` */
export interface ByocTrunk {
  account_sid?: string | null;
  cnam_lookup_enabled?: boolean | null;
  connection_policy_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  from_domain_sid?: string | null;
  sid?: string | null;
  status_callback_method?: HttpMethod | null;
  status_callback_url?: string | null;
  url?: string | null;
  voice_fallback_method?: HttpMethod | null;
  voice_fallback_url?: string | null;
  voice_method?: HttpMethod | null;
  voice_url?: string | null;
}

/** Form body accepted when creating a BYOC trunk. */
export interface CreateByocTrunkParams {
  CnamLookupEnabled?: boolean;
  ConnectionPolicySid?: string;
  FriendlyName?: string;
  FromDomainSid?: string;
  StatusCallbackMethod?: HttpMethod;
  StatusCallbackUrl?: string;
  VoiceFallbackMethod?: HttpMethod;
  VoiceFallbackUrl?: string;
  VoiceMethod?: HttpMethod;
  VoiceUrl?: string;
}

/** Form body accepted when updating a BYOC trunk. */
export type UpdateByocTrunkParams = CreateByocTrunkParams;

/** `voice.v1.connection_policy` */
export interface ConnectionPolicy {
  account_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  links?: Record<string, unknown> | null;
  sid?: string | null;
  url?: string | null;
}

/** `voice.v1.connection_policy.connection_policy_target` */
export interface ConnectionPolicyTarget {
  account_sid?: string | null;
  connection_policy_sid?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  enabled?: boolean | null;
  friendly_name?: string | null;
  priority?: number | null;
  sid?: string | null;
  target?: string | null;
  url?: string | null;
  weight?: number | null;
}

/** Form body accepted when creating a connection policy target. */
export interface CreateConnectionPolicyTargetParams {
  Target: string;
  Enabled?: boolean;
  FriendlyName?: string;
  Priority?: number;
  Weight?: number;
}

/** Form body accepted when updating a connection policy target. */
export type UpdateConnectionPolicyTargetParams = Partial<CreateConnectionPolicyTargetParams>;

/** Form body accepted when creating or updating a connection policy. */
export interface ConnectionPolicyParams {
  FriendlyName?: string;
}

/** `voice.v1.dialing_permissions.dialing_permissions_country_bulk_update` */
export interface DialingPermissionsCountryBulkUpdate {
  update_count?: number | null;
  update_request?: string | null;
}

/** Form body accepted when creating a bulk country update. */
export interface CreateBulkCountryUpdateParams {
  UpdateRequest: string;
}

/** `voice.v1.dialing_permissions.dialing_permissions_country` */
export interface DialingPermissionsCountry {
  continent?: string | null;
  country_codes?: string[] | null;
  high_risk_special_numbers_enabled?: boolean | null;
  high_risk_tollfraud_numbers_enabled?: boolean | null;
  iso_code?: string | null;
  links?: Record<string, unknown> | null;
  low_risk_numbers_enabled?: boolean | null;
  name?: string | null;
  url?: string | null;
}

/** Query filters accepted by the dialing permissions country list. */
export interface ListDialingPermissionsCountriesQuery {
  IsoCode?: string;
  Continent?: string;
  CountryCode?: string;
  LowRiskNumbersEnabled?: boolean;
  HighRiskSpecialNumbersEnabled?: boolean;
  HighRiskTollfraudNumbersEnabled?: boolean;
}

/** `voice.v1.dialing_permissions.dialing_permissions_country.dialing_permissions_hrs_prefixes` */
export interface DialingPermissionsHrsPrefix {
  prefix?: string | null;
}

/** `voice.v1.dialing_permissions.dialing_permissions_settings` */
export interface DialingPermissionsSettings {
  dialing_permissions_inheritance?: boolean | null;
  url?: string | null;
}

/** Form body accepted when updating dialing permissions settings. */
export interface UpdateDialingPermissionsSettingsParams {
  DialingPermissionsInheritance?: boolean;
}

/** `voice.v1.ip_record` */
export interface IpRecord {
  account_sid?: string | null;
  cidr_prefix_length?: number | null;
  date_created?: string | null;
  date_updated?: string | null;
  friendly_name?: string | null;
  ip_address?: string | null;
  sid?: string | null;
  url?: string | null;
}

/** Form body accepted when creating an IP record. */
export interface CreateIpRecordParams {
  IpAddress: string;
  CidrPrefixLength?: number;
  FriendlyName?: string;
}

/** Form body accepted when updating an IP record. */
export interface UpdateIpRecordParams {
  FriendlyName?: string;
}

/** `voice.v1.source_ip_mapping` */
export interface SourceIpMapping {
  date_created?: string | null;
  date_updated?: string | null;
  ip_record_sid?: string | null;
  sid?: string | null;
  sip_domain_sid?: string | null;
  url?: string | null;
}

/** Form body accepted when creating a source IP mapping. */
export interface CreateSourceIpMappingParams {
  IpRecordSid: string;
  SipDomainSid: string;
}

/** Form body accepted when updating a source IP mapping. */
export interface UpdateSourceIpMappingParams {
  SipDomainSid: string;
}

/** Common Twilio paging query parameters. */
export interface PageQuery {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}
