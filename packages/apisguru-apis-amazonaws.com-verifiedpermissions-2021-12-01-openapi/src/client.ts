/**
 * Zero-dependency TypeScript SDK for Amazon Verified Permissions (2021-12-01).
 *
 * Every operation is a JSON POST routed by the `X-Amz-Target` header, so the
 * OpenAPI routing path lives in the compact {@link SDK_ENDPOINTS} route table
 * while requests are sent to the service origin. Only Web Standards are used:
 * fetch, URL, URLSearchParams, Headers and AbortController.
 */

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: Record<string, string | number | undefined>;
  signal?: AbortSignal;
}

/** Configuration for {@link VerifiedPermissionsClient}. */
export interface VerifiedPermissionsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Identifier of a policy store. */
export type PolicyStoreId = string;
/** Identifier of a policy. */
export type PolicyId = string;
/** Identifier of a policy template. */
export type PolicyTemplateId = string;
/** Identifier of an identity source. */
export type IdentitySourceId = string;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 date-time string as returned by Verified Permissions. */
export type Timestamp = string;
/** Policy validation mode of a policy store. */
export type ValidationMode = "OFF" | "STRICT";
/** Kind of policy stored in a policy store. */
export type PolicyType = "STATIC" | "TEMPLATE_LINKED";
/** Result of an authorization decision. */
export type Decision = "ALLOW" | "DENY";
/** OIDC issuer kind supported by identity sources. */
export type OpenIdIssuer = "COGNITO";

/** Identifies an entity by its Cedar type and unique id. */
export interface EntityIdentifier {
  entityType: string;
  entityId: string;
}

/** Identifies an action by its Cedar type and id. */
export interface ActionIdentifier {
  actionType: string;
  actionId: string;
}

/** Value of a Cedar attribute inside a context or entity. */
export interface AttributeValue {
  boolean?: boolean;
  entityIdentifier?: EntityIdentifier;
  long?: number;
  string?: string;
  set?: AttributeValue[];
  record?: Record<string, AttributeValue>;
}

/** Additional request context evaluated by `when` and `unless` clauses. */
export interface ContextDefinition {
  contextMap?: Record<string, AttributeValue>;
}

/** An entity with its attributes and parents. */
export interface EntityItem {
  identifier: EntityIdentifier;
  attributes?: Record<string, AttributeValue>;
  parents?: EntityIdentifier[];
}

/** Entities to consider while evaluating an authorization request. */
export interface EntitiesDefinition {
  entityList?: EntityItem[];
}

/** Reference to a principal or resource, or an explicit "unspecified". */
export interface EntityReference {
  unspecified?: boolean;
  identifier?: EntityIdentifier;
}

/** Validation settings of a policy store. */
export interface ValidationSettings {
  mode: ValidationMode;
}

/** Amazon Cognito user pool used as an identity provider. */
export interface CognitoUserPoolConfiguration {
  userPoolArn: string;
  clientIds?: string[];
}

/** Configuration of an identity source. */
export interface Configuration {
  cognitoUserPoolConfiguration?: CognitoUserPoolConfiguration;
}

/** Replacement Amazon Cognito user pool configuration. */
export interface UpdateCognitoUserPoolConfiguration {
  userPoolArn: string;
  clientIds?: string[];
}

/** Replacement configuration for an existing identity source. */
export interface UpdateConfiguration {
  cognitoUserPoolConfiguration?: UpdateCognitoUserPoolConfiguration;
}

/** Details of the identity provider behind an identity source. */
export interface IdentitySourceDetails {
  clientIds?: string[];
  userPoolArn?: string;
  discoveryUrl?: string;
  openIdIssuer?: OpenIdIssuer;
}

/** An identity source as returned by the list operation. */
export interface IdentitySourceItem {
  createdDate: Timestamp;
  details: IdentitySourceDetails;
  identitySourceId: IdentitySourceId;
  lastUpdatedDate: Timestamp;
  policyStoreId: PolicyStoreId;
  principalEntityType: string;
}

/** Filter applied when listing identity sources. */
export interface IdentitySourceFilter {
  principalEntityType?: string;
}

/** A static policy body supplied on create. */
export interface StaticPolicyDefinition {
  description?: string;
  statement: string;
}

/** A policy instantiated from a policy template. */
export interface TemplateLinkedPolicyDefinition {
  policyTemplateId: PolicyTemplateId;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
}

/** Definition supplied when creating a policy. */
export interface PolicyDefinition {
  static?: StaticPolicyDefinition;
  templateLinked?: TemplateLinkedPolicyDefinition;
}

/** A static policy body as returned by a detail operation. */
export interface StaticPolicyDefinitionDetail {
  description?: string;
  statement: string;
}

/** A template-linked policy as returned by a detail operation. */
export interface TemplateLinkedPolicyDefinitionDetail {
  policyTemplateId: PolicyTemplateId;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
}

/** Policy definition returned by a detail operation. */
export interface PolicyDefinitionDetail {
  static?: StaticPolicyDefinitionDetail;
  templateLinked?: TemplateLinkedPolicyDefinitionDetail;
}

/** A static policy inside a list response. */
export interface StaticPolicyDefinitionItem {
  description?: string;
}

/** A template-linked policy inside a list response. */
export interface TemplateLinkedPolicyDefinitionItem {
  policyTemplateId: PolicyTemplateId;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
}

/** Policy definition inside a list response. */
export interface PolicyDefinitionItem {
  static?: StaticPolicyDefinitionItem;
  templateLinked?: TemplateLinkedPolicyDefinitionItem;
}

/** One policy in a list response. */
export interface PolicyItem {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
  policyType: PolicyType;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
  definition: PolicyDefinitionItem;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** One policy store in a list response. */
export interface PolicyStoreItem {
  policyStoreId: PolicyStoreId;
  arn: string;
  createdDate: Timestamp;
}

/** One policy template in a list response. */
export interface PolicyTemplateItem {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
  description?: string;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Filter applied when listing policies. */
export interface PolicyFilter {
  principal?: EntityReference;
  resource?: EntityReference;
  policyType?: PolicyType;
  policyTemplateId?: PolicyTemplateId;
}

/** A policy that contributed to an authorization decision. */
export interface DeterminingPolicyItem {
  policyId: PolicyId;
}

/** An error raised while evaluating an authorization request. */
export interface EvaluationErrorItem {
  errorDescription: string;
}

/** Schema definition supplied to the put schema operation. */
export interface SchemaDefinition {
  cedarJson?: string;
}

/** Update to a static policy. */
export interface UpdateStaticPolicyDefinition {
  description?: string;
  statement: string;
}

/** Update to a policy definition. */
export interface UpdatePolicyDefinition {
  static?: UpdateStaticPolicyDefinition;
}

/** Request body for CreateIdentitySource. */
export interface CreateIdentitySourceRequest extends JsonObject {
  clientToken?: string;
  policyStoreId: PolicyStoreId;
  configuration: Configuration;
  principalEntityType?: string;
}

/** Response body for CreateIdentitySource. */
export interface CreateIdentitySourceResponse extends JsonObject {
  createdDate: Timestamp;
  identitySourceId: IdentitySourceId;
  lastUpdatedDate: Timestamp;
  policyStoreId: PolicyStoreId;
}

/** Request body for CreatePolicy. */
export interface CreatePolicyRequest extends JsonObject {
  clientToken?: string;
  policyStoreId: PolicyStoreId;
  definition: PolicyDefinition;
}

/** Response body for CreatePolicy. */
export interface CreatePolicyResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
  policyType: PolicyType;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for CreatePolicyStore. */
export interface CreatePolicyStoreRequest extends JsonObject {
  clientToken?: string;
  validationSettings: ValidationSettings;
}

/** Response body for CreatePolicyStore. */
export interface CreatePolicyStoreResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  arn: string;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for CreatePolicyTemplate. */
export interface CreatePolicyTemplateRequest extends JsonObject {
  clientToken?: string;
  policyStoreId: PolicyStoreId;
  description?: string;
  statement: string;
}

/** Response body for CreatePolicyTemplate. */
export interface CreatePolicyTemplateResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for DeleteIdentitySource. */
export interface DeleteIdentitySourceRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  identitySourceId: IdentitySourceId;
}

/** Response body for DeleteIdentitySource. */
export type DeleteIdentitySourceResponse = JsonObject;

/** Request body for DeletePolicy. */
export interface DeletePolicyRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
}

/** Response body for DeletePolicy. */
export type DeletePolicyResponse = JsonObject;

/** Request body for DeletePolicyStore. */
export interface DeletePolicyStoreRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
}

/** Response body for DeletePolicyStore. */
export type DeletePolicyStoreResponse = JsonObject;

/** Request body for DeletePolicyTemplate. */
export interface DeletePolicyTemplateRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
}

/** Response body for DeletePolicyTemplate. */
export type DeletePolicyTemplateResponse = JsonObject;

/** Request body for GetIdentitySource. */
export interface GetIdentitySourceRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  identitySourceId: IdentitySourceId;
}

/** Response body for GetIdentitySource. */
export interface GetIdentitySourceResponse extends JsonObject {
  createdDate: Timestamp;
  details: IdentitySourceDetails;
  identitySourceId: IdentitySourceId;
  lastUpdatedDate: Timestamp;
  policyStoreId: PolicyStoreId;
  principalEntityType: string;
}

/** Request body for GetPolicy. */
export interface GetPolicyRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
}

/** Response body for GetPolicy. */
export interface GetPolicyResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
  policyType: PolicyType;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
  definition: PolicyDefinitionDetail;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for GetPolicyStore. */
export interface GetPolicyStoreRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
}

/** Response body for GetPolicyStore. */
export interface GetPolicyStoreResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  arn: string;
  validationSettings: ValidationSettings;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for GetPolicyTemplate. */
export interface GetPolicyTemplateRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
}

/** Response body for GetPolicyTemplate. */
export interface GetPolicyTemplateResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
  description?: string;
  statement: string;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for GetSchema. */
export interface GetSchemaRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
}

/** Response body for GetSchema. */
export interface GetSchemaResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  schema: string;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for IsAuthorized. */
export interface IsAuthorizedRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  principal?: EntityIdentifier;
  action?: ActionIdentifier;
  resource?: EntityIdentifier;
  context?: ContextDefinition;
  entities?: EntitiesDefinition;
}

/** Response body for IsAuthorized. */
export interface IsAuthorizedResponse extends JsonObject {
  decision: Decision;
  determiningPolicies: DeterminingPolicyItem[];
  errors: EvaluationErrorItem[];
}

/** Request body for IsAuthorizedWithToken. */
export interface IsAuthorizedWithTokenRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  identityToken?: string;
  accessToken?: string;
  action?: ActionIdentifier;
  resource?: EntityIdentifier;
  context?: ContextDefinition;
  entities?: EntitiesDefinition;
}

/** Response body for IsAuthorizedWithToken. */
export interface IsAuthorizedWithTokenResponse extends JsonObject {
  decision: Decision;
  determiningPolicies: DeterminingPolicyItem[];
  errors: EvaluationErrorItem[];
}

/** Request body for ListIdentitySources. */
export interface ListIdentitySourcesRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  nextToken?: NextToken;
  maxResults?: number;
  filters?: IdentitySourceFilter[];
}

/** Response body for ListIdentitySources. */
export interface ListIdentitySourcesResponse extends JsonObject {
  nextToken?: NextToken;
  identitySources: IdentitySourceItem[];
}

/** Request body for ListPolicies. */
export interface ListPoliciesRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  nextToken?: NextToken;
  maxResults?: number;
  filter?: PolicyFilter;
}

/** Response body for ListPolicies. */
export interface ListPoliciesResponse extends JsonObject {
  nextToken?: NextToken;
  policies: PolicyItem[];
}

/** Request body for ListPolicyStores. */
export interface ListPolicyStoresRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: number;
}

/** Response body for ListPolicyStores. */
export interface ListPolicyStoresResponse extends JsonObject {
  nextToken?: NextToken;
  policyStores: PolicyStoreItem[];
}

/** Request body for ListPolicyTemplates. */
export interface ListPolicyTemplatesRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  nextToken?: NextToken;
  maxResults?: number;
}

/** Response body for ListPolicyTemplates. */
export interface ListPolicyTemplatesResponse extends JsonObject {
  nextToken?: NextToken;
  policyTemplates: PolicyTemplateItem[];
}

/** Request body for PutSchema. */
export interface PutSchemaRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  definition: SchemaDefinition;
}

/** Response body for PutSchema. */
export interface PutSchemaResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  namespaces: string[];
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for UpdateIdentitySource. */
export interface UpdateIdentitySourceRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  identitySourceId: IdentitySourceId;
  updateConfiguration: UpdateConfiguration;
  principalEntityType?: string;
}

/** Response body for UpdateIdentitySource. */
export interface UpdateIdentitySourceResponse extends JsonObject {
  createdDate: Timestamp;
  identitySourceId: IdentitySourceId;
  lastUpdatedDate: Timestamp;
  policyStoreId: PolicyStoreId;
}

/** Request body for UpdatePolicy. */
export interface UpdatePolicyRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
  definition: UpdatePolicyDefinition;
}

/** Response body for UpdatePolicy. */
export interface UpdatePolicyResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyId: PolicyId;
  policyType: PolicyType;
  principal?: EntityIdentifier;
  resource?: EntityIdentifier;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for UpdatePolicyStore. */
export interface UpdatePolicyStoreRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  validationSettings: ValidationSettings;
}

/** Response body for UpdatePolicyStore. */
export interface UpdatePolicyStoreResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  arn: string;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Request body for UpdatePolicyTemplate. */
export interface UpdatePolicyTemplateRequest extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
  description?: string;
  statement: string;
}

/** Response body for UpdatePolicyTemplate. */
export interface UpdatePolicyTemplateResponse extends JsonObject {
  policyStoreId: PolicyStoreId;
  policyTemplateId: PolicyTemplateId;
  createdDate: Timestamp;
  lastUpdatedDate: Timestamp;
}

/** Error thrown for every non-2xx response. */
export class VerifiedPermissionsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "VerifiedPermissionsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://verifiedpermissions.${DEFAULT_REGION}.amazonaws.com`;

/** Prefix of the `X-Amz-Target` routing header value. */
export const TARGET_PREFIX = "VerifiedPermissions";

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/** OpenAPI routing path of an operation, e.g. `/#X-Amz-Target=VerifiedPermissions.GetPolicy`. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/**
 * Appends query parameters to `path`, inserting them before any fragment so
 * they are actually sent to the server. `undefined` and empty values are
 * dropped, so optional parameters never leak into the URL.
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined> | undefined
): string {
  const entries = Object.entries(params ?? {}).filter(
    ([, value]) => value !== undefined && value !== ""
  ) as Array<[string, string | number]>;
  if (entries.length === 0) {
    return path;
  }
  const qs = new URLSearchParams(entries.map(([k, v]) => [k, String(v)])).toString();
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/** Query parameters encoded inside an operation path (before its fragment). */
export function pathQuery(path: string): Record<string, string> {
  const queryAt = path.indexOf("?");
  if (queryAt < 0) {
    return {};
  }
  const hashAt = path.indexOf("#", queryAt);
  const raw = hashAt < 0 ? path.slice(queryAt + 1) : path.slice(queryAt + 1, hashAt);
  return Object.fromEntries(new URLSearchParams(raw));
}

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(seconds * 1000, 2000)
    : 50 * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Operation ids in OpenAPI document order. */
const OPERATIONS = [
  "CreateIdentitySource",
  "CreatePolicy",
  "CreatePolicyStore",
  "CreatePolicyTemplate",
  "DeleteIdentitySource",
  "DeletePolicy",
  "DeletePolicyStore",
  "DeletePolicyTemplate",
  "GetIdentitySource",
  "GetPolicy",
  "GetPolicyStore",
  "GetPolicyTemplate",
  "GetSchema",
  "IsAuthorized",
  "IsAuthorizedWithToken",
  "ListIdentitySources",
  "ListPolicies",
  "ListPolicyStores",
  "ListPolicyTemplates",
  "PutSchema",
  "UpdateIdentitySource",
  "UpdatePolicy",
  "UpdatePolicyStore",
  "UpdatePolicyTemplate",
] as const;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

/** Merges body pagination fields into the request query, caller values winning. */
function pageOptions(
  body: { maxResults?: number; nextToken?: string },
  options: RequestOptions | undefined
): RequestOptions {
  return {
    ...options,
    query: { maxResults: body.maxResults, nextToken: body.nextToken, ...options?.query },
  };
}

/**
 * Client for Amazon Verified Permissions.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class VerifiedPermissionsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: VerifiedPermissionsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://verifiedpermissions.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /**
   * Resolves the request URL for an operation path. The fragment carries the
   * `X-Amz-Target` routing value and is preserved verbatim.
   */
  buildUrl(path: string): string {
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return `${this.baseUrl}${relative}`;
  }

  private async request<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const path = operationPath(operationId);
    const url = this.buildUrl(appendQuery(path, { ...pathQuery(path), ...options?.query }));
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new VerifiedPermissionsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (external?.aborted === true) {
          throw error;
        }
        if (error instanceof VerifiedPermissionsApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Creates a reference to an Amazon Cognito user pool as an identity source. */
  createIdentitySource(body: CreateIdentitySourceRequest, options?: RequestOptions) {
    return this.request<CreateIdentitySourceResponse>("CreateIdentitySource", body, options);
  }

  /** Creates a Cedar policy and saves it in the specified policy store. */
  createPolicy(body: CreatePolicyRequest, options?: RequestOptions) {
    return this.request<CreatePolicyResponse>("CreatePolicy", body, options);
  }

  /** Creates a policy store, the container for policy resources. */
  createPolicyStore(body: CreatePolicyStoreRequest, options?: RequestOptions) {
    return this.request<CreatePolicyStoreResponse>("CreatePolicyStore", body, options);
  }

  /** Creates a policy template that can be instantiated into policies. */
  createPolicyTemplate(body: CreatePolicyTemplateRequest, options?: RequestOptions) {
    return this.request<CreatePolicyTemplateResponse>("CreatePolicyTemplate", body, options);
  }

  /** Deletes the specified identity source. */
  deleteIdentitySource(body: DeleteIdentitySourceRequest, options?: RequestOptions) {
    return this.request<DeleteIdentitySourceResponse>("DeleteIdentitySource", body, options);
  }

  /** Deletes the specified policy from the policy store. */
  deletePolicy(body: DeletePolicyRequest, options?: RequestOptions) {
    return this.request<DeletePolicyResponse>("DeletePolicy", body, options);
  }

  /** Deletes the specified policy store. */
  deletePolicyStore(body: DeletePolicyStoreRequest, options?: RequestOptions) {
    return this.request<DeletePolicyStoreResponse>("DeletePolicyStore", body, options);
  }

  /** Deletes the specified policy template and its instantiated policies. */
  deletePolicyTemplate(body: DeletePolicyTemplateRequest, options?: RequestOptions) {
    return this.request<DeletePolicyTemplateResponse>("DeletePolicyTemplate", body, options);
  }

  /** Retrieves details about the specified identity source. */
  getIdentitySource(body: GetIdentitySourceRequest, options?: RequestOptions) {
    return this.request<GetIdentitySourceResponse>("GetIdentitySource", body, options);
  }

  /** Retrieves information about the specified policy. */
  getPolicy(body: GetPolicyRequest, options?: RequestOptions) {
    return this.request<GetPolicyResponse>("GetPolicy", body, options);
  }

  /** Retrieves details about a policy store. */
  getPolicyStore(body: GetPolicyStoreRequest, options?: RequestOptions) {
    return this.request<GetPolicyStoreResponse>("GetPolicyStore", body, options);
  }

  /** Retrieves details for the specified policy template. */
  getPolicyTemplate(body: GetPolicyTemplateRequest, options?: RequestOptions) {
    return this.request<GetPolicyTemplateResponse>("GetPolicyTemplate", body, options);
  }

  /** Retrieves the schema of the specified policy store. */
  getSchema(body: GetSchemaRequest, options?: RequestOptions) {
    return this.request<GetSchemaResponse>("GetSchema", body, options);
  }

  /** Makes an authorization decision for a request. */
  isAuthorized(body: IsAuthorizedRequest, options?: RequestOptions) {
    return this.request<IsAuthorizedResponse>("IsAuthorized", body, options);
  }

  /** Makes an authorization decision using an external identity token. */
  isAuthorizedWithToken(body: IsAuthorizedWithTokenRequest, options?: RequestOptions) {
    return this.request<IsAuthorizedWithTokenResponse>("IsAuthorizedWithToken", body, options);
  }

  /** Returns a paginated list of identity sources in a policy store. */
  listIdentitySources(body: ListIdentitySourcesRequest, options?: RequestOptions) {
    return this.request<ListIdentitySourcesResponse>(
      "ListIdentitySources",
      body,
      pageOptions(body, options)
    );
  }

  /** Returns a paginated list of policies in a policy store. */
  listPolicies(body: ListPoliciesRequest, options?: RequestOptions) {
    return this.request<ListPoliciesResponse>("ListPolicies", body, pageOptions(body, options));
  }

  /** Returns a paginated list of policy stores in the account. */
  listPolicyStores(body: ListPolicyStoresRequest = {}, options?: RequestOptions) {
    return this.request<ListPolicyStoresResponse>(
      "ListPolicyStores",
      body,
      pageOptions(body, options)
    );
  }

  /** Returns a paginated list of policy templates in a policy store. */
  listPolicyTemplates(body: ListPolicyTemplatesRequest, options?: RequestOptions) {
    return this.request<ListPolicyTemplatesResponse>(
      "ListPolicyTemplates",
      body,
      pageOptions(body, options)
    );
  }

  /** Creates or updates the schema of the specified policy store. */
  putSchema(body: PutSchemaRequest, options?: RequestOptions) {
    return this.request<PutSchemaResponse>("PutSchema", body, options);
  }

  /** Updates the specified identity source. */
  updateIdentitySource(body: UpdateIdentitySourceRequest, options?: RequestOptions) {
    return this.request<UpdateIdentitySourceResponse>("UpdateIdentitySource", body, options);
  }

  /** Modifies a Cedar static policy in the specified policy store. */
  updatePolicy(body: UpdatePolicyRequest, options?: RequestOptions) {
    return this.request<UpdatePolicyResponse>("UpdatePolicy", body, options);
  }

  /** Modifies the validation setting for a policy store. */
  updatePolicyStore(body: UpdatePolicyStoreRequest, options?: RequestOptions) {
    return this.request<UpdatePolicyStoreResponse>("UpdatePolicyStore", body, options);
  }

  /** Updates the specified policy template. */
  updatePolicyTemplate(body: UpdatePolicyTemplateRequest, options?: RequestOptions) {
    return this.request<UpdatePolicyTemplateResponse>("UpdatePolicyTemplate", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: VerifiedPermissionsClientConfig = {}
): VerifiedPermissionsClient {
  return new VerifiedPermissionsClient(config);
}
