/**
 * Endpoint table of the AWS Resource Access Manager (RAM) API, 2018-01-04.
 *
 * Every OpenAPI operation is one short row: method, documented path,
 * operation id and a compact field descriptor. `name:kind` declares a field,
 * a trailing `!` makes it required and a trailing `q` routes it to the query
 * string as well as the JSON body.
 */
import { appendQuery } from "./url";

/** One row of {@link RAM_ENDPOINTS}. */
export type RamEndpointRow = readonly [
  method: string,
  path: string,
  operationId: string,
  fields: string,
];

/** One parsed field of an operation. */
export interface FieldSpec {
  readonly name: string;
  readonly kind: string;
  readonly required: boolean;
  readonly query: boolean;
}

/** Every operation of the API, in documented order. */
export const RAM_ENDPOINTS = [
  ["POST", "/acceptresourceshareinvitation", "AcceptResourceShareInvitation", "resourceShareInvitationArn:arn! clientToken:token"],
  ["POST", "/associateresourceshare", "AssociateResourceShare", "resourceShareArn:arn! resourceArns:arnList principals:strList clientToken:token sources:strList"],
  ["POST", "/associateresourcesharepermission", "AssociateResourceSharePermission", "resourceShareArn:arn! permissionArn:arn! replace:bool clientToken:token permissionVersion:version"],
  ["POST", "/createpermission", "CreatePermission", "name:name36! resourceType:resourceType! policyTemplate:policy! clientToken:token tags:tags"],
  ["POST", "/createpermissionversion", "CreatePermissionVersion", "permissionArn:arn! policyTemplate:policy! clientToken:token"],
  ["POST", "/createresourceshare", "CreateResourceShare", "name:name150! resourceArns:arnList principals:strList tags:tags allowExternalPrincipals:bool clientToken:token permissionArns:arnList sources:strList"],
  ["DELETE", "/deletepermission#permissionArn", "DeletePermission", "permissionArn:arn!q clientToken:tokenq"],
  ["DELETE", "/deletepermissionversion#permissionArn&permissionVersion", "DeletePermissionVersion", "permissionArn:arn!q permissionVersion:versionq clientToken:tokenq"],
  ["DELETE", "/deleteresourceshare#resourceShareArn", "DeleteResourceShare", "resourceShareArn:arn!q clientToken:tokenq"],
  ["POST", "/disassociateresourceshare", "DisassociateResourceShare", "resourceShareArn:arn! resourceArns:arnList principals:strList clientToken:token sources:strList"],
  ["POST", "/disassociateresourcesharepermission", "DisassociateResourceSharePermission", "resourceShareArn:arn! permissionArn:arn! clientToken:token"],
  ["POST", "/enablesharingwithawsorganization", "EnableSharingWithAwsOrganization", ""],
  ["POST", "/getpermission", "GetPermission", "permissionArn:arn! permissionVersion:version"],
  ["POST", "/getresourcepolicies", "GetResourcePolicies", "resourceArns:arnList! principal:str maxResults:maxq nextToken:nextq"],
  ["POST", "/getresourceshareassociations", "GetResourceShareAssociations", "associationType:assocType! resourceShareArns:arnList resourceArn:arn principal:str associationStatus:assocStatus maxResults:maxq nextToken:nextq"],
  ["POST", "/getresourceshareinvitations", "GetResourceShareInvitations", "resourceShareInvitationArns:arnList resourceShareArns:arnList maxResults:maxq nextToken:nextq"],
  ["POST", "/getresourceshares", "GetResourceShares", "resourceOwner:owner! resourceShareArns:arnList resourceShareStatus:shareStatus name:name150 tagFilters:tagFilters maxResults:maxq nextToken:nextq permissionArn:arn permissionVersion:version"],
  ["POST", "/listpendinginvitationresources", "ListPendingInvitationResources", "resourceShareInvitationArn:arn! maxResults:maxq nextToken:nextq resourceRegionScope:regionScope"],
  ["POST", "/listpermissionassociations", "ListPermissionAssociations", "permissionArn:arn permissionVersion:version associationStatus:assocStatus resourceType:resourceType featureSet:featureSet defaultVersion:bool maxResults:maxq nextToken:nextq"],
  ["POST", "/listpermissionversions", "ListPermissionVersions", "permissionArn:arn! maxResults:maxq nextToken:nextq"],
  ["POST", "/listpermissions", "ListPermissions", "resourceType:resourceType maxResults:maxq nextToken:nextq permissionType:permType"],
  ["POST", "/listprincipals", "ListPrincipals", "resourceOwner:owner! resourceArn:arn principals:strList resourceType:resourceType resourceShareArns:arnList maxResults:maxq nextToken:nextq"],
  ["POST", "/listreplacepermissionassociationswork", "ListReplacePermissionAssociationsWork", "workIds:workIds status:workStatus maxResults:maxq nextToken:nextq"],
  ["POST", "/listresourcesharepermissions", "ListResourceSharePermissions", "resourceShareArn:arn! maxResults:maxq nextToken:nextq"],
  ["POST", "/listresourcetypes", "ListResourceTypes", "maxResults:maxq nextToken:nextq resourceRegionScope:regionScope"],
  ["POST", "/listresources", "ListResources", "resourceOwner:owner! principal:str resourceType:resourceType resourceArns:arnList resourceShareArns:arnList maxResults:maxq nextToken:nextq resourceRegionScope:regionScope"],
  ["POST", "/promotepermissioncreatedfrompolicy", "PromotePermissionCreatedFromPolicy", "permissionArn:arn! name:name150! clientToken:token"],
  ["POST", "/promoteresourcesharecreatedfrompolicy#resourceShareArn", "PromoteResourceShareCreatedFromPolicy", "resourceShareArn:arn!q"],
  ["POST", "/rejectresourceshareinvitation", "RejectResourceShareInvitation", "resourceShareInvitationArn:arn! clientToken:token"],
  ["POST", "/replacepermissionassociations", "ReplacePermissionAssociations", "fromPermissionArn:arn! toPermissionArn:arn! fromPermissionVersion:version clientToken:token"],
  ["POST", "/setdefaultpermissionversion", "SetDefaultPermissionVersion", "permissionArn:arn! permissionVersion:version! clientToken:token"],
  ["POST", "/tagresource", "TagResource", "tags:tags! resourceShareArn:arn resourceArn:arn"],
  ["POST", "/untagresource", "UntagResource", "tagKeys:tagKeys! resourceShareArn:arn resourceArn:arn"],
  ["POST", "/updateresourceshare", "UpdateResourceShare", "resourceShareArn:arn! name:name150 allowExternalPrincipals:bool clientToken:token"],
] as const satisfies readonly RamEndpointRow[];

/** Every operation id declared by the table. */
export type RamOperationId = (typeof RAM_ENDPOINTS)[number][2];

/** Parses one compact field descriptor. */
export function parseFields(spec: string): readonly FieldSpec[] {
  const fields: FieldSpec[] = [];
  for (const token of spec.split(" ")) {
    if (token.length === 0) {
      continue;
    }
    const colon = token.indexOf(":");
    const name = token.slice(0, colon);
    const tail = token.slice(colon + 1);
    fields.push({
      name,
      kind: tail.replace(/[!q]/g, ""),
      required: tail.includes("!"),
      query: tail.includes("q"),
    });
  }
  return fields;
}

/** One operation resolved from a table row. */
export interface RamOperationSpec {
  readonly method: string;
  readonly path: string;
  readonly fields: readonly FieldSpec[];
}

/** Operations indexed by operation id. */
export const RAM_OPERATIONS: ReadonlyMap<string, RamOperationSpec> = new Map(
  RAM_ENDPOINTS.map(([method, path, operationId, fields]) => [
    operationId,
    { method, path, fields: parseFields(fields) },
  ])
);

/** `AcceptResourceShareInvitation` becomes `acceptResourceShareInvitation`. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Query parameters of `input`, in table order, dropping absent values. */
export function queryParams(
  fields: readonly FieldSpec[],
  input: Readonly<Record<string, unknown>>
): Record<string, string | number | undefined> {
  const params: Record<string, string | number | undefined> = {};
  for (const field of fields) {
    if (!field.query) {
      continue;
    }
    const value = input[field.name];
    if (typeof value === "string" || typeof value === "number") {
      params[field.name] = value;
    }
  }
  return params;
}

/** JSON body of `input`: every field that was supplied, in table order. */
export function bodyParams(
  fields: readonly FieldSpec[],
  input: Readonly<Record<string, unknown>>
): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of fields) {
    const value = input[field.name];
    if (value !== undefined) {
      body[field.name] = value;
    }
  }
  return body;
}

/** Appends the query-string fields of `input` to `path`. */
export function operationPath(
  path: string,
  fields: readonly FieldSpec[],
  input: Readonly<Record<string, unknown>>
): string {
  return appendQuery(path, queryParams(fields, input));
}
