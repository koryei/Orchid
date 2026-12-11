/** Public type surface of the Cloud Directory SDK (erased at build time). */
import type { TokenProvider } from "./auth";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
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

/** Options accepted by a generated operation method. */
export interface CallOptions extends RequestOptions {
  directoryArn?: string;
  consistencyLevel?: ConsistencyLevel;
}

/** Configuration for the Cloud Directory client. */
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
