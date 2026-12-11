/** Request and response shapes of every Cloud Directory operation (types only). */
import type { OperationId } from "./routes";
import type {
  Arn,
  AttributeKey,
  AttributeKeyAndValue,
  AttributeName,
  AttributeNameAndValue,
  ConsistencyLevel,
  FacetName,
  JsonObject,
  NextToken,
  ObjectIdentifier,
  ObjectReference,
  SchemaFacet,
  Tag,
  TypedLinkFacet,
  TypedLinkName,
  TypedLinkSchemaAndFacetName,
  TypedLinkSpecifier,
} from "./types";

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

/** Request body type of an operation, defaulting to a JSON object. */
export type OperationRequest<O extends OperationId> = O extends keyof CloudDirectoryRequests
  ? CloudDirectoryRequests[O]
  : JsonObject;
