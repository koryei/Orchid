/**
 * Zero-dependency TypeScript SDK for Amazon Cloud Directory (2017-01-11).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON request against the Cloud
 * Directory data-plane endpoint; the directory ARN travels in the
 * `x-amz-data-partition` header.
 */
import type { TokenProvider } from "./auth";
import { appendQuery, type QueryValue } from "./query";
import { RETRYABLE_STATUS, isAborted, retryDelayMs, sleep } from "./retry";
import { resolveUrl, splitPathFragment } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Consistency level accepted by read operations. */
export type ConsistencyLevel = "SERIALIZABLE" | "EVENTUAL";

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Options for operations that target a directory. */
export interface DirectoryRequestOptions extends RequestOptions {
  directoryArn: string;
}

/** Options for read operations that accept a consistency level. */
export interface ConsistencyRequestOptions extends RequestOptions {
  consistencyLevel?: ConsistencyLevel;
}

/** Options for directory-scoped read operations. */
export interface DirectoryConsistencyRequestOptions extends DirectoryRequestOptions {
  consistencyLevel?: ConsistencyLevel;
}

/** Configuration for {@link CloudDirectoryClient}. */
export interface CloudDirectoryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  tokenProvider?: TokenProvider;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudDirectoryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudDirectoryApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://clouddirectory.${DEFAULT_REGION}.amazonaws.com`;
export const API_PREFIX = "/amazonclouddirectory/2017-01-11";
export const DATA_PARTITION_HEADER = "x-amz-data-partition";
export const CONSISTENCY_HEADER = "x-amz-consistency-level";
export const DEFAULT_RETRY_BASE_DELAY_MS = 50;

/** Amazon Resource Name. */
export type Arn = string;
/** Name of a facet. */
export type FacetName = string;
/** Name of an attribute. */
export type AttributeName = string;
/** Opaque object identifier issued by Cloud Directory. */
export type ObjectIdentifier = string;
/** Name of a typed link facet. */
export type TypedLinkName = string;
/** Opaque pagination token. */
export type NextToken = string;

/** Reference that identifies an object. */
export interface ObjectReference {
  Selector?: string;
}

/** A facet identified by schema ARN and facet name. */
export interface SchemaFacet {
  SchemaArn?: Arn;
  FacetName?: FacetName;
}

/** A typed attribute value; exactly one member is populated. */
export interface TypedAttributeValue {
  StringValue?: string;
  BinaryValue?: string;
  BooleanValue?: boolean;
  NumberValue?: string;
  DatetimeValue?: string;
}

/** Fully qualified attribute key. */
export interface AttributeKey {
  SchemaArn: Arn;
  FacetName: FacetName;
  Name: AttributeName;
}

/** An attribute key paired with its value. */
export interface AttributeKeyAndValue {
  Key: AttributeKey;
  Value: TypedAttributeValue;
}

/** A typed link attribute name paired with its value. */
export interface AttributeNameAndValue {
  AttributeName: AttributeName;
  Value: TypedAttributeValue;
}

/** Identifies a typed link facet. */
export interface TypedLinkSchemaAndFacetName {
  SchemaArn: Arn;
  TypedLinkName: TypedLinkName;
}

/** Uniquely identifies a typed link. */
export interface TypedLinkSpecifier {
  TypedLinkFacet: TypedLinkSchemaAndFacetName;
  SourceObjectReference: ObjectReference;
  TargetObjectReference: ObjectReference;
  IdentityAttributeValues: AttributeNameAndValue[];
}

/** A key-value tag. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Definition of a typed link facet. */
export interface TypedLinkFacet {
  Name: TypedLinkName;
  Attributes: JsonObject[];
  IdentityAttributeOrder: AttributeName[];
}

/**
 * One row per OpenAPI operation: operation id, HTTP method and path suffix
 * (relative to {@link API_PREFIX}).
 */
const OPERATIONS = [
  ["AddFacetToObject", "PUT", "/object/facets#x-amz-data-partition"],
  ["ApplySchema", "PUT", "/schema/apply#x-amz-data-partition"],
  ["AttachObject", "PUT", "/object/attach#x-amz-data-partition"],
  ["AttachPolicy", "PUT", "/policy/attach#x-amz-data-partition"],
  ["AttachToIndex", "PUT", "/index/attach#x-amz-data-partition"],
  ["AttachTypedLink", "PUT", "/typedlink/attach#x-amz-data-partition"],
  ["BatchRead", "POST", "/batchread#x-amz-data-partition"],
  ["BatchWrite", "PUT", "/batchwrite#x-amz-data-partition"],
  ["CreateDirectory", "PUT", "/directory/create#x-amz-data-partition"],
  ["CreateFacet", "PUT", "/facet/create#x-amz-data-partition"],
  ["CreateIndex", "PUT", "/index#x-amz-data-partition"],
  ["CreateObject", "PUT", "/object#x-amz-data-partition"],
  ["CreateSchema", "PUT", "/schema/create"],
  ["CreateTypedLinkFacet", "PUT", "/typedlink/facet/create#x-amz-data-partition"],
  ["DeleteDirectory", "PUT", "/directory#x-amz-data-partition"],
  ["DeleteFacet", "PUT", "/facet/delete#x-amz-data-partition"],
  ["DeleteObject", "PUT", "/object/delete#x-amz-data-partition"],
  ["DeleteSchema", "PUT", "/schema#x-amz-data-partition"],
  ["DeleteTypedLinkFacet", "PUT", "/typedlink/facet/delete#x-amz-data-partition"],
  ["DetachFromIndex", "PUT", "/index/detach#x-amz-data-partition"],
  ["DetachObject", "PUT", "/object/detach#x-amz-data-partition"],
  ["DetachPolicy", "PUT", "/policy/detach#x-amz-data-partition"],
  ["DetachTypedLink", "PUT", "/typedlink/detach#x-amz-data-partition"],
  ["DisableDirectory", "PUT", "/directory/disable#x-amz-data-partition"],
  ["EnableDirectory", "PUT", "/directory/enable#x-amz-data-partition"],
  ["GetAppliedSchemaVersion", "POST", "/schema/getappliedschema"],
  ["GetDirectory", "POST", "/directory/get#x-amz-data-partition"],
  ["GetFacet", "POST", "/facet#x-amz-data-partition"],
  ["UpdateFacet", "PUT", "/facet#x-amz-data-partition"],
  ["GetLinkAttributes", "POST", "/typedlink/attributes/get#x-amz-data-partition"],
  ["GetObjectAttributes", "POST", "/object/attributes/get#x-amz-data-partition"],
  ["GetObjectInformation", "POST", "/object/information#x-amz-data-partition"],
  ["GetSchemaAsJson", "POST", "/schema/json#x-amz-data-partition"],
  ["PutSchemaFromJson", "PUT", "/schema/json#x-amz-data-partition"],
  ["GetTypedLinkFacetInformation", "POST", "/typedlink/facet/get#x-amz-data-partition"],
  ["ListAppliedSchemaArns", "POST", "/schema/applied"],
  ["ListAttachedIndices", "POST", "/object/indices#x-amz-data-partition"],
  ["ListDevelopmentSchemaArns", "POST", "/schema/development"],
  ["ListDirectories", "POST", "/directory/list"],
  ["ListFacetAttributes", "POST", "/facet/attributes#x-amz-data-partition"],
  ["ListFacetNames", "POST", "/facet/list#x-amz-data-partition"],
  ["ListIncomingTypedLinks", "POST", "/typedlink/incoming#x-amz-data-partition"],
  ["ListIndex", "POST", "/index/targets#x-amz-data-partition"],
  ["ListManagedSchemaArns", "POST", "/schema/managed"],
  ["ListObjectAttributes", "POST", "/object/attributes#x-amz-data-partition"],
  ["ListObjectChildren", "POST", "/object/children#x-amz-data-partition"],
  ["ListObjectParentPaths", "POST", "/object/parentpaths#x-amz-data-partition"],
  ["ListObjectParents", "POST", "/object/parent#x-amz-data-partition"],
  ["ListObjectPolicies", "POST", "/object/policy#x-amz-data-partition"],
  ["ListOutgoingTypedLinks", "POST", "/typedlink/outgoing#x-amz-data-partition"],
  ["ListPolicyAttachments", "POST", "/policy/attachment#x-amz-data-partition"],
  ["ListPublishedSchemaArns", "POST", "/schema/published"],
  ["ListTagsForResource", "POST", "/tags"],
  ["ListTypedLinkFacetAttributes", "POST", "/typedlink/facet/attributes#x-amz-data-partition"],
  ["ListTypedLinkFacetNames", "POST", "/typedlink/facet/list#x-amz-data-partition"],
  ["LookupPolicy", "POST", "/policy/lookup#x-amz-data-partition"],
  ["PublishSchema", "PUT", "/schema/publish#x-amz-data-partition"],
  ["RemoveFacetFromObject", "PUT", "/object/facets/delete#x-amz-data-partition"],
  ["TagResource", "PUT", "/tags/add"],
  ["UntagResource", "PUT", "/tags/remove"],
  ["UpdateLinkAttributes", "POST", "/typedlink/attributes/update#x-amz-data-partition"],
  ["UpdateObjectAttributes", "PUT", "/object/update#x-amz-data-partition"],
  ["UpdateSchema", "PUT", "/schema/update#x-amz-data-partition"],
  ["UpdateTypedLinkFacet", "PUT", "/typedlink/facet#x-amz-data-partition"],
  ["UpgradeAppliedSchema", "PUT", "/schema/upgradeapplied"],
  ["UpgradePublishedSchema", "PUT", "/schema/upgradepublished"],
] as const;

/** Identifier of an OpenAPI operation supported by this SDK. */
export type OperationId = (typeof OPERATIONS)[number][0];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(
  ([operationId, method, path]) => ({ method, path: `${API_PREFIX}${path}`, operationId })
);

/** Request body shape of every operation. */
export interface CloudDirectoryRequests {
  AddFacetToObject: {
    SchemaFacet: SchemaFacet;
    ObjectAttributeList?: AttributeKeyAndValue[];
    ObjectReference: ObjectReference;
  };
  ApplySchema: { PublishedSchemaArn: Arn };
  AttachObject: {
    ParentReference: ObjectReference;
    ChildReference: ObjectReference;
    LinkName: string;
  };
  AttachPolicy: { PolicyReference: ObjectReference; ObjectReference: ObjectReference };
  AttachToIndex: { IndexReference: ObjectReference; TargetReference: ObjectReference };
  AttachTypedLink: {
    SourceObjectReference: ObjectReference;
    TargetObjectReference: ObjectReference;
    TypedLinkFacet: TypedLinkSchemaAndFacetName;
    Attributes: AttributeNameAndValue[];
  };
  BatchRead: { Operations: JsonObject[] };
  BatchWrite: { Operations: JsonObject[] };
  CreateDirectory: { Name: string };
  CreateFacet: {
    Name: FacetName;
    Attributes?: JsonObject[];
    ObjectType?: string;
    FacetStyle?: string;
  };
  CreateIndex: {
    OrderedIndexedAttributeList: AttributeKey[];
    IsUnique: boolean;
    ParentReference?: ObjectReference;
    LinkName?: string;
  };
  CreateObject: {
    SchemaFacets: SchemaFacet[];
    ObjectAttributeList?: AttributeKeyAndValue[];
    ParentReference?: ObjectReference;
    LinkName?: string;
  };
  CreateSchema: { Name: string };
  CreateTypedLinkFacet: { Facet: TypedLinkFacet };
  DeleteDirectory: JsonObject;
  DeleteFacet: { Name: FacetName };
  DeleteObject: { ObjectReference: ObjectReference };
  DeleteSchema: JsonObject;
  DeleteTypedLinkFacet: { Name: TypedLinkName };
  DetachFromIndex: { IndexReference: ObjectReference; TargetReference: ObjectReference };
  DetachObject: { ParentReference: ObjectReference; LinkName: string };
  DetachPolicy: { PolicyReference: ObjectReference; ObjectReference: ObjectReference };
  DetachTypedLink: { TypedLinkSpecifier: TypedLinkSpecifier };
  DisableDirectory: JsonObject;
  EnableDirectory: JsonObject;
  GetAppliedSchemaVersion: { SchemaArn: Arn };
  GetDirectory: JsonObject;
  GetFacet: { Name: FacetName };
  UpdateFacet: { Name: FacetName; AttributeUpdates?: JsonObject[]; ObjectType?: string };
  GetLinkAttributes: {
    TypedLinkSpecifier: TypedLinkSpecifier;
    AttributeNames: AttributeName[];
    ConsistencyLevel?: ConsistencyLevel;
  };
  GetObjectAttributes: {
    ObjectReference: ObjectReference;
    SchemaFacet: SchemaFacet;
    AttributeNames: AttributeName[];
  };
  GetObjectInformation: { ObjectReference: ObjectReference };
  GetSchemaAsJson: JsonObject;
  PutSchemaFromJson: { Document: string };
  GetTypedLinkFacetInformation: { Name: TypedLinkName };
  ListAppliedSchemaArns: {
    DirectoryArn: Arn;
    SchemaArn?: Arn;
    NextToken?: NextToken;
    MaxResults?: number;
  };
  ListAttachedIndices: {
    TargetReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
  };
  ListDevelopmentSchemaArns: { NextToken?: NextToken; MaxResults?: number };
  ListDirectories: { NextToken?: NextToken; MaxResults?: number; state?: string };
  ListFacetAttributes: { Name: FacetName; NextToken?: NextToken; MaxResults?: number };
  ListFacetNames: { NextToken?: NextToken; MaxResults?: number };
  ListIncomingTypedLinks: {
    ObjectReference: ObjectReference;
    FilterAttributeRanges?: JsonObject[];
    FilterTypedLink?: TypedLinkSchemaAndFacetName;
    NextToken?: NextToken;
    MaxResults?: number;
    ConsistencyLevel?: ConsistencyLevel;
  };
  ListIndex: {
    RangesOnIndexedValues?: JsonObject[];
    IndexReference: ObjectReference;
    MaxResults?: number;
    NextToken?: NextToken;
  };
  ListManagedSchemaArns: { SchemaArn?: Arn; NextToken?: NextToken; MaxResults?: number };
  ListObjectAttributes: {
    ObjectReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
    FacetFilter?: SchemaFacet;
  };
  ListObjectChildren: {
    ObjectReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
  };
  ListObjectParentPaths: {
    ObjectReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
  };
  ListObjectParents: {
    ObjectReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
    IncludeAllLinksToEachParent?: boolean;
  };
  ListObjectPolicies: {
    ObjectReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
  };
  ListOutgoingTypedLinks: {
    ObjectReference: ObjectReference;
    FilterAttributeRanges?: JsonObject[];
    FilterTypedLink?: TypedLinkSchemaAndFacetName;
    NextToken?: NextToken;
    MaxResults?: number;
    ConsistencyLevel?: ConsistencyLevel;
  };
  ListPolicyAttachments: {
    PolicyReference: ObjectReference;
    NextToken?: NextToken;
    MaxResults?: number;
  };
  ListPublishedSchemaArns: { SchemaArn?: Arn; NextToken?: NextToken; MaxResults?: number };
  ListTagsForResource: { ResourceArn: Arn; NextToken?: NextToken; MaxResults?: number };
  ListTypedLinkFacetAttributes: { Name: TypedLinkName; NextToken?: NextToken; MaxResults?: number };
  ListTypedLinkFacetNames: { NextToken?: NextToken; MaxResults?: number };
  LookupPolicy: { ObjectReference: ObjectReference; NextToken?: NextToken; MaxResults?: number };
  PublishSchema: { Version: string; MinorVersion?: string; Name?: string };
  RemoveFacetFromObject: { SchemaFacet: SchemaFacet; ObjectReference: ObjectReference };
  TagResource: { ResourceArn: Arn; Tags: Tag[] };
  UntagResource: { ResourceArn: Arn; TagKeys: string[] };
  UpdateLinkAttributes: { TypedLinkSpecifier: TypedLinkSpecifier; AttributeUpdates: JsonObject[] };
  UpdateObjectAttributes: { ObjectReference: ObjectReference; AttributeUpdates: JsonObject[] };
  UpdateSchema: { Name: string };
  UpdateTypedLinkFacet: {
    Name: TypedLinkName;
    AttributeUpdates: JsonObject[];
    IdentityAttributeOrder: AttributeName[];
  };
  UpgradeAppliedSchema: { PublishedSchemaArn: Arn; DirectoryArn: Arn; DryRun?: boolean };
  UpgradePublishedSchema: {
    DevelopmentSchemaArn: Arn;
    PublishedSchemaArn: Arn;
    MinorVersion: string;
    DryRun?: boolean;
  };
}

/** Response body shape of every operation. */
export interface CloudDirectoryResponses {
  ApplySchema: { AppliedSchemaArn?: Arn; DirectoryArn?: Arn };
  AttachObject: { AttachedObjectIdentifier?: ObjectIdentifier };
  AttachToIndex: { AttachedObjectIdentifier?: ObjectIdentifier };
  AttachTypedLink: { TypedLinkSpecifier?: TypedLinkSpecifier };
  CreateDirectory: {
    DirectoryArn?: Arn;
    Name?: string;
    ObjectIdentifier?: ObjectIdentifier;
    AppliedSchemaArn?: Arn;
  };
  CreateIndex: { ObjectIdentifier?: ObjectIdentifier };
  CreateObject: { ObjectIdentifier?: ObjectIdentifier };
  CreateSchema: { SchemaArn?: Arn };
  CreateTypedLinkFacet: JsonObject;
  DeleteDirectory: { DirectoryArn?: Arn };
  DeleteObject: JsonObject;
  DeleteSchema: { SchemaArn?: Arn };
  DisableDirectory: { DirectoryArn?: Arn };
  EnableDirectory: { DirectoryArn?: Arn };
  GetAppliedSchemaVersion: { AppliedSchemaArn?: Arn };
  GetDirectory: { Directory?: JsonObject };
  GetFacet: { Facet?: JsonObject };
  GetLinkAttributes: { Attributes?: AttributeNameAndValue[] };
  GetObjectAttributes: { Attributes?: AttributeKeyAndValue[] };
  GetObjectInformation: { ObjectIdentifier?: ObjectIdentifier; SchemaFacets?: SchemaFacet[] };
  GetSchemaAsJson: { Name?: string; Document?: string };
  PutSchemaFromJson: { Arn?: Arn };
  GetTypedLinkFacetInformation: { IdentityAttributeOrder?: AttributeName[] };
  ListAppliedSchemaArns: { SchemaArns?: Arn[]; NextToken?: NextToken };
  ListAttachedIndices: { IndexAttachments?: JsonObject[]; NextToken?: NextToken };
  ListDevelopmentSchemaArns: { SchemaArns?: Arn[]; NextToken?: NextToken };
  ListDirectories: { Directories?: JsonObject[]; NextToken?: NextToken };
  ListFacetAttributes: { Attributes?: JsonObject[]; NextToken?: NextToken };
  ListFacetNames: { FacetNames?: FacetName[]; NextToken?: NextToken };
  ListIncomingTypedLinks: { LinkSpecifiers?: TypedLinkSpecifier[]; NextToken?: NextToken };
  ListIndex: { IndexAttachments?: JsonObject[]; NextToken?: NextToken };
  ListManagedSchemaArns: { SchemaArns?: Arn[]; NextToken?: NextToken };
  ListObjectAttributes: { Attributes?: AttributeKeyAndValue[]; NextToken?: NextToken };
  ListObjectChildren: { Children?: Record<string, ObjectIdentifier>; NextToken?: NextToken };
  ListObjectParentPaths: { PathToObjectIdentifiersList?: JsonObject[]; NextToken?: NextToken };
  ListObjectParents: { Parents?: Record<string, ObjectIdentifier>; NextToken?: NextToken };
  ListObjectPolicies: { AttachedPolicyIds?: ObjectIdentifier[]; NextToken?: NextToken };
  ListOutgoingTypedLinks: { TypedLinkSpecifiers?: TypedLinkSpecifier[]; NextToken?: NextToken };
  ListPolicyAttachments: { ObjectIdentifiers?: ObjectIdentifier[]; NextToken?: NextToken };
  ListPublishedSchemaArns: { SchemaArns?: Arn[]; NextToken?: NextToken };
  ListTagsForResource: { Tags?: Tag[]; NextToken?: NextToken };
  ListTypedLinkFacetAttributes: { Attributes?: JsonObject[]; NextToken?: NextToken };
  ListTypedLinkFacetNames: { FacetNames?: TypedLinkName[]; NextToken?: NextToken };
  LookupPolicy: { PolicyToPathList?: JsonObject[]; NextToken?: NextToken };
  PublishSchema: { PublishedSchemaArn?: Arn };
  UpdateFacet: JsonObject;
  UpdateObjectAttributes: { ObjectIdentifier?: ObjectIdentifier };
  UpdateSchema: { SchemaArn?: Arn };
  UpgradeAppliedSchema: { UpgradedSchemaArn?: Arn; DirectoryArn?: Arn };
  UpgradePublishedSchema: { UpgradedSchemaArn?: Arn };
}

/** Resolves the response type of an operation, falling back to a JSON object. */
export type OperationResponse<O extends OperationId> = O extends keyof CloudDirectoryResponses
  ? CloudDirectoryResponses[O]
  : JsonObject;

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Collects pagination fields from a request body for query-string mirroring. */
function paginationParams(body: JsonObject): Record<string, QueryValue> {
  const params: Record<string, QueryValue> = {};
  const maxResults = body["MaxResults"];
  if (typeof maxResults === "number" || typeof maxResults === "string") {
    params["MaxResults"] = maxResults;
  }
  const nextToken = body["NextToken"];
  if (typeof nextToken === "string") {
    params["NextToken"] = nextToken;
  }
  return params;
}

/**
 * Client for Amazon Cloud Directory.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, pagination
 * query forwarding and directory headers) live in one place so each endpoint
 * method stays a thin, typed wrapper.
 */
export class CloudDirectoryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryBaseDelayMs: number;
  private readonly tokenProvider: TokenProvider | undefined;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudDirectoryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://clouddirectory.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryBaseDelayMs = config.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
    this.tokenProvider = config.tokenProvider;
    this.signal = config.signal;
  }

  /** Resolves an API path against the configured base URL. */
  buildUrl(pathname: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`;
    const url = resolveUrl(base, pathname.replace(/^\//, ""));
    return appendQuery(url, query);
  }

  private async request<O extends OperationId>(
    operationId: O,
    body: JsonObject,
    options?: RequestOptions & { directoryArn?: string; consistencyLevel?: ConsistencyLevel }
  ): Promise<OperationResponse<O>> {
    const row = OPERATIONS.find((entry) => entry[0] === operationId);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const [, method, path] = row;
    const { pathname } = splitPathFragment(path);
    const url = this.buildUrl(`${API_PREFIX}${pathname}`, paginationParams(body));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    const extraHeaders = options?.headers ?? {};
    const authorization =
      this.tokenProvider === undefined ? undefined : await this.tokenProvider.getToken();
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new DOMException("The operation was aborted.", "AbortError");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (authorization !== undefined) {
          headers.set("Authorization", `Bearer ${authorization}`);
        }
        if (options?.directoryArn !== undefined) {
          headers.set(DATA_PARTITION_HEADER, options.directoryArn);
        }
        if (options?.consistencyLevel !== undefined) {
          headers.set(CONSISTENCY_HEADER, options.consistencyLevel);
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as OperationResponse<O>;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(
            retryDelayMs(attempt, this.retryBaseDelayMs, response.headers.get("Retry-After"))
          );
          continue;
        }
        throw new CloudDirectoryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudDirectoryApiError) {
          throw error;
        }
        if (isAborted(external) || controller.signal.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, this.retryBaseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Adds a new facet to an object. */
  addFacetToObject(body: CloudDirectoryRequests["AddFacetToObject"], options: DirectoryRequestOptions): Promise<OperationResponse<"AddFacetToObject">> {
    return this.request("AddFacetToObject", body, options);
  }

  /** Copies a published schema into a directory. */
  applySchema(body: CloudDirectoryRequests["ApplySchema"], options: DirectoryRequestOptions): Promise<OperationResponse<"ApplySchema">> {
    return this.request("ApplySchema", body, options);
  }

  /** Attaches an existing object to another object. */
  attachObject(body: CloudDirectoryRequests["AttachObject"], options: DirectoryRequestOptions): Promise<OperationResponse<"AttachObject">> {
    return this.request("AttachObject", body, options);
  }

  /** Attaches a policy object to a regular object. */
  attachPolicy(body: CloudDirectoryRequests["AttachPolicy"], options: DirectoryRequestOptions): Promise<OperationResponse<"AttachPolicy">> {
    return this.request("AttachPolicy", body, options);
  }

  /** Attaches the specified object to the specified index. */
  attachToIndex(body: CloudDirectoryRequests["AttachToIndex"], options: DirectoryRequestOptions): Promise<OperationResponse<"AttachToIndex">> {
    return this.request("AttachToIndex", body, options);
  }

  /** Attaches a typed link to a source and target object. */
  attachTypedLink(body: CloudDirectoryRequests["AttachTypedLink"], options: DirectoryRequestOptions): Promise<OperationResponse<"AttachTypedLink">> {
    return this.request("AttachTypedLink", body, options);
  }

  /** Performs all the read operations in a batch. */
  batchRead(body: CloudDirectoryRequests["BatchRead"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"BatchRead">> {
    return this.request("BatchRead", body, options);
  }

  /** Performs all the write operations in a batch. */
  batchWrite(body: CloudDirectoryRequests["BatchWrite"], options: DirectoryRequestOptions): Promise<OperationResponse<"BatchWrite">> {
    return this.request("BatchWrite", body, options);
  }

  /** Creates a directory by copying the published schema into it. */
  createDirectory(body: CloudDirectoryRequests["CreateDirectory"], options: DirectoryRequestOptions): Promise<OperationResponse<"CreateDirectory">> {
    return this.request("CreateDirectory", body, options);
  }

  /** Creates a new facet in a schema. */
  createFacet(body: CloudDirectoryRequests["CreateFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"CreateFacet">> {
    return this.request("CreateFacet", body, options);
  }

  /** Creates an index object. */
  createIndex(body: CloudDirectoryRequests["CreateIndex"], options: DirectoryRequestOptions): Promise<OperationResponse<"CreateIndex">> {
    return this.request("CreateIndex", body, options);
  }

  /** Creates an object in a directory. */
  createObject(body: CloudDirectoryRequests["CreateObject"], options: DirectoryRequestOptions): Promise<OperationResponse<"CreateObject">> {
    return this.request("CreateObject", body, options);
  }

  /** Creates a new schema in a development state. */
  createSchema(body: CloudDirectoryRequests["CreateSchema"], options?: RequestOptions): Promise<OperationResponse<"CreateSchema">> {
    return this.request("CreateSchema", body, options);
  }

  /** Creates a typed link facet. */
  createTypedLinkFacet(body: CloudDirectoryRequests["CreateTypedLinkFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"CreateTypedLinkFacet">> {
    return this.request("CreateTypedLinkFacet", body, options);
  }

  /** Deletes a directory. Only disabled directories can be deleted. */
  deleteDirectory(body: CloudDirectoryRequests["DeleteDirectory"], options: DirectoryRequestOptions): Promise<OperationResponse<"DeleteDirectory">> {
    return this.request("DeleteDirectory", body, options);
  }

  /** Deletes a given facet. */
  deleteFacet(body: CloudDirectoryRequests["DeleteFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"DeleteFacet">> {
    return this.request("DeleteFacet", body, options);
  }

  /** Deletes an object and its associated attributes. */
  deleteObject(body: CloudDirectoryRequests["DeleteObject"], options: DirectoryRequestOptions): Promise<OperationResponse<"DeleteObject">> {
    return this.request("DeleteObject", body, options);
  }

  /** Deletes a given schema. */
  deleteSchema(body: CloudDirectoryRequests["DeleteSchema"], options: DirectoryRequestOptions): Promise<OperationResponse<"DeleteSchema">> {
    return this.request("DeleteSchema", body, options);
  }

  /** Deletes a typed link facet. */
  deleteTypedLinkFacet(body: CloudDirectoryRequests["DeleteTypedLinkFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"DeleteTypedLinkFacet">> {
    return this.request("DeleteTypedLinkFacet", body, options);
  }

  /** Detaches the specified object from the specified index. */
  detachFromIndex(body: CloudDirectoryRequests["DetachFromIndex"], options: DirectoryRequestOptions): Promise<OperationResponse<"DetachFromIndex">> {
    return this.request("DetachFromIndex", body, options);
  }

  /** Detaches a given object from the parent object. */
  detachObject(body: CloudDirectoryRequests["DetachObject"], options: DirectoryRequestOptions): Promise<OperationResponse<"DetachObject">> {
    return this.request("DetachObject", body, options);
  }

  /** Detaches a policy from an object. */
  detachPolicy(body: CloudDirectoryRequests["DetachPolicy"], options: DirectoryRequestOptions): Promise<OperationResponse<"DetachPolicy">> {
    return this.request("DetachPolicy", body, options);
  }

  /** Detaches a typed link from a source and target object. */
  detachTypedLink(body: CloudDirectoryRequests["DetachTypedLink"], options: DirectoryRequestOptions): Promise<OperationResponse<"DetachTypedLink">> {
    return this.request("DetachTypedLink", body, options);
  }

  /** Disables the specified directory. */
  disableDirectory(body: CloudDirectoryRequests["DisableDirectory"], options: DirectoryRequestOptions): Promise<OperationResponse<"DisableDirectory">> {
    return this.request("DisableDirectory", body, options);
  }

  /** Enables the specified directory. */
  enableDirectory(body: CloudDirectoryRequests["EnableDirectory"], options: DirectoryRequestOptions): Promise<OperationResponse<"EnableDirectory">> {
    return this.request("EnableDirectory", body, options);
  }

  /** Returns the current applied schema version ARN. */
  getAppliedSchemaVersion(body: CloudDirectoryRequests["GetAppliedSchemaVersion"], options?: RequestOptions): Promise<OperationResponse<"GetAppliedSchemaVersion">> {
    return this.request("GetAppliedSchemaVersion", body, options);
  }

  /** Retrieves metadata about a directory. */
  getDirectory(body: CloudDirectoryRequests["GetDirectory"], options: DirectoryRequestOptions): Promise<OperationResponse<"GetDirectory">> {
    return this.request("GetDirectory", body, options);
  }

  /** Gets details of a facet. */
  getFacet(body: CloudDirectoryRequests["GetFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"GetFacet">> {
    return this.request("GetFacet", body, options);
  }

  /** Adds, updates or deletes attributes, rules or object types of a facet. */
  updateFacet(body: CloudDirectoryRequests["UpdateFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"UpdateFacet">> {
    return this.request("UpdateFacet", body, options);
  }

  /** Retrieves attributes associated with a typed link. */
  getLinkAttributes(body: CloudDirectoryRequests["GetLinkAttributes"], options: DirectoryRequestOptions): Promise<OperationResponse<"GetLinkAttributes">> {
    return this.request("GetLinkAttributes", body, options);
  }

  /** Retrieves attributes within a facet that are associated with an object. */
  getObjectAttributes(body: CloudDirectoryRequests["GetObjectAttributes"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"GetObjectAttributes">> {
    return this.request("GetObjectAttributes", body, options);
  }

  /** Retrieves metadata about an object. */
  getObjectInformation(body: CloudDirectoryRequests["GetObjectInformation"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"GetObjectInformation">> {
    return this.request("GetObjectInformation", body, options);
  }

  /** Retrieves a JSON representation of the schema. */
  getSchemaAsJson(body: CloudDirectoryRequests["GetSchemaAsJson"], options: DirectoryRequestOptions): Promise<OperationResponse<"GetSchemaAsJson">> {
    return this.request("GetSchemaAsJson", body, options);
  }

  /** Updates a development schema using a JSON upload. */
  putSchemaFromJson(body: CloudDirectoryRequests["PutSchemaFromJson"], options: DirectoryRequestOptions): Promise<OperationResponse<"PutSchemaFromJson">> {
    return this.request("PutSchemaFromJson", body, options);
  }

  /** Returns the identity attribute order for a typed link facet. */
  getTypedLinkFacetInformation(body: CloudDirectoryRequests["GetTypedLinkFacetInformation"], options: DirectoryRequestOptions): Promise<OperationResponse<"GetTypedLinkFacetInformation">> {
    return this.request("GetTypedLinkFacetInformation", body, options);
  }

  /** Lists schema major versions applied to a directory. */
  listAppliedSchemaArns(body: CloudDirectoryRequests["ListAppliedSchemaArns"], options?: RequestOptions): Promise<OperationResponse<"ListAppliedSchemaArns">> {
    return this.request("ListAppliedSchemaArns", body, options);
  }

  /** Lists indices attached to the specified object. */
  listAttachedIndices(body: CloudDirectoryRequests["ListAttachedIndices"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListAttachedIndices">> {
    return this.request("ListAttachedIndices", body, options);
  }

  /** Retrieves each ARN of schemas in the development state. */
  listDevelopmentSchemaArns(body: CloudDirectoryRequests["ListDevelopmentSchemaArns"] = {}, options?: RequestOptions): Promise<OperationResponse<"ListDevelopmentSchemaArns">> {
    return this.request("ListDevelopmentSchemaArns", body, options);
  }

  /** Lists directories created within an account. */
  listDirectories(body: CloudDirectoryRequests["ListDirectories"] = {}, options?: RequestOptions): Promise<OperationResponse<"ListDirectories">> {
    return this.request("ListDirectories", body, options);
  }

  /** Retrieves attributes attached to the facet. */
  listFacetAttributes(body: CloudDirectoryRequests["ListFacetAttributes"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListFacetAttributes">> {
    return this.request("ListFacetAttributes", body, options);
  }

  /** Retrieves the names of facets that exist in a schema. */
  listFacetNames(body: CloudDirectoryRequests["ListFacetNames"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListFacetNames">> {
    return this.request("ListFacetNames", body, options);
  }

  /** Lists incoming typed link specifiers for an object. */
  listIncomingTypedLinks(body: CloudDirectoryRequests["ListIncomingTypedLinks"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListIncomingTypedLinks">> {
    return this.request("ListIncomingTypedLinks", body, options);
  }

  /** Lists objects attached to the specified index. */
  listIndex(body: CloudDirectoryRequests["ListIndex"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListIndex">> {
    return this.request("ListIndex", body, options);
  }

  /** Lists the major version families of each managed schema. */
  listManagedSchemaArns(body: CloudDirectoryRequests["ListManagedSchemaArns"] = {}, options?: RequestOptions): Promise<OperationResponse<"ListManagedSchemaArns">> {
    return this.request("ListManagedSchemaArns", body, options);
  }

  /** Lists all attributes associated with an object. */
  listObjectAttributes(body: CloudDirectoryRequests["ListObjectAttributes"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListObjectAttributes">> {
    return this.request("ListObjectAttributes", body, options);
  }

  /** Returns a paginated list of child objects of a given object. */
  listObjectChildren(body: CloudDirectoryRequests["ListObjectChildren"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListObjectChildren">> {
    return this.request("ListObjectChildren", body, options);
  }

  /** Retrieves all available parent paths for an object. */
  listObjectParentPaths(body: CloudDirectoryRequests["ListObjectParentPaths"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListObjectParentPaths">> {
    return this.request("ListObjectParentPaths", body, options);
  }

  /** Lists parent objects associated with a given object. */
  listObjectParents(body: CloudDirectoryRequests["ListObjectParents"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListObjectParents">> {
    return this.request("ListObjectParents", body, options);
  }

  /** Returns policies attached to an object in pagination fashion. */
  listObjectPolicies(body: CloudDirectoryRequests["ListObjectPolicies"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListObjectPolicies">> {
    return this.request("ListObjectPolicies", body, options);
  }

  /** Lists outgoing typed link specifiers for an object. */
  listOutgoingTypedLinks(body: CloudDirectoryRequests["ListOutgoingTypedLinks"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListOutgoingTypedLinks">> {
    return this.request("ListOutgoingTypedLinks", body, options);
  }

  /** Returns all object identifiers to which a given policy is attached. */
  listPolicyAttachments(body: CloudDirectoryRequests["ListPolicyAttachments"], options: DirectoryConsistencyRequestOptions): Promise<OperationResponse<"ListPolicyAttachments">> {
    return this.request("ListPolicyAttachments", body, options);
  }

  /** Lists the major version families of each published schema. */
  listPublishedSchemaArns(body: CloudDirectoryRequests["ListPublishedSchemaArns"] = {}, options?: RequestOptions): Promise<OperationResponse<"ListPublishedSchemaArns">> {
    return this.request("ListPublishedSchemaArns", body, options);
  }

  /** Returns tags for a resource. */
  listTagsForResource(body: CloudDirectoryRequests["ListTagsForResource"], options?: RequestOptions): Promise<OperationResponse<"ListTagsForResource">> {
    return this.request("ListTagsForResource", body, options);
  }

  /** Returns attribute definitions for a typed link facet. */
  listTypedLinkFacetAttributes(body: CloudDirectoryRequests["ListTypedLinkFacetAttributes"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListTypedLinkFacetAttributes">> {
    return this.request("ListTypedLinkFacetAttributes", body, options);
  }

  /** Returns typed link facet names for a schema. */
  listTypedLinkFacetNames(body: CloudDirectoryRequests["ListTypedLinkFacetNames"], options: DirectoryRequestOptions): Promise<OperationResponse<"ListTypedLinkFacetNames">> {
    return this.request("ListTypedLinkFacetNames", body, options);
  }

  /** Lists all policies from the directory root to the object specified. */
  lookupPolicy(body: CloudDirectoryRequests["LookupPolicy"], options: DirectoryRequestOptions): Promise<OperationResponse<"LookupPolicy">> {
    return this.request("LookupPolicy", body, options);
  }

  /** Publishes a development schema with a major version. */
  publishSchema(body: CloudDirectoryRequests["PublishSchema"], options: DirectoryRequestOptions): Promise<OperationResponse<"PublishSchema">> {
    return this.request("PublishSchema", body, options);
  }

  /** Removes the specified facet from the specified object. */
  removeFacetFromObject(body: CloudDirectoryRequests["RemoveFacetFromObject"], options: DirectoryRequestOptions): Promise<OperationResponse<"RemoveFacetFromObject">> {
    return this.request("RemoveFacetFromObject", body, options);
  }

  /** Adds tags to a resource. */
  tagResource(body: CloudDirectoryRequests["TagResource"], options?: RequestOptions): Promise<OperationResponse<"TagResource">> {
    return this.request("TagResource", body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: CloudDirectoryRequests["UntagResource"], options?: RequestOptions): Promise<OperationResponse<"UntagResource">> {
    return this.request("UntagResource", body, options);
  }

  /** Updates a typed link's attributes. */
  updateLinkAttributes(body: CloudDirectoryRequests["UpdateLinkAttributes"], options: DirectoryRequestOptions): Promise<OperationResponse<"UpdateLinkAttributes">> {
    return this.request("UpdateLinkAttributes", body, options);
  }

  /** Updates a given object's attributes. */
  updateObjectAttributes(body: CloudDirectoryRequests["UpdateObjectAttributes"], options: DirectoryRequestOptions): Promise<OperationResponse<"UpdateObjectAttributes">> {
    return this.request("UpdateObjectAttributes", body, options);
  }

  /** Updates the schema name with a new name. */
  updateSchema(body: CloudDirectoryRequests["UpdateSchema"], options: DirectoryRequestOptions): Promise<OperationResponse<"UpdateSchema">> {
    return this.request("UpdateSchema", body, options);
  }

  /** Updates a typed link facet. */
  updateTypedLinkFacet(body: CloudDirectoryRequests["UpdateTypedLinkFacet"], options: DirectoryRequestOptions): Promise<OperationResponse<"UpdateTypedLinkFacet">> {
    return this.request("UpdateTypedLinkFacet", body, options);
  }

  /** Upgrades a single directory in-place to a published schema. */
  upgradeAppliedSchema(body: CloudDirectoryRequests["UpgradeAppliedSchema"], options?: RequestOptions): Promise<OperationResponse<"UpgradeAppliedSchema">> {
    return this.request("UpgradeAppliedSchema", body, options);
  }

  /** Upgrades a published schema under a new minor version revision. */
  upgradePublishedSchema(body: CloudDirectoryRequests["UpgradePublishedSchema"], options?: RequestOptions): Promise<OperationResponse<"UpgradePublishedSchema">> {
    return this.request("UpgradePublishedSchema", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudDirectoryClientConfig = {}): CloudDirectoryClient {
  return new CloudDirectoryClient(config);
}
