/**
 * Zero-dependency TypeScript SDK for the Amazon Cognito Identity API
 * (`apisguru-apis-amazonaws.com-cognito-identity-2014-06-30-openapi`).
 *
 * Every operation is an AWS JSON protocol `POST` against a target path of the
 * form `/#X-Amz-Target=AWSCognitoIdentityService.<OperationId>`; the operation
 * is additionally carried in the `X-Amz-Target` header.
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * All untrusted input passes through the guards in `./guard` first.
 */
import {
  assertOperationId,
  assertPublicHost,
  assertSafePath,
  inspectInput,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePayload,
} from "./guard";

export { sanitizeHeaderValue };

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row of the endpoint table: the operation id plus its SDK method name. */
interface EndpointRow {
  readonly operationId: string;
  readonly methodName: string;
}

const TARGET_PREFIX = "AWSCognitoIdentityService";

/**
 * The single source of truth for every operation in the OpenAPI document.
 * `SDK_ENDPOINTS` is derived from it, so parity can never drift.
 */
const ENDPOINT_ROWS: readonly EndpointRow[] = [
  { operationId: "CreateIdentityPool", methodName: "createIdentityPool" },
  { operationId: "DeleteIdentities", methodName: "deleteIdentities" },
  { operationId: "DeleteIdentityPool", methodName: "deleteIdentityPool" },
  { operationId: "DescribeIdentity", methodName: "describeIdentity" },
  { operationId: "DescribeIdentityPool", methodName: "describeIdentityPool" },
  { operationId: "GetCredentialsForIdentity", methodName: "getCredentialsForIdentity" },
  { operationId: "GetId", methodName: "getId" },
  { operationId: "GetIdentityPoolRoles", methodName: "getIdentityPoolRoles" },
  { operationId: "GetOpenIdToken", methodName: "getOpenIdToken" },
  { operationId: "GetOpenIdTokenForDeveloperIdentity", methodName: "getOpenIdTokenForDeveloperIdentity" },
  { operationId: "GetPrincipalTagAttributeMap", methodName: "getPrincipalTagAttributeMap" },
  { operationId: "ListIdentities", methodName: "listIdentities" },
  { operationId: "ListIdentityPools", methodName: "listIdentityPools" },
  { operationId: "ListTagsForResource", methodName: "listTagsForResource" },
  { operationId: "LookupDeveloperIdentity", methodName: "lookupDeveloperIdentity" },
  { operationId: "MergeDeveloperIdentities", methodName: "mergeDeveloperIdentities" },
  { operationId: "SetIdentityPoolRoles", methodName: "setIdentityPoolRoles" },
  { operationId: "SetPrincipalTagAttributeMap", methodName: "setPrincipalTagAttributeMap" },
  { operationId: "TagResource", methodName: "tagResource" },
  { operationId: "UnlinkDeveloperIdentity", methodName: "unlinkDeveloperIdentity" },
  { operationId: "UnlinkIdentity", methodName: "unlinkIdentity" },
  { operationId: "UntagResource", methodName: "untagResource" },
  { operationId: "UpdateIdentityPool", methodName: "updateIdentityPool" },
];

function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${assertOperationId(operationId)}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map((row) => ({
  method: "POST",
  path: targetPath(row.operationId),
  operationId: row.operationId,
}));

/** SDK method name for every operation id (used by the MCP tool table). */
export const SDK_METHOD_NAMES: Readonly<Record<string, string>> = Object.fromEntries(
  ENDPOINT_ROWS.map((row) => [row.operationId, row.methodName])
);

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

/** Constructor options for {@link CognitoIdentityClient}. */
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

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_BODY_CHARS = 4_000_000;
const MAX_BODY_DEPTH = 64;
const MAX_RETRY_AFTER_SECONDS = 2;
const MAX_BACKOFF_MS = 2_000;

function defaultBaseUrl(region: string): string {
  return `https://cognito-identity.${region}.amazonaws.com`;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("Aborted during backoff"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(new Error("Aborted during backoff"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return sanitizePayload(JSON.parse(text));
  } catch {
    return text;
  }
}

/** Narrow a decoded response body to the shape declared for an operation. */
function asResponse<T>(raw: unknown): T {
  const value: unknown = raw === undefined || raw === null ? {} : raw;
  return value as T;
}

/** Arguments for the internal request helper. */
interface CallArgs {
  readonly target: string;
  readonly body?: unknown;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

/** Serialise a payload after stripping prototype-polluting keys. */
function serializePayload(body: unknown): string {
  const clean = sanitizePayload(body ?? {});
  const stats = inspectInput(clean);
  if (stats.depth > MAX_BODY_DEPTH || stats.unbounded) {
    throw new Error("Request payload rejected: too deep or unbounded");
  }
  const text = JSON.stringify(clean);
  if (text.length > MAX_BODY_CHARS) {
    throw new Error("Request payload rejected: exceeds maximum size");
  }
  return text;
}

/**
 * Typed client for the Amazon Cognito Identity API.
 *
 * @example
 * const client = new CognitoIdentityClient({ region: "eu-west-1" });
 * const { IdentityId } = await client.getId({ IdentityPoolId: "eu-west-1:0f0f0f0f" });
 */
export class CognitoIdentityClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly allowPrivateHosts: boolean;
  private bearerToken: string | null = null;
  private refreshPromise: Promise<string> | null = null;
  private refreshFn: (() => Promise<string>) | null = null;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.allowPrivateHosts = options.allowPrivateHosts ?? false;
    assertPublicHost(new URL(this.baseUrl).hostname, this.allowPrivateHosts);
  }

  /**
   * Install an OAuth refresh callback. Concurrent 401s share ONE refresh
   * promise, so a burst of failing calls can never stampede the token server.
   */
  setRefreshCallback(refresh: () => Promise<string>): void {
    this.refreshFn = refresh;
  }

  /** The currently held bearer token (never included in error messages). */
  get authToken(): string | null {
    return this.bearerToken;
  }

  /** Store a bearer token, rejecting CRLF injection attempts. */
  setAuthToken(token: string | null): void {
    this.bearerToken = token === null ? null : sanitizeHeaderValue(token);
  }

  /** Refresh the bearer token, coalescing concurrent callers. */
  refreshAuth(): Promise<string> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }
    const refresh = this.refreshFn;
    if (!refresh) {
      return Promise.reject(new Error("No refresh callback configured"));
    }
    this.refreshPromise = refresh()
      .then((token) => {
        this.setAuthToken(token);
        return token;
      })
      .finally(() => {
        this.refreshPromise = null;
      });
    return this.refreshPromise;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * OpenAPI paths here carry a `#X-Amz-Target=...` marker; the fragment is
   * dropped from the request target because the operation travels in the
   * `X-Amz-Target` header.
   */
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    assertPublicHost(origin.hostname, this.allowPrivateHosts);
    const rawPath = assertSafePath(path.split("#")[0] ?? path);
    const relative = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Build the request headers for one call, validating every name/value. */
  private buildHeaders(target: string, extra: Readonly<Record<string, string>>): Headers {
    const headers = new Headers();
    const merged: Record<string, string> = { ...this.headers, ...extra };
    for (const [key, value] of Object.entries(merged)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Content-Type", "application/x-amz-json-1.1");
    headers.set("Accept", "application/json");
    headers.set("X-Amz-Target", assertOperationId(target));
    if (this.bearerToken !== null) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.bearerToken)}`);
    }
    return headers;
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.CreateIdentityPool` - create an identity pool. */
  async createIdentityPool(
    input: CreateIdentityPoolInput,
    options: RequestOptions = {}
  ): Promise<IdentityPool> {
    return asResponse<IdentityPool>(await this.call("CreateIdentityPool", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.DeleteIdentities` - delete 1-60 identities. */
  async deleteIdentities(
    input: DeleteIdentitiesInput,
    options: RequestOptions = {}
  ): Promise<DeleteIdentitiesResponse> {
    return asResponse<DeleteIdentitiesResponse>(await this.call("DeleteIdentities", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.DeleteIdentityPool` - delete an identity pool. */
  async deleteIdentityPool(input: DeleteIdentityPoolInput, options: RequestOptions = {}): Promise<void> {
    await this.call("DeleteIdentityPool", input, options);
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.DescribeIdentity` - describe an identity. */
  async describeIdentity(
    input: DescribeIdentityInput,
    options: RequestOptions = {}
  ): Promise<IdentityDescription> {
    return asResponse<IdentityDescription>(await this.call("DescribeIdentity", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.DescribeIdentityPool` - describe a pool. */
  async describeIdentityPool(
    input: DescribeIdentityPoolInput,
    options: RequestOptions = {}
  ): Promise<IdentityPool> {
    return asResponse<IdentityPool>(await this.call("DescribeIdentityPool", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.GetCredentialsForIdentity` - get credentials. */
  async getCredentialsForIdentity(
    input: GetCredentialsForIdentityInput,
    options: RequestOptions = {}
  ): Promise<GetCredentialsForIdentityResponse> {
    return asResponse<GetCredentialsForIdentityResponse>(
      await this.call("GetCredentialsForIdentity", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.GetId` - generate or retrieve an identity ID. */
  async getId(input: GetIdInput, options: RequestOptions = {}): Promise<GetIdResponse> {
    return asResponse<GetIdResponse>(await this.call("GetId", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.GetIdentityPoolRoles` - get pool roles. */
  async getIdentityPoolRoles(
    input: GetIdentityPoolRolesInput,
    options: RequestOptions = {}
  ): Promise<GetIdentityPoolRolesResponse> {
    return asResponse<GetIdentityPoolRolesResponse>(
      await this.call("GetIdentityPoolRoles", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.GetOpenIdToken` - get an OpenID token. */
  async getOpenIdToken(
    input: GetOpenIdTokenInput,
    options: RequestOptions = {}
  ): Promise<GetOpenIdTokenResponse> {
    return asResponse<GetOpenIdTokenResponse>(await this.call("GetOpenIdToken", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.GetOpenIdTokenForDeveloperIdentity`. */
  async getOpenIdTokenForDeveloperIdentity(
    input: GetOpenIdTokenForDeveloperIdentityInput,
    options: RequestOptions = {}
  ): Promise<GetOpenIdTokenForDeveloperIdentityResponse> {
    return asResponse<GetOpenIdTokenForDeveloperIdentityResponse>(
      await this.call("GetOpenIdTokenForDeveloperIdentity", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.GetPrincipalTagAttributeMap`. */
  async getPrincipalTagAttributeMap(
    input: GetPrincipalTagAttributeMapInput,
    options: RequestOptions = {}
  ): Promise<GetPrincipalTagAttributeMapResponse> {
    return asResponse<GetPrincipalTagAttributeMapResponse>(
      await this.call("GetPrincipalTagAttributeMap", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.ListIdentities` - list pool identities. */
  async listIdentities(
    input: ListIdentitiesInput,
    options: RequestOptions = {}
  ): Promise<ListIdentitiesResponse> {
    return asResponse<ListIdentitiesResponse>(await this.call("ListIdentities", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.ListIdentityPools` - list all pools. */
  async listIdentityPools(
    input: ListIdentityPoolsInput,
    options: RequestOptions = {}
  ): Promise<ListIdentityPoolsResponse> {
    const body = { MaxResults: input.MaxResults, NextToken: input.NextToken };
    const query = { MaxResults: input.MaxResults, NextToken: input.NextToken };
    return asResponse<ListIdentityPoolsResponse>(
      await this.call("ListIdentityPools", body, options, query)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.ListTagsForResource` - list pool tags. */
  async listTagsForResource(
    input: ListTagsForResourceInput,
    options: RequestOptions = {}
  ): Promise<ListTagsForResourceResponse> {
    return asResponse<ListTagsForResourceResponse>(
      await this.call("ListTagsForResource", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.LookupDeveloperIdentity`. */
  async lookupDeveloperIdentity(
    input: LookupDeveloperIdentityInput,
    options: RequestOptions = {}
  ): Promise<LookupDeveloperIdentityResponse> {
    return asResponse<LookupDeveloperIdentityResponse>(
      await this.call("LookupDeveloperIdentity", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.MergeDeveloperIdentities`. */
  async mergeDeveloperIdentities(
    input: MergeDeveloperIdentitiesInput,
    options: RequestOptions = {}
  ): Promise<MergeDeveloperIdentitiesResponse> {
    return asResponse<MergeDeveloperIdentitiesResponse>(
      await this.call("MergeDeveloperIdentities", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.SetIdentityPoolRoles` - set pool roles. */
  async setIdentityPoolRoles(
    input: SetIdentityPoolRolesInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("SetIdentityPoolRoles", input, options);
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.SetPrincipalTagAttributeMap`. */
  async setPrincipalTagAttributeMap(
    input: SetPrincipalTagAttributeMapInput,
    options: RequestOptions = {}
  ): Promise<SetPrincipalTagAttributeMapResponse> {
    return asResponse<SetPrincipalTagAttributeMapResponse>(
      await this.call("SetPrincipalTagAttributeMap", input, options)
    );
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.TagResource` - tag an identity pool. */
  async tagResource(input: TagResourceInput, options: RequestOptions = {}): Promise<Record<string, never>> {
    return asResponse<Record<string, never>>(await this.call("TagResource", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.UnlinkDeveloperIdentity`. */
  async unlinkDeveloperIdentity(
    input: UnlinkDeveloperIdentityInput,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("UnlinkDeveloperIdentity", input, options);
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.UnlinkIdentity` - unlink federated logins. */
  async unlinkIdentity(input: UnlinkIdentityInput, options: RequestOptions = {}): Promise<void> {
    await this.call("UnlinkIdentity", input, options);
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.UntagResource` - remove pool tags. */
  async untagResource(
    input: UntagResourceInput,
    options: RequestOptions = {}
  ): Promise<Record<string, never>> {
    return asResponse<Record<string, never>>(await this.call("UntagResource", input, options));
  }

  /** `POST /#X-Amz-Target=AWSCognitoIdentityService.UpdateIdentityPool` - update a pool. */
  async updateIdentityPool(input: IdentityPool, options: RequestOptions = {}): Promise<IdentityPool> {
    return asResponse<IdentityPool>(await this.call("UpdateIdentityPool", input, options));
  }

  /** Exponential backoff with jitter-free deterministic growth, capped. */
  private backoffDelay(attempt: number): number {
    return Math.min(this.baseDelayMs * 2 ** attempt, MAX_BACKOFF_MS);
  }

  private async call(
    operationId: string,
    body: unknown,
    options: RequestOptions,
    query?: Readonly<Record<string, QueryValue>>
  ): Promise<unknown> {
    const target = `${TARGET_PREFIX}.${assertOperationId(operationId)}`;
    const args: CallArgs = {
      target,
      body,
      query,
      headers: options.headers,
      signal: options.signal,
    };
    const url = this.buildUrl(targetPath(operationId), args.query);
    const payload = serializePayload(args.body);
    const extraHeaders = args.headers ?? {};
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (args.signal?.aborted) {
        forwardAbort();
      }
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(args.target, extraHeaders);
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return parsed;
        }
        if (response.status === 401 && this.refreshFn && attempt < this.maxRetries) {
          try {
            await this.refreshAuth();
          } catch {
            throw new ApiError(`HTTP 401 for POST ${args.target}`, 401, parsed);
          }
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), args.signal);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for POST ${args.target}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (args.signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.backoffDelay(attempt), args.signal);
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: POST ${args.target}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter, MAX_RETRY_AFTER_SECONDS) * 1000;
    }
    return this.backoffDelay(attempt);
  }
}

/** Convenience factory mirroring `new CognitoIdentityClient(options)`. */
export function createClient(options: ClientOptions = {}): CognitoIdentityClient {
  return new CognitoIdentityClient(options);
}
