/**
 * Public TypeScript types for the Google Tag Manager API v1 SDK.
 *
 * Everything here is a type-only declaration: it is erased at build time and
 * therefore costs zero bytes in the shipped bundle.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Structural JSON object used for entities that carry free-form fields. */
export type JsonObject = Record<string, unknown>;

/** Query parameters shared by every Google API v1 operation. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as a Bearer header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Represents a Google Tag Manager Account. */
export interface Account extends JsonObject {
  accountId?: string;
  fingerprint?: string;
  name?: string;
  shareData?: boolean;
}

/** Defines the Google Tag Manager Account access permissions. */
export interface AccountAccess extends JsonObject {
  permission?: string[];
}

/** Represents a predicate. */
export interface Condition extends JsonObject {
  parameter?: Parameter[];
  type?: string;
}

/** Represents a Google Tag Manager Container. */
export interface Container extends JsonObject {
  accountId?: string;
  containerId?: string;
  domainName?: string[];
  enabledBuiltInVariable?: string[];
  fingerprint?: string;
  name?: string;
  notes?: string;
  publicId?: string;
  timeZoneCountryId?: string;
  timeZoneId?: string;
  usageContext?: string[];
}

/** Defines the Google Tag Manager Container access permissions. */
export interface ContainerAccess extends JsonObject {
  containerId?: string;
  permission?: string[];
}

/** Represents a Google Tag Manager Container Version. */
export interface ContainerVersion extends JsonObject {
  accountId?: string;
  container?: Container;
  containerId?: string;
  containerVersionId?: string;
  deleted?: boolean;
  fingerprint?: string;
  folder?: Folder[];
  name?: string;
  notes?: string;
  tag?: Tag[];
  trigger?: Trigger[];
  variable?: Variable[];
}

/** Represents a Google Tag Manager Container Version Header. */
export interface ContainerVersionHeader extends JsonObject {
  accountId?: string;
  containerId?: string;
  containerVersionId?: string;
  deleted?: boolean;
  name?: string;
  numTags?: string;
  numTriggers?: string;
  numVariables?: string;
}

/** Options for new container versions. */
export interface CreateContainerVersionRequestVersionOptions extends JsonObject {
  name?: string;
  notes?: string;
  quickPreview?: boolean;
}

/** Create container versions response. */
export interface CreateContainerVersionResponse extends JsonObject {
  compilerError?: boolean;
  containerVersion?: ContainerVersion;
}

/** Represents a Google Tag Manager Environment. */
export interface Environment extends JsonObject {
  accountId?: string;
  authorizationCode?: string;
  authorizationTimestampMs?: string;
  containerId?: string;
  containerVersionId?: string;
  description?: string;
  enableDebug?: boolean;
  environmentId?: string;
  fingerprint?: string;
  name?: string;
  type?: "user" | "live" | "latest" | "draft";
  url?: string;
}

/** Represents a Google Tag Manager Folder. */
export interface Folder extends JsonObject {
  accountId?: string;
  containerId?: string;
  fingerprint?: string;
  folderId?: string;
  name?: string;
}

/** Represents a Google Tag Manager Folder's contents. */
export interface FolderEntities extends JsonObject {
  tag?: Tag[];
  trigger?: Trigger[];
  variable?: Variable[];
}

/** List AccountUsers Response. */
export interface ListAccountUsersResponse extends JsonObject {
  userAccess?: UserAccess[];
}

/** List Accounts Response. */
export interface ListAccountsResponse extends JsonObject {
  accounts?: Account[];
}

/** List container versions response. */
export interface ListContainerVersionsResponse extends JsonObject {
  containerVersion?: ContainerVersion[];
  containerVersionHeader?: ContainerVersionHeader[];
}

/** List Containers Response. */
export interface ListContainersResponse extends JsonObject {
  containers?: Container[];
}

/** List Environments Response. */
export interface ListEnvironmentsResponse extends JsonObject {
  environments?: Environment[];
}

/** List Folders Response. */
export interface ListFoldersResponse extends JsonObject {
  folders?: Folder[];
}

/** List Tags Response. */
export interface ListTagsResponse extends JsonObject {
  tags?: Tag[];
}

/** List triggers response. */
export interface ListTriggersResponse extends JsonObject {
  triggers?: Trigger[];
}

/** List Variables Response. */
export interface ListVariablesResponse extends JsonObject {
  variables?: Variable[];
}

/** Represents a Google Tag Manager Parameter. */
export interface Parameter extends JsonObject {
  key?: string;
  list?: Parameter[];
  map?: Parameter[];
  type?: string;
  value?: string;
}

/** Publish container version response. */
export interface PublishContainerVersionResponse extends JsonObject {
  compilerError?: boolean;
  containerVersion?: ContainerVersion;
}

export interface SetupTag extends JsonObject {
  stopOnSetupFailure?: boolean;
  tagName?: string;
}

/** Represents a Google Tag Manager Tag. */
export interface Tag extends JsonObject {
  accountId?: string;
  blockingTriggerId?: string[];
  containerId?: string;
  fingerprint?: string;
  firingTriggerId?: string[];
  liveOnly?: boolean;
  name?: string;
  notes?: string;
  parameter?: Parameter[];
  parentFolderId?: string;
  paused?: boolean;
  priority?: Parameter;
  scheduleEndMs?: string;
  scheduleStartMs?: string;
  setupTag?: SetupTag[];
  tagFiringOption?: "unlimited" | "oncePerEvent" | "oncePerLoad";
  tagId?: string;
  teardownTag?: TeardownTag[];
  type?: string;
}

export interface TeardownTag extends JsonObject {
  stopTeardownOnFailure?: boolean;
  tagName?: string;
}

/** Represents a Google Tag Manager Trigger. */
export interface Trigger extends JsonObject {
  accountId?: string;
  autoEventFilter?: Condition[];
  checkValidation?: Parameter;
  containerId?: string;
  customEventFilter?: Condition[];
  eventName?: Parameter;
  filter?: Condition[];
  fingerprint?: string;
  interval?: Parameter;
  limit?: Parameter;
  name?: string;
  parameter?: Parameter[];
  parentFolderId?: string;
  selector?: Parameter;
  triggerId?: string;
  type?: string;
  uniqueTriggerId?: Parameter;
  visibilitySelector?: Parameter;
  visiblePercentageMax?: Parameter;
  visiblePercentageMin?: Parameter;
  waitForTags?: Parameter;
  waitForTagsTimeout?: Parameter;
}

/** Represents a user's permissions to an account and its container. */
export interface UserAccess extends JsonObject {
  accountAccess?: AccountAccess;
  accountId?: string;
  containerAccess?: ContainerAccess[];
  emailAddress?: string;
  permissionId?: string;
}

/** Represents a Google Tag Manager Variable. */
export interface Variable extends JsonObject {
  accountId?: string;
  containerId?: string;
  disablingTriggerId?: string[];
  enablingTriggerId?: string[];
  fingerprint?: string;
  name?: string;
  notes?: string;
  parameter?: Parameter[];
  parentFolderId?: string;
  scheduleEndMs?: string;
  scheduleStartMs?: string;
  type?: string;
  variableId?: string;
}
