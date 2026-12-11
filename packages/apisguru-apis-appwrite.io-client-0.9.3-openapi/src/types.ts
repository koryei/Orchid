/**
 * Response and request-body types for the Appwrite API (0.9.3, client platform).
 *
 * Mirrors the `components.schemas` of
 * `specs/valid/apisguru-apis-appwrite.io-client-0.9.3-openapi.json`.
 */

/** Generic key/value map used by preferences and document payloads. */
export type JsonObject = Record<string, unknown>;

/** Permissions attached to a resource. */
export interface Permissions {
  read: string[];
  write: string[];
}

/** User preferences: arbitrary key/value pairs. */
export type Preferences = Record<string, unknown>;

/** Authenticated user. */
export interface User {
  $id: string;
  name: string;
  registration: number;
  status: number;
  passwordUpdate: number;
  email: string;
  emailVerification: boolean;
  prefs: Preferences;
}

/** Stateless JSON Web Token. */
export interface Jwt {
  jwt: string;
}

/** Short lived token used for recovery and verification flows. */
export interface Token {
  $id: string;
  userId: string;
  secret: string;
  expire: number;
}

/** Active session of a user on a device. */
export interface Session {
  $id: string;
  userId: string;
  expire: number;
  provider: string;
  providerUid: string;
  providerToken: string;
  ip: string;
  osCode: string;
  osName: string;
  osVersion: string;
  clientType: string;
  clientCode: string;
  clientName: string;
  clientVersion: string;
  clientEngine: string;
  clientEngineVersion: string;
  deviceName: string;
  deviceBrand: string;
  deviceModel: string;
  countryCode: string;
  countryName: string;
  current: boolean;
}

/** Paginated list of sessions. */
export interface SessionList {
  sum: number;
  sessions: Session[];
}

/** Security activity log entry. */
export interface Log {
  event: string;
  ip: string;
  time: number;
  osCode: string;
  osName: string;
  osVersion: string;
  clientType: string;
  clientCode: string;
  clientName: string;
  clientVersion: string;
  clientEngine: string;
  clientEngineVersion: string;
  deviceName: string;
  deviceBrand: string;
  deviceModel: string;
  countryCode: string;
  countryName: string;
}

/** List of security activity log entries. */
export interface LogList {
  logs: Log[];
}

/** Document stored in a collection. */
export interface Document {
  $id: string;
  $collection: string;
  $permissions: Permissions;
  [key: string]: unknown;
}

/** Paginated list of documents. */
export interface DocumentList {
  sum: number;
  documents: Document[];
}

/** Server side function execution. */
export interface Execution {
  $id: string;
  functionId: string;
  dateCreated: number;
  trigger: string;
  status: string;
  exitCode: number;
  stdout: string;
  stderr: string;
  time: number;
}

/** Paginated list of executions. */
export interface ExecutionList {
  sum: number;
  executions: Execution[];
}

/** Stored file metadata. */
export interface File {
  $id: string;
  $permissions: Permissions;
  name: string;
  dateCreated: number;
  signature: string;
  mimeType: string;
  sizeOriginal: number;
}

/** Paginated list of files. */
export interface FileList {
  sum: number;
  files: File[];
}

/** Team membership. */
export interface Membership {
  $id: string;
  userId: string;
  teamId: string;
  name: string;
  email: string;
  invited: number;
  joined: number;
  confirm: boolean;
  roles: string[];
}

/** Paginated list of memberships. */
export interface MembershipList {
  sum: number;
  memberships: Membership[];
}

/** Team. */
export interface Team {
  $id: string;
  name: string;
  dateCreated: number;
  sum: number;
}

/** Paginated list of teams. */
export interface TeamList {
  sum: number;
  teams: Team[];
}

/** Continent entry. */
export interface Continent {
  name: string;
  code: string;
}

/** List of continents. */
export interface ContinentList {
  sum: number;
  continents: Continent[];
}

/** Country entry. */
export interface Country {
  name: string;
  code: string;
}

/** List of countries. */
export interface CountryList {
  sum: number;
  countries: Country[];
}

/** Phone code entry. */
export interface Phone {
  code: string;
  countryCode: string;
  countryName: string;
}

/** List of phone codes. */
export interface PhoneList {
  sum: number;
  phones: Phone[];
}

/** Currency entry. */
export interface Currency {
  symbol: string;
  name: string;
  symbolNative: string;
  decimalDigits: number;
  rounding: number;
  code: string;
  namePlural: string;
}

/** List of currencies. */
export interface CurrencyList {
  sum: number;
  currencies: Currency[];
}

/** Language entry. */
export interface Language {
  name: string;
  code: string;
  nativeName: string;
}

/** List of languages. */
export interface LanguageList {
  sum: number;
  languages: Language[];
}

/** Geolocation information about the caller. */
export interface Locale {
  ip: string;
  countryCode: string;
  country: string;
  continentCode: string;
  continent: string;
  eu: boolean;
  currency: string;
}

/** Error payload returned by Appwrite. */
export interface ErrorResponse {
  message: string;
  code: string;
  version: string;
}

/** Request body for `POST /account`. */
export interface AccountCreateBody {
  email: string;
  password: string;
  name?: string;
}

/** Request body for `PATCH /account/email`. */
export interface AccountUpdateEmailBody {
  email: string;
  password: string;
}

/** Request body for `PATCH /account/name`. */
export interface AccountUpdateNameBody {
  name: string;
}

/** Request body for `PATCH /account/password`. */
export interface AccountUpdatePasswordBody {
  password: string;
  oldPassword?: string;
}

/** Request body for `PATCH /account/prefs`. */
export interface AccountUpdatePrefsBody {
  prefs: JsonObject;
}

/** Request body for `POST /account/recovery`. */
export interface AccountCreateRecoveryBody {
  email: string;
  url: string;
}

/** Request body for `PUT /account/recovery`. */
export interface AccountUpdateRecoveryBody {
  userId: string;
  secret: string;
  password: string;
  passwordAgain: string;
}

/** Request body for `POST /account/sessions`. */
export interface AccountCreateSessionBody {
  email: string;
  password: string;
}

/** Request body for `POST /account/verification` and `PUT /account/verification`. */
export interface AccountCreateVerificationBody {
  url: string;
}

/** Request body for `PUT /account/verification`. */
export interface AccountUpdateVerificationBody {
  userId: string;
  secret: string;
}

/** Request body for `POST /database/collections/{collectionId}/documents`. */
export interface DatabaseCreateDocumentBody {
  data: JsonObject;
  read?: string[];
  write?: string[];
  parentDocument?: string;
  parentProperty?: string;
  parentPropertyType?: string;
}

/** Request body for `PATCH /database/collections/{collectionId}/documents/{documentId}`. */
export interface DatabaseUpdateDocumentBody {
  data: JsonObject;
  read?: string[];
  write?: string[];
}

/** Request body for `POST /functions/{functionId}/executions`. */
export interface FunctionsCreateExecutionBody {
  data?: string;
}

/** Request body for `POST /storage/files` (multipart upload). */
export interface StorageCreateFileBody {
  file: Blob | string;
  read?: string[];
  write?: string[];
}

/** Request body for `PUT /storage/files/{fileId}`. */
export interface StorageUpdateFileBody {
  read: string[];
  write: string[];
}

/** Request body for `POST /teams`. */
export interface TeamsCreateBody {
  name: string;
  roles?: string[];
}

/** Request body for `PUT /teams/{teamId}`. */
export interface TeamsUpdateBody {
  name: string;
}

/** Request body for `POST /teams/{teamId}/memberships`. */
export interface TeamsCreateMembershipBody {
  email: string;
  roles: string[];
  url: string;
  name?: string;
}

/** Request body for `PATCH /teams/{teamId}/memberships/{membershipId}`. */
export interface TeamsUpdateMembershipRolesBody {
  roles: string[];
}

/** Request body for `PATCH /teams/{teamId}/memberships/{membershipId}/status`. */
export interface TeamsUpdateMembershipStatusBody {
  userId: string;
  secret: string;
}
