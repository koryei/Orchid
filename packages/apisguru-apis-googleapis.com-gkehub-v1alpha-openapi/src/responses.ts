import type { JsonObject } from "./types";

export interface ListMembershipsResponse extends JsonObject {
  resources?: MembershipLike[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface MembershipLike extends JsonObject {
  name?: string;
}

export interface ListAdminClusterMembershipsResponse extends JsonObject {
  adminClusterMemberships?: MembershipLike[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListBoundMembershipsResponse extends JsonObject {
  memberships?: MembershipLike[];
  nextPageToken?: string;
  unreachable?: string[];
}

export interface ListFeaturesResponse extends JsonObject {
  resources?: JsonObject[];
  nextPageToken?: string;
}

export interface ListFleetsResponse extends JsonObject {
  fleets?: JsonObject[];
  nextPageToken?: string;
}

export interface ListMembershipBindingsResponse extends JsonObject {
  membershipBindings?: JsonObject[];
  nextPageToken?: string;
}

export interface ListScopeNamespacesResponse extends JsonObject {
  scopeNamespaces?: JsonObject[];
  nextPageToken?: string;
}

export interface ListScopeRBACRoleBindingsResponse extends JsonObject {
  rbacrolebindings?: JsonObject[];
  nextPageToken?: string;
}

export interface ListScopesResponse extends JsonObject {
  scopes?: JsonObject[];
  nextPageToken?: string;
}

export interface ListPermittedScopesResponse extends JsonObject {
  scopes?: JsonObject[];
  nextPageToken?: string;
}

export interface GenerateMembershipRBACRoleBindingYAMLResponse extends JsonObject {
  roleBindingsYaml?: string;
}

export interface ConnectAgentResource extends JsonObject {
  type?: JsonObject;
  manifest?: string;
}

export interface GenerateConnectManifestResponse extends JsonObject {
  manifest?: ConnectAgentResource[];
}

export interface ValidationResult extends JsonObject {
  validator?: "VALIDATOR_TYPE_UNSPECIFIED" | "MEMBERSHIP_ID" | "CROSS_PROJECT_PERMISSION";
  success?: boolean;
  result?: string;
}

export interface ValidateCreateMembershipRequest extends JsonObject {
  membership?: JsonObject;
  membershipId?: string;
}

export interface ValidateCreateMembershipResponse extends JsonObject {
  validationResults?: ValidationResult[];
}
