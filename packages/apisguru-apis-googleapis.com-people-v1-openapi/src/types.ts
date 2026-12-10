/**
 * Hand-authored TypeScript types for the Google People API v1.
 *
 * Google discovery documents are deeply nested; the shapes below model the
 * resources this SDK surfaces directly and fall back to open records for the
 * free-form field collections a `Person` carries.
 */

/** A JSON object with unknown values, used for free-form API payloads. */
export type JsonObject = Record<string, unknown>;

/** Metadata about a single field of a person. */
export interface FieldMetadata {
  primary?: boolean;
  source?: Source;
  sourcePrimary?: boolean;
  verified?: boolean;
}

/** The source of a field. */
export interface Source {
  etag?: string;
  id?: string;
  profileMetadata?: ProfileMetadata;
  type?:
    | "SOURCE_TYPE_UNSPECIFIED"
    | "ACCOUNT"
    | "PROFILE"
    | "DOMAIN_PROFILE"
    | "CONTACT"
    | "OTHER_CONTACT"
    | "DOMAIN_CONTACT";
  updateTime?: string;
}

/** Metadata about a profile source. */
export interface ProfileMetadata {
  objectType?: "OBJECT_TYPE_UNSPECIFIED" | "PERSON" | "PAGE";
  userTypes?: Array<"USER_TYPE_UNKNOWN" | "GOOGLE_USER" | "GPLUS_USER" | "GOOGLE_APPS_USER">;
}

/** The metadata about a person. */
export interface PersonMetadata {
  deleted?: boolean;
  linkedPeopleResourceNames?: string[];
  objectType?: "OBJECT_TYPE_UNSPECIFIED" | "PERSON" | "PAGE";
  previousResourceNames?: string[];
  sources?: Source[];
}

/** A person's name. */
export interface Name {
  displayName?: string;
  displayNameLastFirst?: string;
  familyName?: string;
  givenName?: string;
  honorificPrefix?: string;
  honorificSuffix?: string;
  metadata?: FieldMetadata;
  middleName?: string;
  phoneticFamilyName?: string;
  phoneticFullName?: string;
  phoneticGivenName?: string;
  phoneticHonorificPrefix?: string;
  phoneticHonorificSuffix?: string;
  phoneticMiddleName?: string;
  unstructuredName?: string;
}

/** A person's email address. */
export interface EmailAddress {
  displayName?: string;
  formattedType?: string;
  metadata?: FieldMetadata;
  type?: string;
  value?: string;
}

/** A person's phone number. */
export interface PhoneNumber {
  canonicalForm?: string;
  formattedType?: string;
  metadata?: FieldMetadata;
  type?: string;
  value?: string;
}

/** A person's photo. */
export interface Photo {
  metadata?: FieldMetadata;
  url?: string;
}

/** A contact group membership. */
export interface ContactGroupMembership {
  contactGroupId?: string;
  contactGroupResourceName?: string;
}

/** A domain membership. */
export interface DomainMembership {
  inViewerDomain?: boolean;
}

/** A person's membership in a group. */
export interface Membership {
  contactGroupMembership?: ContactGroupMembership;
  domainMembership?: DomainMembership;
  metadata?: FieldMetadata;
}

/** The metadata about a contact group. */
export interface ContactGroupMetadata {
  deleted?: boolean;
  updateTime?: string;
}

/** Arbitrary client data attached to a contact group. */
export interface GroupClientData {
  key?: string;
  value?: string;
}

/** A contact group. */
export interface ContactGroup {
  clientData?: GroupClientData[];
  etag?: string;
  formattedName?: string;
  groupType?: "GROUP_TYPE_UNSPECIFIED" | "USER_CONTACT_GROUP" | "SYSTEM_CONTACT_GROUP";
  memberCount?: number;
  memberResourceNames?: string[];
  metadata?: ContactGroupMetadata;
  name?: string;
  resourceName?: string;
}

/** The `Status` type defines a logical error model used across Google APIs. */
export interface Status {
  code?: number;
  details?: JsonObject[];
  message?: string;
}

/** Information about a person merged from various data sources. */
export interface Person {
  addresses?: JsonObject[];
  ageRange?: string;
  ageRanges?: JsonObject[];
  biographies?: JsonObject[];
  birthdays?: JsonObject[];
  braggingRights?: JsonObject[];
  calendarUrls?: JsonObject[];
  clientData?: JsonObject[];
  coverPhotos?: JsonObject[];
  emailAddresses?: EmailAddress[];
  etag?: string;
  events?: JsonObject[];
  externalIds?: JsonObject[];
  fileAses?: JsonObject[];
  genders?: JsonObject[];
  imClients?: JsonObject[];
  interests?: JsonObject[];
  locales?: JsonObject[];
  locations?: JsonObject[];
  memberships?: Membership[];
  metadata?: PersonMetadata;
  miscKeywords?: JsonObject[];
  names?: Name[];
  nicknames?: JsonObject[];
  occupations?: JsonObject[];
  organizations?: JsonObject[];
  phoneNumbers?: PhoneNumber[];
  photos?: Photo[];
  relations?: JsonObject[];
  relationshipInterests?: JsonObject[];
  relationshipStatuses?: JsonObject[];
  residences?: JsonObject[];
  resourceName?: string;
  sipAddresses?: JsonObject[];
  skills?: JsonObject[];
  taglines?: JsonObject[];
  urls?: JsonObject[];
  userDefined?: JsonObject[];
}

/** The response for a single person. */
export interface PersonResponse {
  httpStatusCode?: number;
  person?: Person;
  requestedResourceName?: string;
  status?: Status;
}

/** A wrapper containing the person data for a newly created source. */
export interface ContactToCreate {
  contactPerson?: Person;
}

/** The response to a list contact groups request. */
export interface ListContactGroupsResponse {
  contactGroups?: ContactGroup[];
  nextPageToken?: string;
  nextSyncToken?: string;
  totalItems?: number;
}

/** The response for a specific contact group. */
export interface ContactGroupResponse {
  contactGroup?: ContactGroup;
  requestedResourceName?: string;
  status?: Status;
}

/** The response to a batch get contact groups request. */
export interface BatchGetContactGroupsResponse {
  responses?: ContactGroupResponse[];
}

/** A request to create a new contact group. */
export interface CreateContactGroupRequest {
  contactGroup?: ContactGroup;
  readGroupFields?: string;
}

/** A request to update an existing user contact group. */
export interface UpdateContactGroupRequest {
  contactGroup?: ContactGroup;
  readGroupFields?: string;
  updateGroupFields?: string;
}

/** A request to modify an existing contact group's members. */
export interface ModifyContactGroupMembersRequest {
  resourceNamesToAdd?: string[];
  resourceNamesToRemove?: string[];
}

/** The response to a modify contact group members request. */
export interface ModifyContactGroupMembersResponse {
  canNotRemoveLastContactGroupResourceNames?: string[];
  notFoundResourceNames?: string[];
}

/** The response to a request for the authenticated user's "Other contacts". */
export interface ListOtherContactsResponse {
  nextPageToken?: string;
  nextSyncToken?: string;
  otherContacts?: Person[];
  totalSize?: number;
}

/** The response to a search request for the authenticated user. */
export interface SearchResult {
  person?: Person;
}

/** The response to a search request. */
export interface SearchResponse {
  results?: SearchResult[];
}

/** A request to copy an "Other contact" to my contacts group. */
export interface CopyOtherContactToMyContactsGroupRequest {
  copyMask?: string;
  readMask?: string;
  sources?: string[];
}

/** A request to create a batch of contacts. */
export interface BatchCreateContactsRequest {
  contacts?: ContactToCreate[];
  readMask?: string;
  sources?: string[];
}

/** The response to a request to create a batch of contacts. */
export interface BatchCreateContactsResponse {
  createdPeople?: PersonResponse[];
}

/** A request to delete a batch of existing contacts. */
export interface BatchDeleteContactsRequest {
  resourceNames?: string[];
}

/** A request to update a batch of contacts. */
export interface BatchUpdateContactsRequest {
  contacts?: Record<string, Person>;
  readMask?: string;
  sources?: string[];
  updateMask?: string;
}

/** The response to a request to update a batch of contacts. */
export interface BatchUpdateContactsResponse {
  updateResult?: Record<string, PersonResponse>;
}

/** The response to a get request for a list of people by resource name. */
export interface GetPeopleResponse {
  responses?: PersonResponse[];
}

/** The response to a request for the authenticated user's connections. */
export interface ListConnectionsResponse {
  connections?: Person[];
  nextPageToken?: string;
  nextSyncToken?: string;
  totalItems?: number;
  totalPeople?: number;
}

/** The response to a request for the authenticated user's domain directory. */
export interface ListDirectoryPeopleResponse {
  nextPageToken?: string;
  nextSyncToken?: string;
  people?: Person[];
}

/** The response to a directory search request. */
export interface SearchDirectoryPeopleResponse {
  nextPageToken?: string;
  people?: Person[];
  totalSize?: number;
}

/** The response for deleting a contact's photo. */
export interface DeleteContactPhotoResponse {
  person?: Person;
}

/** A request to update an existing contact's photo. */
export interface UpdateContactPhotoRequest {
  personFields?: string;
  photoBytes?: string;
  sources?: string[];
}

/** The response for updating a contact's photo. */
export interface UpdateContactPhotoResponse {
  person?: Person;
}

/** A generic empty message. */
export type Empty = Record<string, never>;

/**
 * Common optional query parameters accepted by every Google discovery
 * operation (the `$.xgafv`, `alt`, `fields`, `key`, ... parameter set).
 */
export interface CommonQueryParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
}
