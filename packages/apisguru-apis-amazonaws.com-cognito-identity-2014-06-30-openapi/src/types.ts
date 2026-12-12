/**
 * Type-only surface of the Cognito Identity SDK.
 *
 * Everything in this module is an interface, a type alias or a type import, so
 * the bundler erases the whole file: declaring rich request/response types is
 * free for the shipped bundle size.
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

/** A free-form string map, as used for logins, roles and tags. */
export type StringMap = Record<string, string>;

/** A provider representing an Amazon Cognito user pool and its client ID. */
export interface CognitoIdentityProvider {
  readonly ProviderName?: string;
  readonly ClientId?: string;
  readonly ServerSideTokenCheck?: boolean;
}

/** An object representing an Amazon Cognito identity pool. */
export interface IdentityPool {
  readonly IdentityPoolId: string;
  readonly IdentityPoolName: string;
  readonly AllowUnauthenticatedIdentities: boolean;
  readonly AllowClassicFlow?: boolean;
  readonly SupportedLoginProviders?: StringMap;
  readonly DeveloperProviderName?: string;
  readonly OpenIdConnectProviderARNs?: readonly string[];
  readonly CognitoIdentityProviders?: readonly CognitoIdentityProvider[];
  readonly SamlProviderARNs?: readonly string[];
  readonly IdentityPoolTags?: StringMap;
}

/** Input to the CreateIdentityPool action. */
export interface CreateIdentityPoolInput {
  readonly IdentityPoolName: string;
  readonly AllowUnauthenticatedIdentities: boolean;
  readonly AllowClassicFlow?: boolean;
  readonly SupportedLoginProviders?: StringMap;
  readonly DeveloperProviderName?: string;
  readonly OpenIdConnectProviderARNs?: readonly string[];
  readonly CognitoIdentityProviders?: readonly CognitoIdentityProvider[];
  readonly SamlProviderARNs?: readonly string[];
  readonly IdentityPoolTags?: StringMap;
}

/** Input to the DeleteIdentities action. */
export interface DeleteIdentitiesInput {
  readonly IdentityIdsToDelete: readonly string[];
}

/** One identity that could not be deleted. */
export interface UnprocessedIdentityId {
  readonly IdentityId?: string;
  readonly ErrorCode?: "AccessDenied" | "InternalServerError";
}

/** Returned in response to a successful DeleteIdentities operation. */
export interface DeleteIdentitiesResponse {
  readonly UnprocessedIdentityIds?: readonly UnprocessedIdentityId[];
}

/** Input to the DeleteIdentityPool action. */
export interface DeleteIdentityPoolInput {
  readonly IdentityPoolId: string;
}

/** Input to the DescribeIdentity action. */
export interface DescribeIdentityInput {
  readonly IdentityId: string;
}

/** A description of the identity. */
export interface IdentityDescription {
  readonly IdentityId?: string;
  readonly Logins?: readonly string[];
  readonly CreationDate?: string;
  readonly LastModifiedDate?: string;
}

/** Input to the DescribeIdentityPool action. */
export interface DescribeIdentityPoolInput {
  readonly IdentityPoolId: string;
}

/** Input to the GetCredentialsForIdentity action. */
export interface GetCredentialsForIdentityInput {
  readonly IdentityId: string;
  readonly Logins?: StringMap;
  readonly CustomRoleArn?: string;
}

/** Credentials for the provided identity ID. */
export interface Credentials {
  readonly AccessKeyId?: string;
  readonly SecretKey?: string;
  readonly SessionToken?: string;
  readonly Expiration?: string;
}

/** Returned in response to a successful GetCredentialsForIdentity operation. */
export interface GetCredentialsForIdentityResponse {
  readonly IdentityId?: string;
  readonly Credentials?: Credentials;
}

/** Input to the GetId action. */
export interface GetIdInput {
  readonly AccountId?: string;
  readonly IdentityPoolId: string;
  readonly Logins?: StringMap;
}

/** Returned in response to a GetId request. */
export interface GetIdResponse {
  readonly IdentityId?: string;
}

/** Input to the GetIdentityPoolRoles action. */
export interface GetIdentityPoolRolesInput {
  readonly IdentityPoolId: string;
}

/** A rule that maps a claim name, a claim value, and a match type to a role ARN. */
export interface MappingRule {
  readonly Claim: string;
  readonly MatchType: "Equals" | "Contains" | "StartsWith" | "NotEqual";
  readonly Value: string;
  readonly RoleARN: string;
}

/** A container for rules. */
export interface RulesConfigurationType {
  readonly Rules: readonly MappingRule[];
}

/** A role mapping. */
export interface RoleMapping {
  readonly Type: "Token" | "Rules";
  readonly AmbiguousRoleResolution?: "AuthenticatedRole" | "Deny";
  readonly RulesConfiguration?: RulesConfigurationType;
}

/** Returned in response to a successful GetIdentityPoolRoles operation. */
export interface GetIdentityPoolRolesResponse {
  readonly IdentityPoolId?: string;
  readonly Roles?: StringMap;
  readonly RoleMappings?: Record<string, RoleMapping>;
}

/** Input to the GetOpenIdToken action. */
export interface GetOpenIdTokenInput {
  readonly IdentityId: string;
  readonly Logins?: StringMap;
}

/** Returned in response to a successful GetOpenIdToken request. */
export interface GetOpenIdTokenResponse {
  readonly IdentityId?: string;
  readonly Token?: string;
}

/** Input to the GetOpenIdTokenForDeveloperIdentity action. */
export interface GetOpenIdTokenForDeveloperIdentityInput {
  readonly IdentityPoolId: string;
  readonly IdentityId?: string;
  readonly Logins: StringMap;
  readonly PrincipalTags?: StringMap;
  readonly TokenDuration?: number;
}

/** Returned in response to a successful GetOpenIdTokenForDeveloperIdentity request. */
export interface GetOpenIdTokenForDeveloperIdentityResponse {
  readonly IdentityId?: string;
  readonly Token?: string;
}

/** Input for GetPrincipalTagAttributeMap. */
export interface GetPrincipalTagAttributeMapInput {
  readonly IdentityPoolId: string;
  readonly IdentityProviderName: string;
}

/** The principal tag attribute mapping of an identity provider. */
export interface GetPrincipalTagAttributeMapResponse {
  readonly IdentityPoolId?: string;
  readonly IdentityProviderName?: string;
  readonly UseDefaults?: boolean;
  readonly PrincipalTags?: StringMap;
}

/** Input to the ListIdentities action. */
export interface ListIdentitiesInput {
  readonly IdentityPoolId: string;
  readonly MaxResults: number;
  readonly NextToken?: string;
  readonly HideDisabled?: boolean;
}

/** The response to a ListIdentities request. */
export interface ListIdentitiesResponse {
  readonly IdentityPoolId?: string;
  readonly Identities?: readonly IdentityDescription[];
  readonly NextToken?: string;
}

/** Input to the ListIdentityPools action. */
export interface ListIdentityPoolsInput {
  readonly MaxResults: number;
  readonly NextToken?: string;
}

/** A description of the identity pool. */
export interface IdentityPoolShortDescription {
  readonly IdentityPoolId?: string;
  readonly IdentityPoolName?: string;
}

/** The result of a successful ListIdentityPools action. */
export interface ListIdentityPoolsResponse {
  readonly IdentityPools?: readonly IdentityPoolShortDescription[];
  readonly NextToken?: string;
}

/** Input for ListTagsForResource. */
export interface ListTagsForResourceInput {
  readonly ResourceArn: string;
}

/** The tags assigned to the identity pool. */
export interface ListTagsForResourceResponse {
  readonly Tags?: StringMap;
}

/** Input to the LookupDeveloperIdentity action. */
export interface LookupDeveloperIdentityInput {
  readonly IdentityPoolId: string;
  readonly IdentityId?: string;
  readonly DeveloperUserIdentifier?: string;
  readonly MaxResults?: number;
  readonly NextToken?: string;
}

/** Returned in response to a successful LookupDeveloperIdentity action. */
export interface LookupDeveloperIdentityResponse {
  readonly IdentityId?: string;
  readonly DeveloperUserIdentifierList?: readonly string[];
  readonly NextToken?: string;
}

/** Input to the MergeDeveloperIdentities action. */
export interface MergeDeveloperIdentitiesInput {
  readonly SourceUserIdentifier: string;
  readonly DestinationUserIdentifier: string;
  readonly DeveloperProviderName: string;
  readonly IdentityPoolId: string;
}

/** Returned in response to a successful MergeDeveloperIdentities operation. */
export interface MergeDeveloperIdentitiesResponse {
  readonly IdentityId?: string;
}

/** Input to the SetIdentityPoolRoles action. */
export interface SetIdentityPoolRolesInput {
  readonly IdentityPoolId: string;
  readonly Roles: StringMap;
  readonly RoleMappings?: Record<string, RoleMapping>;
}

/** Input for SetPrincipalTagAttributeMap. */
export interface SetPrincipalTagAttributeMapInput {
  readonly IdentityPoolId: string;
  readonly IdentityProviderName: string;
  readonly UseDefaults?: boolean;
  readonly PrincipalTags?: StringMap;
}

/** The updated principal tag attribute mapping of an identity provider. */
export interface SetPrincipalTagAttributeMapResponse {
  readonly IdentityPoolId?: string;
  readonly IdentityProviderName?: string;
  readonly UseDefaults?: boolean;
  readonly PrincipalTags?: StringMap;
}

/** Input for TagResource. */
export interface TagResourceInput {
  readonly ResourceArn: string;
  readonly Tags: StringMap;
}

/** Input to the UnlinkDeveloperIdentity action. */
export interface UnlinkDeveloperIdentityInput {
  readonly IdentityId: string;
  readonly IdentityPoolId: string;
  readonly DeveloperProviderName: string;
  readonly DeveloperUserIdentifier: string;
}

/** Input to the UnlinkIdentity action. */
export interface UnlinkIdentityInput {
  readonly IdentityId: string;
  readonly Logins: StringMap;
  readonly LoginsToRemove: readonly string[];
}

/** Input for UntagResource. */
export interface UntagResourceInput {
  readonly ResourceArn: string;
  readonly TagKeys: readonly string[];
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to the regional Cognito Identity endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
  /** Allow loopback/private hosts (tests and local mocks only, default false). */
  readonly allowPrivateHosts?: boolean;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
}
