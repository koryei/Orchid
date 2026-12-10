/**
 * Domain model types for the Google Admin SDK Directory API v1.
 *
 * These mirror the JSON resource schemas of
 * `specs/valid/apisguru-apis-googleapis.com-admin-directory_v1-openapi.json`.
 * Every interface keeps an index signature so server-added fields stay
 * accessible without weakening the typed properties.
 */

/** Common envelope fields shared by most Directory resources. */
export interface DirectoryResource {
  readonly kind?: string;
  readonly etag?: string;
  readonly [extra: string]: unknown;
}

/** An application-specific password issued by a user. */
export interface Asp extends DirectoryResource {
  codeId?: number;
  creationTime?: string;
  lastTimeUsed?: string;
  name?: string;
  userKey?: string;
}

export interface Asps extends DirectoryResource {
  items?: Asp[];
}

/** An alternative email address for a user or group. */
export interface Alias extends DirectoryResource {
  alias?: string;
  id?: string;
  primaryEmail?: string;
}

export interface Aliases extends DirectoryResource {
  aliases?: unknown[];
}

/** A notification channel used to watch for resource changes. */
export interface Channel extends DirectoryResource {
  address?: string;
  expiration?: string;
  id?: string;
  params?: Record<string, string>;
  payload?: boolean;
  resourceId?: string;
  resourceUri?: string;
  token?: string;
  type?: string;
}

/** A Chrome OS device. */
export interface ChromeOsDevice extends DirectoryResource {
  annotatedAssetId?: string;
  annotatedLocation?: string;
  annotatedUser?: string;
  autoUpdateExpiration?: string;
  bootMode?: string;
  deviceId?: string;
  deviceLicenseType?: string;
  dockMacAddress?: string;
  ethernetMacAddress?: string;
  ethernetMacAddress0?: string;
  firmwareVersion?: string;
  firstEnrollmentTime?: string;
  lastDeprovisionTimestamp?: string;
  lastEnrollmentTime?: string;
  lastSync?: string;
  macAddress?: string;
  manufactureDate?: string;
  meid?: string;
  model?: string;
  notes?: string;
  orderNumber?: string;
  orgUnitId?: string;
  orgUnitPath?: string;
  osVersion?: string;
  platformVersion?: string;
  serialNumber?: string;
  status?: string;
  supportEndDate?: string;
  systemRamTotal?: string;
  willAutoRenew?: boolean;
}

export interface ChromeOsDevices extends DirectoryResource {
  chromeosdevices?: ChromeOsDevice[];
  nextPageToken?: string;
}

/** Data about an update to the status of a Chrome OS device. */
export interface ChromeOsDeviceAction {
  action?: string;
  deprovisionReason?: string;
}

export interface ChromeOsMoveDevicesToOu {
  deviceIds?: string[];
}

/** A customer account in Google Workspace. */
export interface Customer extends DirectoryResource {
  alternateEmail?: string;
  customerCreationTime?: string;
  customerDomain?: string;
  id?: string;
  language?: string;
  phoneNumber?: string;
  postalAddress?: CustomerPostalAddress;
}

export interface CustomerPostalAddress {
  addressLine1?: string;
  addressLine2?: string;
  addressLine3?: string;
  contactName?: string;
  countryCode?: string;
  locality?: string;
  organizationName?: string;
  postalCode?: string;
  region?: string;
}

/** A domain alias of a customer. */
export interface DomainAlias extends DirectoryResource {
  creationTime?: string;
  domainAliasName?: string;
  parentDomainName?: string;
  verified?: boolean;
}

export interface DomainAliases extends DirectoryResource {
  domainAliases?: DomainAlias[];
}

/** A domain owned by a customer. */
export interface Domains extends DirectoryResource {
  creationTime?: string;
  domainAliases?: DomainAlias[];
  domainName?: string;
  isPrimary?: boolean;
  verified?: boolean;
}

export interface Domains2 extends DirectoryResource {
  domains?: Domains[];
}

/** A Google Group. */
export interface Group extends DirectoryResource {
  adminCreated?: boolean;
  aliases?: string[];
  description?: string;
  directMembersCount?: string;
  email?: string;
  id?: string;
  name?: string;
  nonEditableAliases?: string[];
}

export interface Groups extends DirectoryResource {
  groups?: Group[];
  nextPageToken?: string;
}

/** A member of a group. */
export interface Member extends DirectoryResource {
  delivery_settings?: string;
  email?: string;
  id?: string;
  role?: string;
  status?: string;
  type?: string;
}

export interface Members extends DirectoryResource {
  members?: Member[];
  nextPageToken?: string;
}

export interface MembersHasMember {
  isMember?: boolean;
}

/** A mobile device managed by the account. */
export interface MobileDevice extends DirectoryResource {
  adbStatus?: boolean;
  basebandVersion?: string;
  bootloaderVersion?: string;
  brand?: string;
  buildNumber?: string;
  defaultLanguage?: string;
  developerOptionsStatus?: boolean;
  deviceCompromisedStatus?: string;
  deviceId?: string;
  devicePasswordStatus?: string;
  email?: string[];
  encryptionStatus?: string;
  firstSync?: string;
  hardware?: string;
  hardwareId?: string;
  imei?: string;
  kernelVersion?: string;
  lastSync?: string;
  managedAccountIsOnOwnerProfile?: boolean;
  manufacturer?: string;
  meid?: string;
  model?: string;
  name?: string[];
  networkOperator?: string;
  os?: string;
  otherAccountsInfo?: string[];
  privilege?: string;
  releaseVersion?: string;
  resourceId?: string;
  securityPatchLevel?: string;
  serialNumber?: string;
  status?: string;
  supportsWorkProfile?: boolean;
  type?: string;
  unknownSourcesStatus?: boolean;
  userAgent?: string;
  wifiMacAddress?: string;
}

export interface MobileDeviceAction {
  action?: string;
}

export interface MobileDevices extends DirectoryResource {
  mobiledevices?: MobileDevice[];
  nextPageToken?: string;
}

/** An organizational unit. */
export interface OrgUnit extends DirectoryResource {
  blockInheritance?: boolean;
  description?: string;
  name?: string;
  orgUnitId?: string;
  orgUnitPath?: string;
  parentOrgUnitId?: string;
  parentOrgUnitPath?: string;
}

export interface OrgUnits extends DirectoryResource {
  organizationUnits?: OrgUnit[];
}

/** A building resource usable by calendar resources. */
export interface Building extends DirectoryResource {
  address?: BuildingAddress;
  buildingId?: string;
  buildingName?: string;
  coordinates?: BuildingCoordinates;
  description?: string;
  etags?: string;
  floorNames?: string[];
}

export interface BuildingAddress {
  addressLines?: string[];
  administrativeArea?: string;
  languageCode?: string;
  locality?: string;
  postalCode?: string;
  regionCode?: string;
  sublocality?: string;
}

export interface BuildingCoordinates {
  latitude?: number;
  longitude?: number;
}

export interface Buildings extends DirectoryResource {
  buildings?: Building[];
  nextPageToken?: string;
}

/** A bookable calendar resource such as a conference room. */
export interface CalendarResource extends DirectoryResource {
  buildingId?: string;
  capacity?: number;
  etags?: string;
  featureInstances?: unknown;
  floorName?: string;
  floorSection?: string;
  generatedResourceName?: string;
  resourceCategory?: string;
  resourceDescription?: string;
  resourceEmail?: string;
  resourceId?: string;
  resourceName?: string;
  resourceType?: string;
  userVisibleDescription?: string;
}

export interface CalendarResources extends DirectoryResource {
  items?: CalendarResource[];
  nextPageToken?: string;
}

/** A calendar resource feature. */
export interface Feature extends DirectoryResource {
  name?: string;
}

export interface FeatureRename {
  newName?: string;
}

export interface Features extends DirectoryResource {
  features?: Feature[];
  nextPageToken?: string;
}

/** A role definition. */
export interface Role extends DirectoryResource {
  isSuperAdminRole?: boolean;
  isSystemRole?: boolean;
  roleDescription?: string;
  roleId?: string;
  roleName?: string;
  rolePrivileges?: Array<{ privilegeName?: string; serviceId?: string }>;
}

export interface Roles extends DirectoryResource {
  items?: Role[];
  nextPageToken?: string;
}

/** A privileged administrative privilege. */
export interface Privilege extends DirectoryResource {
  childPrivileges?: Privilege[];
  isOuScopable?: boolean;
  privilegeName?: string;
  serviceId?: string;
  serviceName?: string;
}

export interface Privileges extends DirectoryResource {
  items?: Privilege[];
}

/** An assignment of a role to a user or group. */
export interface RoleAssignment extends DirectoryResource {
  assignedTo?: string;
  assigneeType?: string;
  orgUnitId?: string;
  roleAssignmentId?: string;
  roleId?: string;
  scopeType?: string;
}

export interface RoleAssignments extends DirectoryResource {
  items?: RoleAssignment[];
  nextPageToken?: string;
}

/** A custom user schema. */
export interface Schema extends DirectoryResource {
  displayName?: string;
  fields?: SchemaFieldSpec[];
  schemaId?: string;
  schemaName?: string;
}

export interface SchemaFieldSpec extends DirectoryResource {
  displayName?: string;
  fieldId?: string;
  fieldName?: string;
  fieldType?: string;
  indexed?: boolean;
  multiValued?: boolean;
  numericIndexingSpec?: { maxValue?: number; minValue?: number };
  readAccessType?: string;
}

export interface Schemas extends DirectoryResource {
  schemas?: Schema[];
}

/** An OAuth token issued by a user to a third-party application. */
export interface Token extends DirectoryResource {
  anonymous?: boolean;
  clientId?: string;
  displayText?: string;
  nativeApp?: boolean;
  scopes?: string[];
  userKey?: string;
}

export interface Tokens extends DirectoryResource {
  items?: Token[];
}

/** A Google Workspace user account. */
export interface User extends DirectoryResource {
  addresses?: unknown;
  agreedToTerms?: boolean;
  aliases?: string[];
  archived?: boolean;
  changePasswordAtNextLogin?: boolean;
  creationTime?: string;
  customerId?: string;
  deletionTime?: string;
  emails?: unknown;
  externalIds?: unknown;
  gender?: unknown;
  hashFunction?: string;
  id?: string;
  ims?: unknown;
  includeInGlobalAddressList?: boolean;
  ipWhitelisted?: boolean;
  isAdmin?: boolean;
  isDelegatedAdmin?: boolean;
  isEnforcedIn2Sv?: boolean;
  isEnrolledIn2Sv?: boolean;
  isMailboxSetup?: boolean;
  keywords?: unknown;
  languages?: unknown;
  lastLoginTime?: string;
  locations?: unknown;
  name?: UserName;
  nonEditableAliases?: string[];
  notes?: unknown;
  orgUnitPath?: string;
  organizations?: unknown;
  phones?: unknown;
  posixAccounts?: unknown;
  primaryEmail?: string;
  recoveryEmail?: string;
  recoveryPhone?: string;
  relations?: unknown;
  sshPublicKeys?: unknown;
  suspended?: boolean;
  suspensionReason?: string;
  thumbnailPhotoEtag?: string;
  thumbnailPhotoUrl?: string;
  websites?: unknown;
}

export interface UserName {
  displayName?: string;
  familyName?: string;
  fullName?: string;
  givenName?: string;
}

export interface Users extends DirectoryResource {
  nextPageToken?: string;
  triggerEvent?: boolean;
  users?: User[];
}

export interface UserMakeAdmin {
  status?: boolean;
}

export interface UserUndelete {
  orgUnitPath?: string;
}

export interface UserPhoto extends DirectoryResource {
  height?: number;
  id?: string;
  mimeType?: string;
  photoData?: string;
  width?: number;
}

/** A backup verification code for a user. */
export interface VerificationCode extends DirectoryResource {
  etag?: string;
  userId?: string;
  verificationCode?: string;
}

export interface VerificationCodes extends DirectoryResource {
  items?: VerificationCode[];
}

/** Information about a command issued to a Chrome OS device. */
export interface DirectoryChromeosdevicesCommand {
  commandExpireTime?: string;
  commandId?: string;
  commandResult?: DirectoryChromeosdevicesCommandResult;
  issueTime?: string;
  payload?: string;
  state?: string;
  type?: string;
}

export interface DirectoryChromeosdevicesCommandResult {
  commandResultPayload?: string;
  errorMessage?: string;
  executeTime?: string;
  result?: string;
}

export interface DirectoryChromeosdevicesIssueCommandRequest {
  commandType?: string;
  payload?: string;
}

export interface DirectoryChromeosdevicesIssueCommandResponse {
  commandId?: string;
}

/** Batch status-change request for Chrome OS devices. */
export interface BatchChangeChromeOsDeviceStatusRequest {
  changeChromeOsDeviceStatusAction?: string;
  deprovisionReason?: string;
  deviceIds?: string[];
}

export interface ChangeChromeOsDeviceStatusResult {
  deviceId?: string;
  error?: Status;
  response?: ChangeChromeOsDeviceStatusSucceeded;
}

export interface ChangeChromeOsDeviceStatusSucceeded {
  readonly [extra: string]: unknown;
}

export interface BatchChangeChromeOsDeviceStatusResponse {
  changeChromeOsDeviceStatusResults?: ChangeChromeOsDeviceStatusResult[];
}

/** A logical error model mirroring `google.rpc.Status`. */
export interface Status {
  code?: number;
  details?: Array<Record<string, unknown>>;
  message?: string;
}

/** A generic empty response message. */
export interface Empty {
  readonly [extra: string]: unknown;
}

/** A print server configuration. */
export interface PrintServer {
  createTime?: string;
  description?: string;
  displayName?: string;
  id?: string;
  name?: string;
  orgUnitId?: string;
  uri?: string;
}

export interface PrintServerFailureInfo {
  errorCode?: string;
  errorMessage?: string;
  printServer?: PrintServer;
  printServerId?: string;
}

export interface CreatePrintServerRequest {
  parent?: string;
  printServer?: PrintServer;
}

export interface BatchCreatePrintServersRequest {
  requests?: CreatePrintServerRequest[];
}

export interface BatchCreatePrintServersResponse {
  failures?: PrintServerFailureInfo[];
  printServers?: PrintServer[];
}

export interface BatchDeletePrintServersRequest {
  printServerIds?: string[];
}

export interface BatchDeletePrintServersResponse {
  failedPrintServers?: PrintServerFailureInfo[];
  printServerIds?: string[];
}

export interface ListPrintServersResponse {
  nextPageToken?: string;
  printServers?: PrintServer[];
}

/** Auxiliary message about issues with printers or settings. */
export interface AuxiliaryMessage {
  auxiliaryMessage?: string;
  fieldMask?: string;
  severity?: string;
}

/** A printer configuration. */
export interface Printer {
  auxiliaryMessages?: AuxiliaryMessage[];
  createTime?: string;
  description?: string;
  displayName?: string;
  id?: string;
  makeAndModel?: string;
  name?: string;
  orgUnitId?: string;
  uri?: string;
  useDriverlessConfig?: boolean;
}

export interface FailureInfo {
  errorCode?: string;
  errorMessage?: string;
  printer?: Printer;
  printerId?: string;
}

export interface CreatePrinterRequest {
  parent?: string;
  printer?: Printer;
}

export interface BatchCreatePrintersRequest {
  requests?: CreatePrinterRequest[];
}

export interface BatchCreatePrintersResponse {
  failures?: FailureInfo[];
  printers?: Printer[];
}

export interface BatchDeletePrintersRequest {
  printerIds?: string[];
}

export interface BatchDeletePrintersResponse {
  failedPrinters?: FailureInfo[];
  printerIds?: string[];
}

export interface ListPrintersResponse {
  nextPageToken?: string;
  printers?: Printer[];
}

/** A printer make and model supported by Chrome OS. */
export interface PrinterModel {
  displayName?: string;
  makeAndModel?: string;
  manufacturer?: string;
}

export interface ListPrinterModelsResponse {
  nextPageToken?: string;
  printerModels?: PrinterModel[];
}
