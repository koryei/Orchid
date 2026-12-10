/**
 * Zero-dependency TypeScript SDK for the Amazon OpenSearch Service Serverless
 * API (aoss, 2021-11-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-opensearchserverless-2021-11-01-openapi.json`
 * is exposed as a typed method and listed in {@link SDK_ENDPOINTS}.
 */
import { appendQuery, resolveSameOrigin } from "./url";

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
  signal?: AbortSignal;
}

/** Configuration for {@link OpenSearchServerlessClient}. */
export interface OpenSearchServerlessClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class OpenSearchServerlessApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "OpenSearchServerlessApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://aoss.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Epoch-millisecond timestamp. */
export type Long = number;
/** A string value. */
export type String_ = string;
/** A policy or configuration name. */
export type PolicyName = string;
/** A policy or configuration version (base64 token). */
export type PolicyVersion = string;
/** A JSON policy document serialized as a string. */
export type Document = JsonObject;
/** A JSON policy document as submitted by callers. */
export type PolicyDocument = string;
/** A collection identifier. */
export type CollectionId = string;
/** A collection name. */
export type CollectionName = string;
/** A VPC endpoint identifier. */
export type VpcEndpointId = string;
/** A VPC endpoint name. */
export type VpcEndpointName = string;
/** A security configuration identifier. */
export type SecurityConfigId = string;
/** An Amazon Resource Name. */
export type Arn = string;
/** An idempotency token. */
export type ClientToken = string;
/** A pagination token. */
export type NextToken = string;
/** A tag key. */
export type TagKey = string;
/** A tag value. */
export type TagValue = string;
/** A single key/value tag. */
export interface Tag {
  key: TagKey;
  value: TagValue;
}
/** A list of tags. */
export type Tags = Tag[];
/** A list of tag keys. */
export type TagKeys = TagKey[];

/** Current status of a collection. */
export type CollectionStatus = "CREATING" | "DELETING" | "ACTIVE" | "FAILED";
/** Type of a collection. */
export type CollectionType = "SEARCH" | "TIMESERIES" | "VECTORSEARCH";
/** Status of a VPC endpoint. */
export type VpcEndpointStatus = "PENDING" | "DELETING" | "ACTIVE" | "FAILED";
/** Type of an access policy. */
export type AccessPolicyType = "data";
/** Type of a security policy. */
export type SecurityPolicyType = "encryption" | "network";
/** Type of a security configuration. */
export type SecurityConfigType = "saml";

/** Details about an OpenSearch Serverless collection. */
export interface CollectionDetail {
  arn?: Arn;
  collectionEndpoint?: string;
  createdDate?: Long;
  dashboardEndpoint?: string;
  description?: string;
  id?: CollectionId;
  kmsKeyArn?: string;
  lastModifiedDate?: Long;
  name?: CollectionName;
  status?: CollectionStatus;
  type?: CollectionType;
}

/** Error information for a collection request. */
export interface CollectionErrorDetail {
  errorCode?: string;
  errorMessage?: string;
  id?: CollectionId;
  name?: CollectionName;
}

/** Summary of an OpenSearch Serverless collection. */
export interface CollectionSummary {
  arn?: Arn;
  id?: CollectionId;
  name?: CollectionName;
  status?: CollectionStatus;
}

/** Filters accepted by collection list requests. */
export interface CollectionFilters {
  name?: CollectionName;
  status?: CollectionStatus;
}

/** Details about a data access policy. */
export interface AccessPolicyDetail {
  createdDate?: Long;
  description?: string;
  lastModifiedDate?: Long;
  name?: PolicyName;
  policy?: Document;
  policyVersion?: PolicyVersion;
  type?: AccessPolicyType;
}

/** Summary of a data access policy. */
export interface AccessPolicySummary {
  createdDate?: Long;
  description?: string;
  lastModifiedDate?: Long;
  name?: PolicyName;
  policyVersion?: PolicyVersion;
  type?: AccessPolicyType;
}

/** Details about a security policy. */
export interface SecurityPolicyDetail {
  createdDate?: Long;
  description?: string;
  lastModifiedDate?: Long;
  name?: PolicyName;
  policy?: Document;
  policyVersion?: PolicyVersion;
  type?: SecurityPolicyType;
}

/** Summary of a security policy. */
export interface SecurityPolicySummary {
  createdDate?: Long;
  description?: string;
  lastModifiedDate?: Long;
  name?: PolicyName;
  policyVersion?: PolicyVersion;
  type?: SecurityPolicyType;
}

/** SAML options for a security configuration. */
export interface SamlConfigOptions {
  groupAttribute?: string;
  metadata: string;
  sessionTimeout?: number;
  userAttribute?: string;
}

/** Details about a security configuration. */
export interface SecurityConfigDetail {
  configVersion?: PolicyVersion;
  createdDate?: Long;
  description?: string;
  id?: SecurityConfigId;
  lastModifiedDate?: Long;
  samlOptions?: SamlConfigOptions;
  type?: SecurityConfigType;
}

/** Summary of a security configuration. */
export interface SecurityConfigSummary {
  configVersion?: PolicyVersion;
  createdDate?: Long;
  description?: string;
  id?: SecurityConfigId;
  lastModifiedDate?: Long;
  type?: SecurityConfigType;
}

/** Capacity limits for all collections in the account. */
export interface CapacityLimits {
  maxIndexingCapacityInOCU?: number;
  maxSearchCapacityInOCU?: number;
}

/** Account-level settings. */
export interface AccountSettingsDetail {
  capacityLimits?: CapacityLimits;
}

/** Details about a VPC endpoint. */
export interface VpcEndpointDetail {
  createdDate?: Long;
  id?: VpcEndpointId;
  name?: VpcEndpointName;
  securityGroupIds?: string[];
  status?: VpcEndpointStatus;
  subnetIds?: string[];
  vpcId?: string;
}

/** Summary of a VPC endpoint. */
export interface VpcEndpointSummary {
  id?: VpcEndpointId;
  name?: VpcEndpointName;
  status?: VpcEndpointStatus;
}

/** Error information for a VPC endpoint request. */
export interface VpcEndpointErrorDetail {
  errorCode?: string;
  errorMessage?: string;
  id?: VpcEndpointId;
}

/** Filters accepted by VPC endpoint list requests. */
export interface VpcEndpointFilters {
  status?: VpcEndpointStatus;
}

/** Pagination query parameters shared by list operations. */
export interface PaginationQuery {
  maxResults?: number;
  nextToken?: NextToken;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.BatchGetCollection", operationId: "BatchGetCollection" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.BatchGetVpcEndpoint", operationId: "BatchGetVpcEndpoint" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.CreateAccessPolicy", operationId: "CreateAccessPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.CreateCollection", operationId: "CreateCollection" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.CreateSecurityConfig", operationId: "CreateSecurityConfig" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.CreateSecurityPolicy", operationId: "CreateSecurityPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.CreateVpcEndpoint", operationId: "CreateVpcEndpoint" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.DeleteAccessPolicy", operationId: "DeleteAccessPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.DeleteCollection", operationId: "DeleteCollection" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.DeleteSecurityConfig", operationId: "DeleteSecurityConfig" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.DeleteSecurityPolicy", operationId: "DeleteSecurityPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.DeleteVpcEndpoint", operationId: "DeleteVpcEndpoint" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.GetAccessPolicy", operationId: "GetAccessPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.GetAccountSettings", operationId: "GetAccountSettings" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.GetPoliciesStats", operationId: "GetPoliciesStats" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.GetSecurityConfig", operationId: "GetSecurityConfig" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.GetSecurityPolicy", operationId: "GetSecurityPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.ListAccessPolicies", operationId: "ListAccessPolicies" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.ListCollections", operationId: "ListCollections" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.ListSecurityConfigs", operationId: "ListSecurityConfigs" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.ListSecurityPolicies", operationId: "ListSecurityPolicies" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.ListVpcEndpoints", operationId: "ListVpcEndpoints" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.TagResource", operationId: "TagResource" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UntagResource", operationId: "UntagResource" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UpdateAccessPolicy", operationId: "UpdateAccessPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UpdateAccountSettings", operationId: "UpdateAccountSettings" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UpdateCollection", operationId: "UpdateCollection" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UpdateSecurityConfig", operationId: "UpdateSecurityConfig" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UpdateSecurityPolicy", operationId: "UpdateSecurityPolicy" },
  { method: "POST", path: "/#X-Amz-Target=OpenSearchServerless.UpdateVpcEndpoint", operationId: "UpdateVpcEndpoint" },
] as const satisfies readonly EndpointSpec[];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon OpenSearch Service Serverless API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class OpenSearchServerlessClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: OpenSearchServerlessClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://aoss.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `OpenSearchServerless.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method: "POST", headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new OpenSearchServerlessApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof OpenSearchServerlessApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Returns attributes for one or more collections. */
  batchGetCollection(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("BatchGetCollection", "/#X-Amz-Target=OpenSearchServerless.BatchGetCollection", body, options);
  }

  /** Returns attributes for one or more VPC endpoints. */
  batchGetVpcEndpoint(body: JsonObject & { ids: VpcEndpointId[] }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("BatchGetVpcEndpoint", "/#X-Amz-Target=OpenSearchServerless.BatchGetVpcEndpoint", body, options);
  }

  /** Creates a data access policy. */
  createAccessPolicy(body: JsonObject & { name: PolicyName; policy: PolicyDocument; type: AccessPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateAccessPolicy", "/#X-Amz-Target=OpenSearchServerless.CreateAccessPolicy", body, options);
  }

  /** Creates a new collection. */
  createCollection(body: JsonObject & { name: CollectionName }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateCollection", "/#X-Amz-Target=OpenSearchServerless.CreateCollection", body, options);
  }

  /** Specifies a security configuration. */
  createSecurityConfig(body: JsonObject & { name: string; type: SecurityConfigType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateSecurityConfig", "/#X-Amz-Target=OpenSearchServerless.CreateSecurityConfig", body, options);
  }

  /** Creates a security policy. */
  createSecurityPolicy(body: JsonObject & { name: PolicyName; policy: PolicyDocument; type: SecurityPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateSecurityPolicy", "/#X-Amz-Target=OpenSearchServerless.CreateSecurityPolicy", body, options);
  }

  /** Creates an interface VPC endpoint. */
  createVpcEndpoint(body: JsonObject & { name: VpcEndpointName; subnetIds: string[]; vpcId: string }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("CreateVpcEndpoint", "/#X-Amz-Target=OpenSearchServerless.CreateVpcEndpoint", body, options);
  }

  /** Deletes an access policy. */
  deleteAccessPolicy(body: JsonObject & { name: PolicyName; type: AccessPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteAccessPolicy", "/#X-Amz-Target=OpenSearchServerless.DeleteAccessPolicy", body, options);
  }

  /** Deletes a collection. */
  deleteCollection(body: JsonObject & { id: CollectionId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteCollection", "/#X-Amz-Target=OpenSearchServerless.DeleteCollection", body, options);
  }

  /** Deletes a security configuration. */
  deleteSecurityConfig(body: JsonObject & { id: SecurityConfigId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteSecurityConfig", "/#X-Amz-Target=OpenSearchServerless.DeleteSecurityConfig", body, options);
  }

  /** Deletes a security policy. */
  deleteSecurityPolicy(body: JsonObject & { name: PolicyName; type: SecurityPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteSecurityPolicy", "/#X-Amz-Target=OpenSearchServerless.DeleteSecurityPolicy", body, options);
  }

  /** Deletes a VPC endpoint. */
  deleteVpcEndpoint(body: JsonObject & { id: VpcEndpointId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteVpcEndpoint", "/#X-Amz-Target=OpenSearchServerless.DeleteVpcEndpoint", body, options);
  }

  /** Returns an access policy. */
  getAccessPolicy(body: JsonObject & { name: PolicyName; type: AccessPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetAccessPolicy", "/#X-Amz-Target=OpenSearchServerless.GetAccessPolicy", body, options);
  }

  /** Returns account-level settings. */
  getAccountSettings(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetAccountSettings", "/#X-Amz-Target=OpenSearchServerless.GetAccountSettings", body, options);
  }

  /** Returns statistics about policies and configurations. */
  getPoliciesStats(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetPoliciesStats", "/#X-Amz-Target=OpenSearchServerless.GetPoliciesStats", body, options);
  }

  /** Returns information about a security configuration. */
  getSecurityConfig(body: JsonObject & { id: SecurityConfigId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetSecurityConfig", "/#X-Amz-Target=OpenSearchServerless.GetSecurityConfig", body, options);
  }

  /** Returns information about a security policy. */
  getSecurityPolicy(body: JsonObject & { name: PolicyName; type: SecurityPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GetSecurityPolicy", "/#X-Amz-Target=OpenSearchServerless.GetSecurityPolicy", body, options);
  }

  /** Lists access policies. */
  listAccessPolicies(body: JsonObject & { type: AccessPolicyType }, query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery("/#X-Amz-Target=OpenSearchServerless.ListAccessPolicies", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<JsonObject>("ListAccessPolicies", path, body, options);
  }

  /** Lists collections. */
  listCollections(body: JsonObject = {}, query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery("/#X-Amz-Target=OpenSearchServerless.ListCollections", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<JsonObject>("ListCollections", path, body, options);
  }

  /** Lists security configurations. */
  listSecurityConfigs(body: JsonObject & { type: SecurityConfigType }, query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery("/#X-Amz-Target=OpenSearchServerless.ListSecurityConfigs", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<JsonObject>("ListSecurityConfigs", path, body, options);
  }

  /** Lists security policies. */
  listSecurityPolicies(body: JsonObject & { type: SecurityPolicyType }, query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery("/#X-Amz-Target=OpenSearchServerless.ListSecurityPolicies", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<JsonObject>("ListSecurityPolicies", path, body, options);
  }

  /** Returns the tags for a resource. */
  listTagsForResource(body: JsonObject & { resourceArn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("ListTagsForResource", "/#X-Amz-Target=OpenSearchServerless.ListTagsForResource", body, options);
  }

  /** Lists VPC endpoints. */
  listVpcEndpoints(body: JsonObject = {}, query: PaginationQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    const path = appendQuery("/#X-Amz-Target=OpenSearchServerless.ListVpcEndpoints", {
      maxResults: query.maxResults,
      nextToken: query.nextToken,
    });
    return this.request<JsonObject>("ListVpcEndpoints", path, body, options);
  }

  /** Associates tags with a resource. */
  tagResource(body: JsonObject & { resourceArn: Arn; tags: Tags }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("TagResource", "/#X-Amz-Target=OpenSearchServerless.TagResource", body, options);
  }

  /** Removes tags from a resource. */
  untagResource(body: JsonObject & { resourceArn: Arn; tagKeys: TagKeys }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UntagResource", "/#X-Amz-Target=OpenSearchServerless.UntagResource", body, options);
  }

  /** Updates an access policy. */
  updateAccessPolicy(body: JsonObject & { name: PolicyName; policyVersion: PolicyVersion; type: AccessPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateAccessPolicy", "/#X-Amz-Target=OpenSearchServerless.UpdateAccessPolicy", body, options);
  }

  /** Updates account settings. */
  updateAccountSettings(body: JsonObject = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateAccountSettings", "/#X-Amz-Target=OpenSearchServerless.UpdateAccountSettings", body, options);
  }

  /** Updates a collection. */
  updateCollection(body: JsonObject & { id: CollectionId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateCollection", "/#X-Amz-Target=OpenSearchServerless.UpdateCollection", body, options);
  }

  /** Updates a security configuration. */
  updateSecurityConfig(body: JsonObject & { configVersion: PolicyVersion; id: SecurityConfigId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateSecurityConfig", "/#X-Amz-Target=OpenSearchServerless.UpdateSecurityConfig", body, options);
  }

  /** Updates a security policy. */
  updateSecurityPolicy(body: JsonObject & { name: PolicyName; policyVersion: PolicyVersion; type: SecurityPolicyType }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateSecurityPolicy", "/#X-Amz-Target=OpenSearchServerless.UpdateSecurityPolicy", body, options);
  }

  /** Updates a VPC endpoint. */
  updateVpcEndpoint(body: JsonObject & { id: VpcEndpointId }, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateVpcEndpoint", "/#X-Amz-Target=OpenSearchServerless.UpdateVpcEndpoint", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: OpenSearchServerlessClientConfig = {}): OpenSearchServerlessClient {
  return new OpenSearchServerlessClient(config);
}
