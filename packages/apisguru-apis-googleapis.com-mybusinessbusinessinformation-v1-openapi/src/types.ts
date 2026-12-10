/**
 * Hand-written structural types for the Google My Business Business Information
 * API v1. Every type is optional-fielded because Google APIs omit unset fields
 * from responses; `open` shape records model the remaining maps.
 */

/** Arbitrary JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Fields shared by every Google API resource name. */
export interface GoogleResource {
  /** Resource name, e.g. `locations/1234`. */
  name?: string;
}

/** A generic empty message (`google.protobuf.Empty`). */
export interface Empty {}

/** A whole or partial calendar date. */
export interface Date_ {
  day?: number;
  month?: number;
  year?: number;
}

/** A time of day without a date or timezone. */
export interface TimeOfDay {
  hours?: number;
  minutes?: number;
  nanos?: number;
  seconds?: number;
}

/** A WGS84 latitude/longitude pair. */
export interface LatLng {
  latitude?: number;
  longitude?: number;
}

/** An amount of money with its currency type. */
export interface Money {
  currencyCode?: string;
  nanos?: number;
  units?: string;
}

/** A postal address. */
export interface PostalAddress {
  addressLines?: string[];
  administrativeArea?: string;
  languageCode?: string;
  locality?: string;
  organization?: string;
  postalCode?: string;
  recipients?: string[];
  regionCode?: string;
  revision?: number;
  sortingCode?: string;
  sublocality?: string;
}

/** Language-tagged label for a price list, section or item. */
export interface Label {
  description?: string;
  displayName?: string;
  languageCode?: string;
}

/** Values for an attribute whose value type is URL. */
export interface UriAttributeValue {
  uri?: string;
}

/** Values for an attribute whose value type is REPEATED_ENUM. */
export interface RepeatedEnumAttributeValue {
  setValues?: string[];
  unsetValues?: string[];
}

/** A single location attribute. */
export interface Attribute {
  name?: string;
  repeatedEnumValue?: RepeatedEnumAttributeValue;
  uriValues?: UriAttributeValue[];
  valueType?: string;
  values?: JsonValue[];
}

/** A container for all attributes of a location. */
export interface Attributes {
  attributes?: Attribute[];
  name?: string;
}

/** Metadata for a supported attribute value. */
export interface AttributeValueMetadata {
  displayName?: string;
  value?: JsonValue;
}

/** Metadata describing an attribute. */
export interface AttributeMetadata {
  deprecated?: boolean;
  displayName?: string;
  groupDisplayName?: string;
  parent?: string;
  repeatable?: boolean;
  valueMetadata?: AttributeValueMetadata[];
  valueType?: string;
}

/** Response of `attributes.list`. */
export interface ListAttributeMetadataResponse {
  attributeMetadata?: AttributeMetadata[];
  nextPageToken?: string;
}

/** More hours types a business can offer. */
export interface MoreHoursType {
  displayName?: string;
  hoursTypeId?: string;
  localizedDisplayName?: string;
}

/** A service type offered by a business category. */
export interface ServiceType {
  displayName?: string;
  serviceTypeId?: string;
}

/** A category describing what a business is. */
export interface Category {
  displayName?: string;
  moreHoursTypes?: MoreHoursType[];
  name?: string;
  serviceTypes?: ServiceType[];
}

/** Response of `categories.list`. */
export interface ListCategoriesResponse {
  categories?: Category[];
  nextPageToken?: string;
}

/** Response of `categories.batchGet`. */
export interface BatchGetCategoriesResponse {
  categories?: Category[];
}

/** A chain brand a location can be affiliated with. */
export interface ChainName {
  displayName?: string;
  languageCode?: string;
}

/** Website URI of a chain. */
export interface ChainUri {
  uri?: string;
}

/** A chain brand. */
export interface Chain {
  chainNames?: ChainName[];
  locationCount?: number;
  name?: string;
  websites?: ChainUri[];
}

/** Response of `chains.search`. */
export interface SearchChainsResponse {
  chains?: Chain[];
}

/** Additional information surfaced in AdWords. */
export interface AdWordsLocationExtensions {
  adPhone?: string;
}

/** A time period during which a location is open. */
export interface TimePeriod {
  closeDay?: string;
  closeTime?: TimeOfDay;
  openDay?: string;
  openTime?: TimeOfDay;
}

/** Regular business hours. */
export interface BusinessHours {
  periods?: TimePeriod[];
}

/** Hours for a specific department or customer type. */
export interface MoreHours {
  hoursTypeId?: string;
  periods?: TimePeriod[];
}

/** A single special-hours exception period. */
export interface SpecialHourPeriod {
  closeTime?: TimeOfDay;
  closed?: boolean;
  endDate?: Date_;
  openTime?: TimeOfDay;
  startDate?: Date_;
}

/** Special hours overriding regular hours. */
export interface SpecialHours {
  specialHourPeriods?: SpecialHourPeriod[];
}

/** Categories describing a business. */
export interface Categories {
  additionalCategories?: Category[];
  primaryCategory?: Category;
}

/** Non-user-editable metadata about a location. */
export interface Metadata {
  canDelete?: boolean;
  canHaveBusinessCalls?: boolean;
  canHaveFoodMenus?: boolean;
  canModifyServiceList?: boolean;
  canOperateHealthData?: boolean;
  canOperateLocalPost?: boolean;
  canOperateLodgingData?: boolean;
  duplicateLocation?: string;
  hasGoogleUpdated?: boolean;
  hasPendingEdits?: boolean;
  hasVoiceOfMerchant?: boolean;
  mapsUri?: string;
  newReviewUri?: string;
  placeId?: string;
}

/** Information about the opening state of a business. */
export interface OpenInfo {
  canReopen?: boolean;
  openingDate?: Date_;
  status?: string;
}

/** Phone numbers of a business. */
export interface PhoneNumbers {
  additionalPhones?: string[];
  primaryPhone?: string;
}

/** Business profile description. */
export interface Profile {
  description?: string;
}

/** Another location related to the current one. */
export interface RelevantLocation {
  placeId?: string;
  relationType?: string;
}

/** Parent and child relationships of a location. */
export interface RelationshipData {
  childrenLocations?: RelevantLocation[];
  parentChain?: string;
  parentLocation?: RelevantLocation;
}

/** An area represented by a place ID. */
export interface PlaceInfo {
  placeId?: string;
  placeName?: string;
}

/** Union of areas represented by a set of places. */
export interface Places {
  placeInfos?: PlaceInfo[];
}

/** Service area business descriptor. */
export interface ServiceAreaBusiness {
  businessType?: string;
  places?: Places;
  regionCode?: string;
}

/** Free-form service offered by a merchant. */
export interface FreeFormServiceItem {
  category?: string;
  label?: Label;
}

/** Structured service offered by a merchant. */
export interface StructuredServiceItem {
  description?: string;
  serviceTypeId?: string;
}

/** A single service item offered by a merchant. */
export interface ServiceItem {
  freeFormServiceItem?: FreeFormServiceItem;
  price?: Money;
  structuredServiceItem?: StructuredServiceItem;
}

/** A business location. */
export interface Location {
  adWordsLocationExtensions?: AdWordsLocationExtensions;
  categories?: Categories;
  labels?: string[];
  languageCode?: string;
  latlng?: LatLng;
  metadata?: Metadata;
  moreHours?: MoreHours[];
  name?: string;
  openInfo?: OpenInfo;
  phoneNumbers?: PhoneNumbers;
  profile?: Profile;
  regularHours?: BusinessHours;
  relationshipData?: RelationshipData;
  serviceArea?: ServiceAreaBusiness;
  serviceItems?: ServiceItem[];
  specialHours?: SpecialHours;
  storeCode?: string;
  storefrontAddress?: PostalAddress;
  title?: string;
  websiteUri?: string;
}

/** Response of `accounts.locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
  totalSize?: number;
}

/** A location present on Google, claimed or not. */
export interface GoogleLocation {
  location?: Location;
  name?: string;
  requestAdminRightsUri?: string;
}

/** Request body of `googleLocations.search`. */
export interface SearchGoogleLocationsRequest {
  location?: Location;
  pageSize?: number;
  query?: string;
}

/** Response of `googleLocations.search`. */
export interface SearchGoogleLocationsResponse {
  googleLocations?: GoogleLocation[];
}

/** A location modified by Google. */
export interface GoogleUpdatedLocation {
  diffMask?: string;
  location?: Location;
  pendingMask?: string;
}

/**
 * Query parameters accepted by every Google API operation, matching the
 * shared `components.parameters` of the OpenAPI document.
 */
export interface GoogleQueryParams {
  /** V1 error format. */
  "$.xgafv"?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
}
