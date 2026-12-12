/**
 * The typed method surface of the Cognito Identity client.
 *
 * This is a pure declaration: `client.ts` builds the concrete methods from the
 * endpoint table and asserts the result against this interface, so every call
 * site keeps its precise request and response types while the runtime code
 * stays one generic request function. The file contributes nothing to the
 * bundle.
 */
import type {
  CreateIdentityPoolInput,
  DeleteIdentitiesInput,
  DeleteIdentitiesResponse,
  DeleteIdentityPoolInput,
  DescribeIdentityInput,
  DescribeIdentityPoolInput,
  GetCredentialsForIdentityInput,
  GetCredentialsForIdentityResponse,
  GetIdInput,
  GetIdResponse,
  GetIdentityPoolRolesInput,
  GetIdentityPoolRolesResponse,
  GetOpenIdTokenForDeveloperIdentityInput,
  GetOpenIdTokenForDeveloperIdentityResponse,
  GetOpenIdTokenInput,
  GetOpenIdTokenResponse,
  GetPrincipalTagAttributeMapInput,
  GetPrincipalTagAttributeMapResponse,
  IdentityDescription,
  IdentityPool,
  ListIdentitiesInput,
  ListIdentitiesResponse,
  ListIdentityPoolsInput,
  ListIdentityPoolsResponse,
  ListTagsForResourceInput,
  ListTagsForResourceResponse,
  LookupDeveloperIdentityInput,
  LookupDeveloperIdentityResponse,
  MergeDeveloperIdentitiesInput,
  MergeDeveloperIdentitiesResponse,
  RequestOptions,
  SetIdentityPoolRolesInput,
  SetPrincipalTagAttributeMapInput,
  SetPrincipalTagAttributeMapResponse,
  TagResourceInput,
  UnlinkDeveloperIdentityInput,
  UnlinkIdentityInput,
  UntagResourceInput,
} from "./types";

/** One typed SDK method per OpenAPI operation. */
export interface CognitoIdentityApi {
  createIdentityPool(
    input: CreateIdentityPoolInput,
    options?: RequestOptions
  ): Promise<IdentityPool>;
  deleteIdentities(
    input: DeleteIdentitiesInput,
    options?: RequestOptions
  ): Promise<DeleteIdentitiesResponse>;
  deleteIdentityPool(input: DeleteIdentityPoolInput, options?: RequestOptions): Promise<void>;
  describeIdentity(
    input: DescribeIdentityInput,
    options?: RequestOptions
  ): Promise<IdentityDescription>;
  describeIdentityPool(
    input: DescribeIdentityPoolInput,
    options?: RequestOptions
  ): Promise<IdentityPool>;
  getCredentialsForIdentity(
    input: GetCredentialsForIdentityInput,
    options?: RequestOptions
  ): Promise<GetCredentialsForIdentityResponse>;
  getId(input: GetIdInput, options?: RequestOptions): Promise<GetIdResponse>;
  getIdentityPoolRoles(
    input: GetIdentityPoolRolesInput,
    options?: RequestOptions
  ): Promise<GetIdentityPoolRolesResponse>;
  getOpenIdToken(
    input: GetOpenIdTokenInput,
    options?: RequestOptions
  ): Promise<GetOpenIdTokenResponse>;
  getOpenIdTokenForDeveloperIdentity(
    input: GetOpenIdTokenForDeveloperIdentityInput,
    options?: RequestOptions
  ): Promise<GetOpenIdTokenForDeveloperIdentityResponse>;
  getPrincipalTagAttributeMap(
    input: GetPrincipalTagAttributeMapInput,
    options?: RequestOptions
  ): Promise<GetPrincipalTagAttributeMapResponse>;
  listIdentities(
    input: ListIdentitiesInput,
    options?: RequestOptions
  ): Promise<ListIdentitiesResponse>;
  listIdentityPools(
    input: ListIdentityPoolsInput,
    options?: RequestOptions
  ): Promise<ListIdentityPoolsResponse>;
  listTagsForResource(
    input: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse>;
  lookupDeveloperIdentity(
    input: LookupDeveloperIdentityInput,
    options?: RequestOptions
  ): Promise<LookupDeveloperIdentityResponse>;
  mergeDeveloperIdentities(
    input: MergeDeveloperIdentitiesInput,
    options?: RequestOptions
  ): Promise<MergeDeveloperIdentitiesResponse>;
  setIdentityPoolRoles(input: SetIdentityPoolRolesInput, options?: RequestOptions): Promise<void>;
  setPrincipalTagAttributeMap(
    input: SetPrincipalTagAttributeMapInput,
    options?: RequestOptions
  ): Promise<SetPrincipalTagAttributeMapResponse>;
  tagResource(input: TagResourceInput, options?: RequestOptions): Promise<Record<string, never>>;
  unlinkDeveloperIdentity(
    input: UnlinkDeveloperIdentityInput,
    options?: RequestOptions
  ): Promise<void>;
  unlinkIdentity(input: UnlinkIdentityInput, options?: RequestOptions): Promise<void>;
  untagResource(input: UntagResourceInput, options?: RequestOptions): Promise<Record<string, never>>;
  updateIdentityPool(input: IdentityPool, options?: RequestOptions): Promise<IdentityPool>;
}
