/**
 * Zero-dependency TypeScript SDK for the Chrome Policy API
 * (`apisguru-apis-googleapis.com-chromepolicy-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v1/{customer}/policies/files:uploadPolicyFile", operationId: "chromepolicy.media.upload" },
  { method: "POST", path: "/v1/{customer}/policies/groups:batchDelete", operationId: "chromepolicy.customers.policies.groups.batchDelete" },
  { method: "POST", path: "/v1/{customer}/policies/groups:batchModify", operationId: "chromepolicy.customers.policies.groups.batchModify" },
  { method: "POST", path: "/v1/{customer}/policies/groups:listGroupPriorityOrdering", operationId: "chromepolicy.customers.policies.groups.listGroupPriorityOrdering" },
  { method: "POST", path: "/v1/{customer}/policies/groups:updateGroupPriorityOrdering", operationId: "chromepolicy.customers.policies.groups.updateGroupPriorityOrdering" },
  { method: "POST", path: "/v1/{customer}/policies/networks:defineCertificate", operationId: "chromepolicy.customers.policies.networks.defineCertificate" },
  { method: "POST", path: "/v1/{customer}/policies/networks:defineNetwork", operationId: "chromepolicy.customers.policies.networks.defineNetwork" },
  { method: "POST", path: "/v1/{customer}/policies/networks:removeCertificate", operationId: "chromepolicy.customers.policies.networks.removeCertificate" },
  { method: "POST", path: "/v1/{customer}/policies/networks:removeNetwork", operationId: "chromepolicy.customers.policies.networks.removeNetwork" },
  { method: "POST", path: "/v1/{customer}/policies/orgunits:batchInherit", operationId: "chromepolicy.customers.policies.orgunits.batchInherit" },
  { method: "POST", path: "/v1/{customer}/policies/orgunits:batchModify", operationId: "chromepolicy.customers.policies.orgunits.batchModify" },
  { method: "POST", path: "/v1/{customer}/policies:resolve", operationId: "chromepolicy.customers.policies.resolve" },
  { method: "GET", path: "/v1/{name}", operationId: "chromepolicy.customers.policySchemas.get" },
  { method: "GET", path: "/v1/{parent}/policySchemas", operationId: "chromepolicy.customers.policySchemas.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Google API system query parameters supported by every operation. */
export interface GoogleQueryOptions {
  readonly "$.xgafv"?: "1" | "2";
  readonly access_token?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauth_token?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadType?: string;
  readonly upload_protocol?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly query?: GoogleQueryOptions;
}

/** Constructor options for {@link ChromePolicyClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://chromepolicy.googleapis.com/`. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization: Bearer <token>` when provided. */
  accessToken?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Key used to identify the target a policy applies to. */
export interface PolicyTargetKey {
  readonly targetResource?: string;
  readonly additionalTargetKeys?: Record<string, string>;
}

/** A particular value for a policy managed by the service. */
export interface PolicyValue {
  readonly policySchema?: string;
  readonly value?: Record<string, unknown>;
}

/** Additional key names identifying the target of a policy value. */
export interface AdditionalTargetKeyName {
  readonly key?: string;
  readonly keyDescription?: string;
}

/** A network setting containing network configuration. */
export interface NetworkSetting {
  readonly policySchema?: string;
  readonly value?: Record<string, unknown>;
}

/** Request parameters for deleting the policy value of a group target. */
export interface DeleteGroupPolicyRequest {
  readonly policySchema?: string;
  readonly policyTargetKey?: PolicyTargetKey;
}

/** Request parameters for inheriting a policy value from a parent org unit. */
export interface InheritOrgUnitPolicyRequest {
  readonly policySchema?: string;
  readonly policyTargetKey?: PolicyTargetKey;
}

/** Request parameters for modifying a policy value for a group target. */
export interface ModifyGroupPolicyRequest {
  readonly policyTargetKey?: PolicyTargetKey;
  readonly policyValue?: PolicyValue;
  readonly updateMask?: string;
}

/** Request parameters for modifying a policy value for an org unit target. */
export interface ModifyOrgUnitPolicyRequest {
  readonly policyTargetKey?: PolicyTargetKey;
  readonly policyValue?: PolicyValue;
  readonly updateMask?: string;
}

/** Batch request deleting multiple group policy values. */
export interface BatchDeleteGroupPoliciesRequest {
  readonly requests?: readonly DeleteGroupPolicyRequest[];
}

/** Batch request inheriting multiple org unit policy values. */
export interface BatchInheritOrgUnitPoliciesRequest {
  readonly requests?: readonly InheritOrgUnitPolicyRequest[];
}

/** Batch request modifying multiple group policy values. */
export interface BatchModifyGroupPoliciesRequest {
  readonly requests?: readonly ModifyGroupPolicyRequest[];
}

/** Batch request modifying multiple org unit policy values. */
export interface BatchModifyOrgUnitPoliciesRequest {
  readonly requests?: readonly ModifyOrgUnitPolicyRequest[];
}

/** Request for listing an app's group priority ordering. */
export interface ListGroupPriorityOrderingRequest {
  readonly policyNamespace?: string;
  readonly policySchema?: string;
  readonly policyTargetKey?: PolicyTargetKey;
}

/** Response for an app's group priority ordering. */
export interface ListGroupPriorityOrderingResponse {
  readonly groupIds?: readonly string[];
  readonly policyNamespace?: string;
  readonly policySchema?: string;
  readonly policyTargetKey?: PolicyTargetKey;
}

/** Request for updating an app's group priority ordering. */
export interface UpdateGroupPriorityOrderingRequest {
  readonly groupIds?: readonly string[];
  readonly policyNamespace?: string;
  readonly policySchema?: string;
  readonly policyTargetKey?: PolicyTargetKey;
}

/** Request object for creating a certificate. */
export interface DefineCertificateRequest {
  readonly ceritificateName?: string;
  readonly certificate?: string;
  readonly settings?: readonly NetworkSetting[];
  readonly targetResource?: string;
}

/** Response object for creating a certificate. */
export interface DefineCertificateResponse {
  readonly networkId?: string;
  readonly settings?: readonly NetworkSetting[];
  readonly targetResource?: string;
}

/** Request object for creating a network. */
export interface DefineNetworkRequest {
  readonly name?: string;
  readonly settings?: readonly NetworkSetting[];
  readonly targetResource?: string;
}

/** Response object for creating a network. */
export interface DefineNetworkResponse {
  readonly networkId?: string;
  readonly settings?: readonly NetworkSetting[];
  readonly targetResource?: string;
}

/** Request object for removing a certificate. */
export interface RemoveCertificateRequest {
  readonly networkId?: string;
  readonly targetResource?: string;
}

/** Request object for removing a network. */
export interface RemoveNetworkRequest {
  readonly networkId?: string;
  readonly targetResource?: string;
}

/** Response object for removing a certificate. */
export interface RemoveCertificateResponse {
  readonly [key: string]: never;
}

/** Response object for removing a network. */
export interface RemoveNetworkResponse {
  readonly [key: string]: never;
}

/** Request for resolving policy values matching a search query. */
export interface ResolveRequest {
  readonly pageSize?: number;
  readonly pageToken?: string;
  readonly policySchemaFilter?: string;
  readonly policyTargetKey?: PolicyTargetKey;
}

/** The resolved value of a policy for a given target. */
export interface ResolvedPolicy {
  readonly addedSourceKey?: PolicyTargetKey;
  readonly sourceKey?: PolicyTargetKey;
  readonly targetKey?: PolicyTargetKey;
  readonly value?: PolicyValue;
}

/** Response for a resolve request. */
export interface ResolveResponse {
  readonly nextPageToken?: string;
  readonly resolvedPolicies?: readonly ResolvedPolicy[];
}

/** Represents a whole or partial calendar date. */
export interface TypeDate {
  readonly day?: number;
  readonly month?: number;
  readonly year?: number;
}

/** Lifecycle information of a policy. */
export interface PolicyApiLifecycle {
  readonly deprecatedInFavorOf?: readonly string[];
  readonly description?: string;
  readonly endSupport?: TypeDate;
  readonly policyApiLifecycleStage?: string;
  readonly scheduledToDeprecatePolicies?: readonly string[];
}

/** Constraint on upper and/or lower bounds of a numeric field. */
export interface NumericRangeConstraint {
  readonly maximum?: string;
  readonly minimum?: string;
}

/** Constraints on the uploaded file of a file policy. */
export interface UploadedFileConstraints {
  readonly sizeLimitBytes?: string;
  readonly supportedContentTypes?: readonly string[];
}

/** Information about any range constraints. */
export interface FieldConstraints {
  readonly numericRangeConstraint?: NumericRangeConstraint;
  readonly uploadedFileConstraints?: UploadedFileConstraints;
}

/** Field and value another field depends on. */
export interface PolicySchemaFieldDependencies {
  readonly sourceField?: string;
  readonly sourceFieldValue?: string;
}

/** Known value allowed for a field of a policy schema. */
export interface PolicySchemaFieldKnownValueDescription {
  readonly description?: string;
  readonly fieldDependencies?: readonly PolicySchemaFieldDependencies[];
  readonly value?: string;
}

/** Required items triggered by a field value. */
export interface PolicySchemaRequiredItems {
  readonly fieldConditions?: readonly string[];
  readonly requiredFields?: readonly string[];
}

/** Detailed information for a field of a policy schema. */
export interface PolicySchemaFieldDescription {
  readonly defaultValue?: unknown;
  readonly description?: string;
  readonly field?: string;
  readonly fieldConstraints?: FieldConstraints;
  readonly fieldDependencies?: readonly PolicySchemaFieldDependencies[];
  readonly fieldDescription?: string;
  readonly inputConstraint?: string;
  readonly knownValueDescriptions?: readonly PolicySchemaFieldKnownValueDescription[];
  readonly name?: string;
  readonly nestedFieldDescriptions?: readonly PolicySchemaFieldDescription[];
  readonly requiredItems?: readonly PolicySchemaRequiredItems[];
}

/** Special notice message for a value of a policy schema field. */
export interface PolicySchemaNoticeDescription {
  readonly acknowledgementRequired?: boolean;
  readonly field?: string;
  readonly noticeMessage?: string;
  readonly noticeValue?: string;
}

/** Describes a field within a proto message. */
export interface FieldDescriptorProto {
  readonly defaultValue?: string;
  readonly jsonName?: string;
  readonly label?: string;
  readonly name?: string;
  readonly number?: number;
  readonly oneofIndex?: number;
  readonly proto3Optional?: boolean;
  readonly type?: string;
  readonly typeName?: string;
}

/** Describes an enum value. */
export interface EnumValueDescriptorProto {
  readonly name?: string;
  readonly number?: number;
}

/** Describes an enum type. */
export interface EnumDescriptorProto {
  readonly name?: string;
  readonly value?: readonly EnumValueDescriptorProto[];
}

/** Describes a oneof. */
export interface OneofDescriptorProto {
  readonly name?: string;
}

/** Describes a message type. */
export interface DescriptorProto {
  readonly enumType?: readonly EnumDescriptorProto[];
  readonly field?: readonly FieldDescriptorProto[];
  readonly name?: string;
  readonly nestedType?: readonly DescriptorProto[];
  readonly oneofDecl?: readonly OneofDescriptorProto[];
}

/** Describes a complete .proto file. */
export interface FileDescriptorProto {
  readonly editionDeprecated?: string;
  readonly enumType?: readonly EnumDescriptorProto[];
  readonly messageType?: readonly DescriptorProto[];
  readonly name?: string;
  readonly package?: string;
  readonly syntax?: string;
}

/** Resource representing a policy schema. */
export interface PolicySchema {
  readonly accessRestrictions?: readonly string[];
  readonly additionalTargetKeyNames?: readonly AdditionalTargetKeyName[];
  readonly categoryTitle?: string;
  readonly definition?: FileDescriptorProto;
  readonly fieldDescriptions?: readonly PolicySchemaFieldDescription[];
  readonly name?: string;
  readonly notices?: readonly PolicySchemaNoticeDescription[];
  readonly policyApiLifecycle?: PolicyApiLifecycle;
  readonly policyDescription?: string;
  readonly schemaName?: string;
  readonly supportUri?: string;
  readonly supportedPlatforms?: readonly string[];
  readonly validTargetResources?: readonly string[];
}

/** Response message for listing policy schemas that match a filter. */
export interface ListPolicySchemasResponse {
  readonly nextPageToken?: string;
  readonly policySchemas?: readonly PolicySchema[];
}

/** Request message for uploading a file for a policy. */
export interface UploadPolicyFileRequest {
  readonly policyField?: string;
}

/** Response message for downloading an uploaded file. */
export interface UploadPolicyFileResponse {
  readonly downloadUri?: string;
}

/** A generic empty message. */
export interface ProtobufEmpty {
  readonly [key: string]: never;
}

const DEFAULT_BASE_URL = "https://chromepolicy.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (/[\\\u0000-\u001f]/.test(raw) || raw.split("/").includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Chrome Policy API.
 *
 * @example
 * const client = new ChromePolicyClient({ accessToken: token });
 * const schemas = await client.listPolicySchemas("customers/my_customer");
 */
export class ChromePolicyClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: GoogleQueryOptions
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v1/{customer}/policies/files:uploadPolicyFile` */
  uploadPolicyFile(
    customer: string,
    body: UploadPolicyFileRequest,
    options: RequestOptions = {}
  ): Promise<UploadPolicyFileResponse> {
    return this.request<UploadPolicyFileResponse>(
      "POST",
      "/v1/{customer}/policies/files:uploadPolicyFile",
      { customer },
      body,
      options,
      "application/octet-stream"
    );
  }

  /** `POST /v1/{customer}/policies/groups:batchDelete` */
  batchDeleteGroupPolicies(
    customer: string,
    body: BatchDeleteGroupPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<ProtobufEmpty> {
    return this.request<ProtobufEmpty>("POST", "/v1/{customer}/policies/groups:batchDelete", { customer }, body, options);
  }

  /** `POST /v1/{customer}/policies/groups:batchModify` */
  batchModifyGroupPolicies(
    customer: string,
    body: BatchModifyGroupPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<ProtobufEmpty> {
    return this.request<ProtobufEmpty>("POST", "/v1/{customer}/policies/groups:batchModify", { customer }, body, options);
  }

  /** `POST /v1/{customer}/policies/groups:listGroupPriorityOrdering` */
  listGroupPriorityOrdering(
    customer: string,
    body: ListGroupPriorityOrderingRequest,
    options: RequestOptions = {}
  ): Promise<ListGroupPriorityOrderingResponse> {
    return this.request<ListGroupPriorityOrderingResponse>(
      "POST",
      "/v1/{customer}/policies/groups:listGroupPriorityOrdering",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/groups:updateGroupPriorityOrdering` */
  updateGroupPriorityOrdering(
    customer: string,
    body: UpdateGroupPriorityOrderingRequest,
    options: RequestOptions = {}
  ): Promise<ProtobufEmpty> {
    return this.request<ProtobufEmpty>(
      "POST",
      "/v1/{customer}/policies/groups:updateGroupPriorityOrdering",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/networks:defineCertificate` */
  defineCertificate(
    customer: string,
    body: DefineCertificateRequest,
    options: RequestOptions = {}
  ): Promise<DefineCertificateResponse> {
    return this.request<DefineCertificateResponse>(
      "POST",
      "/v1/{customer}/policies/networks:defineCertificate",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/networks:defineNetwork` */
  defineNetwork(
    customer: string,
    body: DefineNetworkRequest,
    options: RequestOptions = {}
  ): Promise<DefineNetworkResponse> {
    return this.request<DefineNetworkResponse>(
      "POST",
      "/v1/{customer}/policies/networks:defineNetwork",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/networks:removeCertificate` */
  removeCertificate(
    customer: string,
    body: RemoveCertificateRequest,
    options: RequestOptions = {}
  ): Promise<RemoveCertificateResponse> {
    return this.request<RemoveCertificateResponse>(
      "POST",
      "/v1/{customer}/policies/networks:removeCertificate",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/networks:removeNetwork` */
  removeNetwork(
    customer: string,
    body: RemoveNetworkRequest,
    options: RequestOptions = {}
  ): Promise<RemoveNetworkResponse> {
    return this.request<RemoveNetworkResponse>(
      "POST",
      "/v1/{customer}/policies/networks:removeNetwork",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/orgunits:batchInherit` */
  batchInheritOrgUnitPolicies(
    customer: string,
    body: BatchInheritOrgUnitPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<ProtobufEmpty> {
    return this.request<ProtobufEmpty>(
      "POST",
      "/v1/{customer}/policies/orgunits:batchInherit",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies/orgunits:batchModify` */
  batchModifyOrgUnitPolicies(
    customer: string,
    body: BatchModifyOrgUnitPoliciesRequest,
    options: RequestOptions = {}
  ): Promise<ProtobufEmpty> {
    return this.request<ProtobufEmpty>(
      "POST",
      "/v1/{customer}/policies/orgunits:batchModify",
      { customer },
      body,
      options
    );
  }

  /** `POST /v1/{customer}/policies:resolve` */
  resolvePolicies(customer: string, body: ResolveRequest, options: RequestOptions = {}): Promise<ResolveResponse> {
    return this.request<ResolveResponse>("POST", "/v1/{customer}/policies:resolve", { customer }, body, options);
  }

  /** `GET /v1/{name}` */
  getPolicySchema(name: string, options: RequestOptions = {}): Promise<PolicySchema> {
    return this.request<PolicySchema>("GET", "/v1/{name}", { name }, undefined, options);
  }

  /** `GET /v1/{parent}/policySchemas` */
  listPolicySchemas(
    parent: string,
    params: { readonly filter?: string; readonly pageSize?: number; readonly pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListPolicySchemasResponse> {
    return this.request<ListPolicySchemasResponse>(
      "GET",
      "/v1/{parent}/policySchemas",
      { parent },
      undefined,
      {
        signal: options.signal,
        query: { ...options.query, ...params },
      }
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions,
    contentType = "application/json"
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", contentType);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ChromePolicyClient(options)`. */
export function createClient(options: ClientOptions = {}): ChromePolicyClient {
  return new ChromePolicyClient(options);
}
