/**
 * TypeScript types mirroring the Google Cloud Storage JSON API v1beta2
 * schemas declared in
 * `specs/valid/apisguru-apis-googleapis.com-storage-v1beta2-openapi.json`.
 */

/** An access-control entry on a bucket. */
export interface BucketAccessControl {
  bucket?: string;
  domain?: string;
  email?: string;
  entity?: string;
  entityId?: string;
  etag?: string;
  id?: string;
  kind?: string;
  role?: string;
  selfLink?: string;
}

/** An access-control list for a bucket. */
export interface BucketAccessControls {
  items?: BucketAccessControl[];
  kind?: string;
}

/** Cross-Origin Resource Sharing configuration of a bucket. */
export interface BucketCors {
  maxAgeSeconds?: number;
  method?: string[];
  origin?: string[];
  responseHeader?: string[];
}

/** The action a lifecycle rule performs. */
export interface BucketLifecycleRuleAction {
  type?: string;
}

/** The condition(s) under which a lifecycle rule action runs. */
export interface BucketLifecycleRuleCondition {
  age?: number;
  createdBefore?: string;
  isLive?: boolean;
  numNewerVersions?: number;
}

/** A single lifecycle management rule. */
export interface BucketLifecycleRule {
  action?: BucketLifecycleRuleAction;
  condition?: BucketLifecycleRuleCondition;
}

/** Lifecycle configuration of a bucket. */
export interface BucketLifecycle {
  rule?: BucketLifecycleRule[];
}

/** Logging configuration of a bucket. */
export interface BucketLogging {
  logBucket?: string;
  logObjectPrefix?: string;
}

/** Owner of a bucket. */
export interface BucketOwner {
  entity?: string;
  entityId?: string;
}

/** Versioning configuration of a bucket. */
export interface BucketVersioning {
  enabled?: boolean;
}

/** Website configuration of a bucket. */
export interface BucketWebsite {
  mainPageSuffix?: string;
  notFoundPage?: string;
}

/** A bucket. */
export interface Bucket {
  acl?: BucketAccessControl[];
  cors?: BucketCors[];
  defaultObjectAcl?: ObjectAccessControl[];
  etag?: string;
  id?: string;
  kind?: string;
  lifecycle?: BucketLifecycle;
  location?: string;
  logging?: BucketLogging;
  metageneration?: string;
  name?: string;
  owner?: BucketOwner;
  selfLink?: string;
  storageClass?: string;
  timeCreated?: string;
  versioning?: BucketVersioning;
  website?: BucketWebsite;
}

/** A list of buckets. */
export interface Buckets {
  items?: Bucket[];
  kind?: string;
  nextPageToken?: string;
}

/** A notification channel used to watch for resource changes. */
export interface Channel {
  address?: string;
  expiration?: string;
  id?: string;
  kind?: string;
  params?: Record<string, string>;
  payload?: boolean;
  resourceId?: string;
  resourceUri?: string;
  token?: string;
  type?: string;
}

/** Preconditions applied to a single compose source object. */
export interface ComposeRequestSourceObjectPreconditions {
  ifGenerationMatch?: string;
}

/** One source object of a compose request. */
export interface ComposeRequestSourceObject {
  generation?: string;
  name?: string;
  objectPreconditions?: ComposeRequestSourceObjectPreconditions;
}

/** A compose request. */
export interface ComposeRequest {
  destination?: StorageObject;
  kind?: string;
  sourceObjects?: ComposeRequestSourceObject[];
}

/** Owner of an object. */
export interface StorageObjectOwner {
  entity?: string;
  entityId?: string;
}

/** An object stored in a bucket. */
export interface StorageObject {
  acl?: ObjectAccessControl[];
  bucket?: string;
  cacheControl?: string;
  componentCount?: number;
  contentDisposition?: string;
  contentEncoding?: string;
  contentLanguage?: string;
  contentType?: string;
  crc32c?: string;
  etag?: string;
  generation?: string;
  id?: string;
  kind?: string;
  md5Hash?: string;
  mediaLink?: string;
  metadata?: Record<string, string>;
  metageneration?: string;
  name?: string;
  owner?: StorageObjectOwner;
  selfLink?: string;
  size?: string;
  storageClass?: string;
  timeDeleted?: string;
  updated?: string;
}

/** An access-control entry on an object. */
export interface ObjectAccessControl {
  bucket?: string;
  domain?: string;
  email?: string;
  entity?: string;
  entityId?: string;
  etag?: string;
  generation?: string;
  id?: string;
  kind?: string;
  object?: string;
  role?: string;
  selfLink?: string;
}

/** An access-control list for an object. */
export interface ObjectAccessControls {
  items?: unknown[];
  kind?: string;
}

/** A list of objects. */
export interface Objects {
  items?: StorageObject[];
  kind?: string;
  nextPageToken?: string;
  prefixes?: string[];
}

/** Set of properties to return: full or noAcl. */
export type Projection = "full" | "noAcl";

/** Query parameters shared by every operation of the API. */
export interface StandardQuery {
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** Metageneration preconditions accepted by bucket metadata operations. */
export interface BucketMetadataConditions {
  ifMetagenerationMatch?: string;
  ifMetagenerationNotMatch?: string;
}

/** Generation preconditions accepted by object metadata operations. */
export interface ObjectConditions {
  generation?: string;
  ifGenerationMatch?: string;
  ifGenerationNotMatch?: string;
  ifMetagenerationMatch?: string;
  ifMetagenerationNotMatch?: string;
}

/** Paging and projection options for list operations. */
export interface ListOptions {
  maxResults?: number;
  pageToken?: string;
  projection?: Projection;
}

/** List options for objects, including prefix filters and version listing. */
export interface ObjectListOptions extends ListOptions {
  delimiter?: string;
  prefix?: string;
  versions?: boolean;
}

/** Source-side preconditions accepted by the copy operation. */
export interface CopySourceConditions {
  ifSourceGenerationMatch?: string;
  ifSourceGenerationNotMatch?: string;
  ifSourceMetagenerationMatch?: string;
  ifSourceMetagenerationNotMatch?: string;
  sourceGeneration?: string;
}
