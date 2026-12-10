/**
 * Zero-dependency TypeScript SDK for the AWS Resource Access Manager (RAM)
 * API, version 2018-01-04.
 *
 * Pure Web Standards only: fetch, URL, URLSearchParams, Headers and
 * AbortController. The service speaks the AWS JSON 1.1 protocol, so every
 * operation is a request to a dedicated path with a JSON body, matching
 * `specs/valid/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi.json`.
 */
import { appendQuery, resolveSameOrigin, stripFragment } from "./url";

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

/** Configuration for {@link RamClient}. */
export interface RamClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class RamApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RamApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ram.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name. */
export type Arn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Unique, case-sensitive idempotency key. */
export type ClientToken = string;
/** Maximum page size, 1 to 500. */
export type MaxResults = number;

/** Owner of a resource share, relative to the caller. */
export type ResourceOwner = "SELF" | "OTHER-ACCOUNTS";
/** Lifecycle status of a resource share. */
export type ResourceShareStatus = "PENDING" | "ACTIVE" | "FAILED" | "DELETING" | "DELETED";
/** Lifecycle status of a principal or resource association. */
export type ResourceShareAssociationStatus =
  | "ASSOCIATING"
  | "ASSOCIATED"
  | "FAILED"
  | "DISASSOCIATING"
  | "DISASSOCIATED";
/** Kind of association between a resource share and an entity. */
export type ResourceShareAssociationType = "PRINCIPAL" | "RESOURCE";
/** Status of a resource share invitation. */
export type ResourceShareInvitationStatus = "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
/** Feature set of a resource share. */
export type ResourceShareFeatureSet =
  | "CREATED_FROM_POLICY"
  | "PROMOTING_TO_STANDARD"
  | "STANDARD";
/** Kind of managed permission. */
export type PermissionType = "CUSTOMER_MANAGED" | "AWS_MANAGED";
/** Filter for {@link RamClient.listPermissions}. */
export type PermissionTypeFilter = "ALL" | "AWS_MANAGED" | "CUSTOMER_MANAGED";
/** Feature set of a managed permission. */
export type PermissionFeatureSet = "CREATED_FROM_POLICY" | "PROMOTING_TO_STANDARD" | "STANDARD";
/** Attachment status of a managed permission version. */
export type PermissionStatus = "ATTACHABLE" | "UNATTACHABLE" | "DELETING" | "DELETED";
/** Scope filter for resource types and resources. */
export type ResourceRegionScopeFilter = "ALL" | "REGIONAL" | "GLOBAL";
/** Status of an asynchronous permission replacement task. */
export type ReplacePermissionAssociationsWorkStatus = "IN_PROGRESS" | "COMPLETED" | "FAILED";

/** A tag attached to a resource share or managed permission. */
export interface Tag {
  key?: string;
  value?: string;
}

/** A tag key plus the values that satisfy a filter. */
export interface TagFilter {
  tagKey?: string;
  tagValues?: string[];
}

/** A resource share as returned by the API. */
export interface ResourceShare {
  resourceShareArn?: Arn;
  name?: string;
  owningAccountId?: string;
  allowExternalPrincipals?: boolean;
  status?: ResourceShareStatus;
  statusMessage?: string;
  tags?: Tag[];
  creationTime?: string;
  lastUpdatedTime?: string;
  featureSet?: ResourceShareFeatureSet;
}

/** An association between a resource share and a principal or resource. */
export interface ResourceShareAssociation {
  resourceShareArn?: Arn;
  resourceShareName?: string;
  associatedEntity?: string;
  associationType?: ResourceShareAssociationType;
  status?: ResourceShareAssociationStatus;
  statusMessage?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
  external?: boolean;
}

/** An invitation for an account to join a resource share. */
export interface ResourceShareInvitation {
  resourceShareInvitationArn?: Arn;
  resourceShareName?: string;
  resourceShareArn?: Arn;
  senderAccountId?: string;
  receiverAccountId?: string;
  invitationTimestamp?: string;
  status?: ResourceShareInvitationStatus;
  resourceShareAssociations?: ResourceShareAssociation[];
  receiverArn?: Arn;
}

/** A principal that shares or is shared a resource. */
export interface Principal {
  id?: string;
  resourceShareArn?: Arn;
  creationTime?: string;
  lastUpdatedTime?: string;
  external?: boolean;
}

/** A shareable resource. */
export interface Resource {
  arn?: Arn;
  type?: string;
  resourceShareArn?: Arn;
  resourceShareName?: string;
  status?: string;
  statusMessage?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
  resourceRegionScope?: string;
}

/** Summary of a managed permission. */
export interface ResourceSharePermissionSummary {
  arn?: Arn;
  version?: string;
  defaultVersion?: boolean;
  name?: string;
  resourceType?: string;
  status?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
  isResourceTypeDefault?: boolean;
  permissionType?: PermissionType;
  featureSet?: PermissionFeatureSet;
  tags?: Tag[];
}

/** Full detail of a managed permission, including its policy text. */
export interface ResourceSharePermissionDetail extends ResourceSharePermissionSummary {
  permission?: string;
}

/** A managed permission associated with a resource share. */
export interface AssociatedPermission {
  arn?: Arn;
  permissionVersion?: string;
  defaultVersion?: boolean;
  resourceType?: string;
  status?: string;
  featureSet?: PermissionFeatureSet;
  lastUpdatedTime?: string;
  resourceShareArn?: Arn;
}

/** An asynchronous permission replacement task. */
export interface ReplacePermissionAssociationsWork {
  id?: string;
  fromPermissionArn?: Arn;
  fromPermissionVersion?: string;
  toPermissionArn?: Arn;
  toPermissionVersion?: string;
  status?: ReplacePermissionAssociationsWorkStatus;
  statusMessage?: string;
  creationTime?: string;
  lastUpdatedTime?: string;
}

/** A shareable resource type and the service it belongs to. */
export interface ServiceNameAndResourceType {
  resourceType?: string;
  serviceName?: string;
  resourceRegionScope?: string;
}

/** Body of `AcceptResourceShareInvitation`. */
export interface AcceptResourceShareInvitationRequest extends JsonObject {
  resourceShareInvitationArn: Arn;
  clientToken?: ClientToken;
}

/** Response of `AcceptResourceShareInvitation`. */
export interface AcceptResourceShareInvitationResponse extends JsonObject {
  resourceShareInvitation?: ResourceShareInvitation;
  clientToken?: ClientToken;
}

/** Body of `AssociateResourceShare`. */
export interface AssociateResourceShareRequest extends JsonObject {
  resourceShareArn: Arn;
  resourceArns?: Arn[];
  principals?: string[];
  clientToken?: ClientToken;
  sources?: string[];
}

/** Response of `AssociateResourceShare`. */
export interface AssociateResourceShareResponse extends JsonObject {
  resourceShareAssociations?: ResourceShareAssociation[];
  clientToken?: ClientToken;
}

/** Body of `AssociateResourceSharePermission`. */
export interface AssociateResourceSharePermissionRequest extends JsonObject {
  resourceShareArn: Arn;
  permissionArn: Arn;
  replace?: boolean;
  clientToken?: ClientToken;
  permissionVersion?: number;
}

/** Response of `AssociateResourceSharePermission`. */
export interface AssociateResourceSharePermissionResponse extends JsonObject {
  returnValue?: boolean;
  clientToken?: ClientToken;
}

/** Body of `CreatePermission`. */
export interface CreatePermissionRequest extends JsonObject {
  name: string;
  resourceType: string;
  policyTemplate: string;
  clientToken?: ClientToken;
  tags?: Tag[];
}

/** Response of `CreatePermission`. */
export interface CreatePermissionResponse extends JsonObject {
  permission?: ResourceSharePermissionSummary;
  clientToken?: ClientToken;
}

/** Body of `CreatePermissionVersion`. */
export interface CreatePermissionVersionRequest extends JsonObject {
  permissionArn: Arn;
  policyTemplate: string;
  clientToken?: ClientToken;
}

/** Response of `CreatePermissionVersion`. */
export interface CreatePermissionVersionResponse extends JsonObject {
  permission?: ResourceSharePermissionDetail;
  clientToken?: ClientToken;
}

/** Body of `CreateResourceShare`. */
export interface CreateResourceShareRequest extends JsonObject {
  name: string;
  resourceArns?: Arn[];
  principals?: string[];
  tags?: Tag[];
  allowExternalPrincipals?: boolean;
  clientToken?: ClientToken;
  permissionArns?: Arn[];
  sources?: string[];
}

/** Response of `CreateResourceShare`. */
export interface CreateResourceShareResponse extends JsonObject {
  resourceShare?: ResourceShare;
  clientToken?: ClientToken;
}

/** Query parameters of `DeletePermission`. */
export interface DeletePermissionRequest extends JsonObject {
  permissionArn: Arn;
  clientToken?: ClientToken;
}

/** Response of `DeletePermission`. */
export interface DeletePermissionResponse extends JsonObject {
  returnValue?: boolean;
  clientToken?: ClientToken;
  permissionStatus?: PermissionStatus;
}

/** Query parameters of `DeletePermissionVersion`. */
export interface DeletePermissionVersionRequest extends JsonObject {
  permissionArn: Arn;
  permissionVersion: number;
  clientToken?: ClientToken;
}

/** Response of `DeletePermissionVersion`. */
export interface DeletePermissionVersionResponse extends JsonObject {
  returnValue?: boolean;
  clientToken?: ClientToken;
  permissionStatus?: PermissionStatus;
}

/** Query parameters of `DeleteResourceShare`. */
export interface DeleteResourceShareRequest extends JsonObject {
  resourceShareArn: Arn;
  clientToken?: ClientToken;
}

/** Response of `DeleteResourceShare`. */
export interface DeleteResourceShareResponse extends JsonObject {
  returnValue?: boolean;
  clientToken?: ClientToken;
}

/** Body of `DisassociateResourceShare`. */
export interface DisassociateResourceShareRequest extends JsonObject {
  resourceShareArn: Arn;
  resourceArns?: Arn[];
  principals?: string[];
  clientToken?: ClientToken;
  sources?: string[];
}

/** Response of `DisassociateResourceShare`. */
export interface DisassociateResourceShareResponse extends JsonObject {
  resourceShareAssociations?: ResourceShareAssociation[];
  clientToken?: ClientToken;
}

/** Body of `DisassociateResourceSharePermission`. */
export interface DisassociateResourceSharePermissionRequest extends JsonObject {
  resourceShareArn: Arn;
  permissionArn: Arn;
  clientToken?: ClientToken;
}

/** Response of `DisassociateResourceSharePermission`. */
export interface DisassociateResourceSharePermissionResponse extends JsonObject {
  returnValue?: boolean;
  clientToken?: ClientToken;
}

/** Response of `EnableSharingWithAwsOrganization`. */
export interface EnableSharingWithAwsOrganizationResponse extends JsonObject {
  returnValue?: boolean;
}

/** Body of `GetPermission`. */
export interface GetPermissionRequest extends JsonObject {
  permissionArn: Arn;
  permissionVersion?: number;
}

/** Response of `GetPermission`. */
export interface GetPermissionResponse extends JsonObject {
  permission?: ResourceSharePermissionDetail;
}

/** Body of `GetResourcePolicies`. */
export interface GetResourcePoliciesRequest extends JsonObject {
  resourceArns: Arn[];
  principal?: string;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `GetResourcePolicies`. */
export interface GetResourcePoliciesResponse extends JsonObject {
  policies?: string[];
  nextToken?: NextToken;
}

/** Body of `GetResourceShareAssociations`. */
export interface GetResourceShareAssociationsRequest extends JsonObject {
  associationType: ResourceShareAssociationType;
  resourceShareArns?: Arn[];
  resourceArn?: Arn;
  principal?: string;
  associationStatus?: ResourceShareAssociationStatus;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `GetResourceShareAssociations`. */
export interface GetResourceShareAssociationsResponse extends JsonObject {
  resourceShareAssociations?: ResourceShareAssociation[];
  nextToken?: NextToken;
}

/** Body of `GetResourceShareInvitations`. */
export interface GetResourceShareInvitationsRequest extends JsonObject {
  resourceShareInvitationArns?: Arn[];
  resourceShareArns?: Arn[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `GetResourceShareInvitations`. */
export interface GetResourceShareInvitationsResponse extends JsonObject {
  resourceShareInvitations?: ResourceShareInvitation[];
  nextToken?: NextToken;
}

/** Body of `GetResourceShares`. */
export interface GetResourceSharesRequest extends JsonObject {
  resourceOwner: ResourceOwner;
  resourceShareArns?: Arn[];
  resourceShareStatus?: ResourceShareStatus;
  name?: string;
  tagFilters?: TagFilter[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
  permissionArn?: Arn;
  permissionVersion?: number;
}

/** Response of `GetResourceShares`. */
export interface GetResourceSharesResponse extends JsonObject {
  resourceShares?: ResourceShare[];
  nextToken?: NextToken;
}

/** Body of `ListPendingInvitationResources`. */
export interface ListPendingInvitationResourcesRequest extends JsonObject {
  resourceShareInvitationArn: Arn;
  nextToken?: NextToken;
  maxResults?: MaxResults;
  resourceRegionScope?: ResourceRegionScopeFilter;
}

/** Response of `ListPendingInvitationResources`. */
export interface ListPendingInvitationResourcesResponse extends JsonObject {
  resources?: Resource[];
  nextToken?: NextToken;
}

/** Body of `ListPermissionAssociations`. */
export interface ListPermissionAssociationsRequest extends JsonObject {
  permissionArn?: Arn;
  permissionVersion?: number;
  associationStatus?: ResourceShareAssociationStatus;
  resourceType?: string;
  featureSet?: PermissionFeatureSet;
  defaultVersion?: boolean;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `ListPermissionAssociations`. */
export interface ListPermissionAssociationsResponse extends JsonObject {
  permissions?: AssociatedPermission[];
  nextToken?: NextToken;
}

/** Body of `ListPermissionVersions`. */
export interface ListPermissionVersionsRequest extends JsonObject {
  permissionArn: Arn;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `ListPermissionVersions`. */
export interface ListPermissionVersionsResponse extends JsonObject {
  permissions?: ResourceSharePermissionSummary[];
  nextToken?: NextToken;
}

/** Body of `ListPermissions`. */
export interface ListPermissionsRequest extends JsonObject {
  resourceType?: string;
  nextToken?: NextToken;
  maxResults?: MaxResults;
  permissionType?: PermissionTypeFilter;
}

/** Response of `ListPermissions`. */
export interface ListPermissionsResponse extends JsonObject {
  permissions?: ResourceSharePermissionSummary[];
  nextToken?: NextToken;
}

/** Body of `ListPrincipals`. */
export interface ListPrincipalsRequest extends JsonObject {
  resourceOwner: ResourceOwner;
  resourceArn?: Arn;
  principals?: string[];
  resourceType?: string;
  resourceShareArns?: Arn[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `ListPrincipals`. */
export interface ListPrincipalsResponse extends JsonObject {
  principals?: Principal[];
  nextToken?: NextToken;
}

/** Body of `ListReplacePermissionAssociationsWork`. */
export interface ListReplacePermissionAssociationsWorkRequest extends JsonObject {
  workIds?: string[];
  status?: ReplacePermissionAssociationsWorkStatus;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `ListReplacePermissionAssociationsWork`. */
export interface ListReplacePermissionAssociationsWorkResponse extends JsonObject {
  replacePermissionAssociationsWorks?: ReplacePermissionAssociationsWork[];
  nextToken?: NextToken;
}

/** Body of `ListResourceSharePermissions`. */
export interface ListResourceSharePermissionsRequest extends JsonObject {
  resourceShareArn: Arn;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

/** Response of `ListResourceSharePermissions`. */
export interface ListResourceSharePermissionsResponse extends JsonObject {
  permissions?: ResourceSharePermissionSummary[];
  nextToken?: NextToken;
}

/** Body of `ListResourceTypes`. */
export interface ListResourceTypesRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: MaxResults;
  resourceRegionScope?: ResourceRegionScopeFilter;
}

/** Response of `ListResourceTypes`. */
export interface ListResourceTypesResponse extends JsonObject {
  resourceTypes?: ServiceNameAndResourceType[];
  nextToken?: NextToken;
}

/** Body of `ListResources`. */
export interface ListResourcesRequest extends JsonObject {
  resourceOwner: ResourceOwner;
  principal?: string;
  resourceType?: string;
  resourceArns?: Arn[];
  resourceShareArns?: Arn[];
  nextToken?: NextToken;
  maxResults?: MaxResults;
  resourceRegionScope?: ResourceRegionScopeFilter;
}

/** Response of `ListResources`. */
export interface ListResourcesResponse extends JsonObject {
  resources?: Resource[];
  nextToken?: NextToken;
}

/** Body of `PromotePermissionCreatedFromPolicy`. */
export interface PromotePermissionCreatedFromPolicyRequest extends JsonObject {
  permissionArn: Arn;
  name: string;
  clientToken?: ClientToken;
}

/** Response of `PromotePermissionCreatedFromPolicy`. */
export interface PromotePermissionCreatedFromPolicyResponse extends JsonObject {
  permission?: ResourceSharePermissionSummary;
  clientToken?: ClientToken;
}

/** Query parameters of `PromoteResourceShareCreatedFromPolicy`. */
export interface PromoteResourceShareCreatedFromPolicyRequest extends JsonObject {
  resourceShareArn: Arn;
}

/** Response of `PromoteResourceShareCreatedFromPolicy`. */
export interface PromoteResourceShareCreatedFromPolicyResponse extends JsonObject {
  returnValue?: boolean;
}

/** Body of `RejectResourceShareInvitation`. */
export interface RejectResourceShareInvitationRequest extends JsonObject {
  resourceShareInvitationArn: Arn;
  clientToken?: ClientToken;
}

/** Response of `RejectResourceShareInvitation`. */
export interface RejectResourceShareInvitationResponse extends JsonObject {
  resourceShareInvitation?: ResourceShareInvitation;
  clientToken?: ClientToken;
}

/** Body of `ReplacePermissionAssociations`. */
export interface ReplacePermissionAssociationsRequest extends JsonObject {
  fromPermissionArn: Arn;
  toPermissionArn: Arn;
  fromPermissionVersion?: number;
  clientToken?: ClientToken;
}

/** Response of `ReplacePermissionAssociations`. */
export interface ReplacePermissionAssociationsResponse extends JsonObject {
  replacePermissionAssociationsWork?: ReplacePermissionAssociationsWork;
  clientToken?: ClientToken;
}

/** Body of `SetDefaultPermissionVersion`. */
export interface SetDefaultPermissionVersionRequest extends JsonObject {
  permissionArn: Arn;
  permissionVersion: number;
  clientToken?: ClientToken;
}

/** Response of `SetDefaultPermissionVersion`. */
export interface SetDefaultPermissionVersionResponse extends JsonObject {
  returnValue?: boolean;
  clientToken?: ClientToken;
}

/** Body of `TagResource`. */
export interface TagResourceRequest extends JsonObject {
  tags: Tag[];
  resourceShareArn?: Arn;
  resourceArn?: Arn;
}

/** Response of `TagResource`. */
export type TagResourceResponse = JsonObject;

/** Body of `UntagResource`. */
export interface UntagResourceRequest extends JsonObject {
  tagKeys: string[];
  resourceShareArn?: Arn;
  resourceArn?: Arn;
}

/** Response of `UntagResource`. */
export type UntagResourceResponse = JsonObject;

/** Body of `UpdateResourceShare`. */
export interface UpdateResourceShareRequest extends JsonObject {
  resourceShareArn: Arn;
  name?: string;
  allowExternalPrincipals?: boolean;
  clientToken?: ClientToken;
}

/** Response of `UpdateResourceShare`. */
export interface UpdateResourceShareResponse extends JsonObject {
  resourceShare?: ResourceShare;
  clientToken?: ClientToken;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/acceptresourceshareinvitation",
    operationId: "AcceptResourceShareInvitation",
  },
  { method: "POST", path: "/associateresourceshare", operationId: "AssociateResourceShare" },
  {
    method: "POST",
    path: "/associateresourcesharepermission",
    operationId: "AssociateResourceSharePermission",
  },
  { method: "POST", path: "/createpermission", operationId: "CreatePermission" },
  { method: "POST", path: "/createpermissionversion", operationId: "CreatePermissionVersion" },
  { method: "POST", path: "/createresourceshare", operationId: "CreateResourceShare" },
  {
    method: "DELETE",
    path: "/deletepermission#permissionArn",
    operationId: "DeletePermission",
  },
  {
    method: "DELETE",
    path: "/deletepermissionversion#permissionArn&permissionVersion",
    operationId: "DeletePermissionVersion",
  },
  {
    method: "DELETE",
    path: "/deleteresourceshare#resourceShareArn",
    operationId: "DeleteResourceShare",
  },
  {
    method: "POST",
    path: "/disassociateresourceshare",
    operationId: "DisassociateResourceShare",
  },
  {
    method: "POST",
    path: "/disassociateresourcesharepermission",
    operationId: "DisassociateResourceSharePermission",
  },
  {
    method: "POST",
    path: "/enablesharingwithawsorganization",
    operationId: "EnableSharingWithAwsOrganization",
  },
  { method: "POST", path: "/getpermission", operationId: "GetPermission" },
  { method: "POST", path: "/getresourcepolicies", operationId: "GetResourcePolicies" },
  {
    method: "POST",
    path: "/getresourceshareassociations",
    operationId: "GetResourceShareAssociations",
  },
  {
    method: "POST",
    path: "/getresourceshareinvitations",
    operationId: "GetResourceShareInvitations",
  },
  { method: "POST", path: "/getresourceshares", operationId: "GetResourceShares" },
  {
    method: "POST",
    path: "/listpendinginvitationresources",
    operationId: "ListPendingInvitationResources",
  },
  {
    method: "POST",
    path: "/listpermissionassociations",
    operationId: "ListPermissionAssociations",
  },
  { method: "POST", path: "/listpermissionversions", operationId: "ListPermissionVersions" },
  { method: "POST", path: "/listpermissions", operationId: "ListPermissions" },
  { method: "POST", path: "/listprincipals", operationId: "ListPrincipals" },
  {
    method: "POST",
    path: "/listreplacepermissionassociationswork",
    operationId: "ListReplacePermissionAssociationsWork",
  },
  {
    method: "POST",
    path: "/listresourcesharepermissions",
    operationId: "ListResourceSharePermissions",
  },
  { method: "POST", path: "/listresourcetypes", operationId: "ListResourceTypes" },
  { method: "POST", path: "/listresources", operationId: "ListResources" },
  {
    method: "POST",
    path: "/promotepermissioncreatedfrompolicy",
    operationId: "PromotePermissionCreatedFromPolicy",
  },
  {
    method: "POST",
    path: "/promoteresourcesharecreatedfrompolicy#resourceShareArn",
    operationId: "PromoteResourceShareCreatedFromPolicy",
  },
  {
    method: "POST",
    path: "/rejectresourceshareinvitation",
    operationId: "RejectResourceShareInvitation",
  },
  {
    method: "POST",
    path: "/replacepermissionassociations",
    operationId: "ReplacePermissionAssociations",
  },
  {
    method: "POST",
    path: "/setdefaultpermissionversion",
    operationId: "SetDefaultPermissionVersion",
  },
  { method: "POST", path: "/tagresource", operationId: "TagResource" },
  { method: "POST", path: "/untagresource", operationId: "UntagResource" },
  { method: "POST", path: "/updateresourceshare", operationId: "UpdateResourceShare" },
] as const;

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
 * Client for the AWS Resource Access Manager API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class RamClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RamClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ram.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, stripFragment(path));
  }

  private async request<T>(
    operationId: string,
    method: string,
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
        headers.set("X-Amz-Target", `AWSRAMScheduledSharingService.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RamApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof RamApiError) {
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

  /** Accepts an invitation to a resource share from another account. */
  acceptResourceShareInvitation(
    body: AcceptResourceShareInvitationRequest,
    options?: RequestOptions
  ): Promise<AcceptResourceShareInvitationResponse> {
    return this.request(
      "AcceptResourceShareInvitation",
      "POST",
      "/acceptresourceshareinvitation",
      body,
      options
    );
  }

  /** Adds principals and resources to a resource share. */
  associateResourceShare(
    body: AssociateResourceShareRequest,
    options?: RequestOptions
  ): Promise<AssociateResourceShareResponse> {
    return this.request(
      "AssociateResourceShare",
      "POST",
      "/associateresourceshare",
      body,
      options
    );
  }

  /** Adds or replaces the managed permission for a resource type in a share. */
  associateResourceSharePermission(
    body: AssociateResourceSharePermissionRequest,
    options?: RequestOptions
  ): Promise<AssociateResourceSharePermissionResponse> {
    return this.request(
      "AssociateResourceSharePermission",
      "POST",
      "/associateresourcesharepermission",
      body,
      options
    );
  }

  /** Creates a customer managed permission for a resource type. */
  createPermission(
    body: CreatePermissionRequest,
    options?: RequestOptions
  ): Promise<CreatePermissionResponse> {
    return this.request("CreatePermission", "POST", "/createpermission", body, options);
  }

  /** Creates a new version of a customer managed permission. */
  createPermissionVersion(
    body: CreatePermissionVersionRequest,
    options?: RequestOptions
  ): Promise<CreatePermissionVersionResponse> {
    return this.request(
      "CreatePermissionVersion",
      "POST",
      "/createpermissionversion",
      body,
      options
    );
  }

  /** Creates a resource share. */
  createResourceShare(
    body: CreateResourceShareRequest,
    options?: RequestOptions
  ): Promise<CreateResourceShareResponse> {
    return this.request("CreateResourceShare", "POST", "/createresourceshare", body, options);
  }

  /** Deletes a customer managed permission. */
  deletePermission(
    params: DeletePermissionRequest,
    options?: RequestOptions
  ): Promise<DeletePermissionResponse> {
    const path = appendQuery("/deletepermission", {
      permissionArn: params.permissionArn,
      clientToken: params.clientToken,
    });
    return this.request("DeletePermission", "DELETE", path, undefined, options);
  }

  /** Deletes one version of a customer managed permission. */
  deletePermissionVersion(
    params: DeletePermissionVersionRequest,
    options?: RequestOptions
  ): Promise<DeletePermissionVersionResponse> {
    const path = appendQuery("/deletepermissionversion", {
      permissionArn: params.permissionArn,
      permissionVersion: params.permissionVersion,
      clientToken: params.clientToken,
    });
    return this.request("DeletePermissionVersion", "DELETE", path, undefined, options);
  }

  /** Deletes a resource share. */
  deleteResourceShare(
    params: DeleteResourceShareRequest,
    options?: RequestOptions
  ): Promise<DeleteResourceShareResponse> {
    const path = appendQuery("/deleteresourceshare", {
      resourceShareArn: params.resourceShareArn,
      clientToken: params.clientToken,
    });
    return this.request("DeleteResourceShare", "DELETE", path, undefined, options);
  }

  /** Removes principals and resources from a resource share. */
  disassociateResourceShare(
    body: DisassociateResourceShareRequest,
    options?: RequestOptions
  ): Promise<DisassociateResourceShareResponse> {
    return this.request(
      "DisassociateResourceShare",
      "POST",
      "/disassociateresourceshare",
      body,
      options
    );
  }

  /** Removes a managed permission from a resource share. */
  disassociateResourceSharePermission(
    body: DisassociateResourceSharePermissionRequest,
    options?: RequestOptions
  ): Promise<DisassociateResourceSharePermissionResponse> {
    return this.request(
      "DisassociateResourceSharePermission",
      "POST",
      "/disassociateresourcesharepermission",
      body,
      options
    );
  }

  /** Enables resource sharing inside an organization. */
  enableSharingWithAwsOrganization(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<EnableSharingWithAwsOrganizationResponse> {
    return this.request(
      "EnableSharingWithAwsOrganization",
      "POST",
      "/enablesharingwithawsorganization",
      body,
      options
    );
  }

  /** Retrieves the contents of a managed permission. */
  getPermission(
    body: GetPermissionRequest,
    options?: RequestOptions
  ): Promise<GetPermissionResponse> {
    return this.request("GetPermission", "POST", "/getpermission", body, options);
  }

  /** Retrieves the resource policies of resources you own and share. */
  getResourcePolicies(
    body: GetResourcePoliciesRequest,
    options?: RequestOptions
  ): Promise<GetResourcePoliciesResponse> {
    const path = appendQuery("/getresourcepolicies", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("GetResourcePolicies", "POST", path, body, options);
  }

  /** Retrieves the associations of resource shares with principals or resources. */
  getResourceShareAssociations(
    body: GetResourceShareAssociationsRequest,
    options?: RequestOptions
  ): Promise<GetResourceShareAssociationsResponse> {
    const path = appendQuery("/getresourceshareassociations", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("GetResourceShareAssociations", "POST", path, body, options);
  }

  /** Retrieves details of received resource share invitations. */
  getResourceShareInvitations(
    body: GetResourceShareInvitationsRequest = {},
    options?: RequestOptions
  ): Promise<GetResourceShareInvitationsResponse> {
    const path = appendQuery("/getresourceshareinvitations", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("GetResourceShareInvitations", "POST", path, body, options);
  }

  /** Retrieves details of resource shares you own or that are shared with you. */
  getResourceShares(
    body: GetResourceSharesRequest,
    options?: RequestOptions
  ): Promise<GetResourceSharesResponse> {
    const path = appendQuery("/getresourceshares", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("GetResourceShares", "POST", path, body, options);
  }

  /** Lists resources of a resource share whose invitation is still pending. */
  listPendingInvitationResources(
    body: ListPendingInvitationResourcesRequest,
    options?: RequestOptions
  ): Promise<ListPendingInvitationResourcesResponse> {
    const path = appendQuery("/listpendinginvitationresources", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPendingInvitationResources", "POST", path, body, options);
  }

  /** Lists the associations between managed permissions and resource shares. */
  listPermissionAssociations(
    body: ListPermissionAssociationsRequest = {},
    options?: RequestOptions
  ): Promise<ListPermissionAssociationsResponse> {
    const path = appendQuery("/listpermissionassociations", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPermissionAssociations", "POST", path, body, options);
  }

  /** Lists the available versions of a managed permission. */
  listPermissionVersions(
    body: ListPermissionVersionsRequest,
    options?: RequestOptions
  ): Promise<ListPermissionVersionsResponse> {
    const path = appendQuery("/listpermissionversions", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPermissionVersions", "POST", path, body, options);
  }

  /** Lists the managed permissions available for the supported resource types. */
  listPermissions(
    body: ListPermissionsRequest = {},
    options?: RequestOptions
  ): Promise<ListPermissionsResponse> {
    const path = appendQuery("/listpermissions", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPermissions", "POST", path, body, options);
  }

  /** Lists the principals you share with or that share with you. */
  listPrincipals(
    body: ListPrincipalsRequest,
    options?: RequestOptions
  ): Promise<ListPrincipalsResponse> {
    const path = appendQuery("/listprincipals", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListPrincipals", "POST", path, body, options);
  }

  /** Lists the status of asynchronous permission replacement tasks. */
  listReplacePermissionAssociationsWork(
    body: ListReplacePermissionAssociationsWorkRequest = {},
    options?: RequestOptions
  ): Promise<ListReplacePermissionAssociationsWorkResponse> {
    const path = appendQuery("/listreplacepermissionassociationswork", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListReplacePermissionAssociationsWork", "POST", path, body, options);
  }

  /** Lists the managed permissions associated with a resource share. */
  listResourceSharePermissions(
    body: ListResourceSharePermissionsRequest,
    options?: RequestOptions
  ): Promise<ListResourceSharePermissionsResponse> {
    const path = appendQuery("/listresourcesharepermissions", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListResourceSharePermissions", "POST", path, body, options);
  }

  /** Lists the resource types that can be shared by RAM. */
  listResourceTypes(
    body: ListResourceTypesRequest = {},
    options?: RequestOptions
  ): Promise<ListResourceTypesResponse> {
    const path = appendQuery("/listresourcetypes", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListResourceTypes", "POST", path, body, options);
  }

  /** Lists the resources added to a resource share or shared with you. */
  listResources(
    body: ListResourcesRequest,
    options?: RequestOptions
  ): Promise<ListResourcesResponse> {
    const path = appendQuery("/listresources", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request("ListResources", "POST", path, body, options);
  }

  /** Promotes a permission that was created from a resource-based policy. */
  promotePermissionCreatedFromPolicy(
    body: PromotePermissionCreatedFromPolicyRequest,
    options?: RequestOptions
  ): Promise<PromotePermissionCreatedFromPolicyResponse> {
    return this.request(
      "PromotePermissionCreatedFromPolicy",
      "POST",
      "/promotepermissioncreatedfrompolicy",
      body,
      options
    );
  }

  /** Promotes a resource share created from a resource-based policy. */
  promoteResourceShareCreatedFromPolicy(
    params: PromoteResourceShareCreatedFromPolicyRequest,
    options?: RequestOptions
  ): Promise<PromoteResourceShareCreatedFromPolicyResponse> {
    const path = appendQuery("/promoteresourcesharecreatedfrompolicy", {
      resourceShareArn: params.resourceShareArn,
    });
    return this.request("PromoteResourceShareCreatedFromPolicy", "POST", path, {}, options);
  }

  /** Rejects an invitation to a resource share. */
  rejectResourceShareInvitation(
    body: RejectResourceShareInvitationRequest,
    options?: RequestOptions
  ): Promise<RejectResourceShareInvitationResponse> {
    return this.request(
      "RejectResourceShareInvitation",
      "POST",
      "/rejectresourceshareinvitation",
      body,
      options
    );
  }

  /** Moves resource shares from one managed permission to another. */
  replacePermissionAssociations(
    body: ReplacePermissionAssociationsRequest,
    options?: RequestOptions
  ): Promise<ReplacePermissionAssociationsResponse> {
    return this.request(
      "ReplacePermissionAssociations",
      "POST",
      "/replacepermissionassociations",
      body,
      options
    );
  }

  /** Designates a version as the default for a customer managed permission. */
  setDefaultPermissionVersion(
    body: SetDefaultPermissionVersionRequest,
    options?: RequestOptions
  ): Promise<SetDefaultPermissionVersionResponse> {
    return this.request(
      "SetDefaultPermissionVersion",
      "POST",
      "/setdefaultpermissionversion",
      body,
      options
    );
  }

  /** Adds tags to a resource share or managed permission. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<TagResourceResponse> {
    return this.request("TagResource", "POST", "/tagresource", body, options);
  }

  /** Removes tags from a resource share or managed permission. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request("UntagResource", "POST", "/untagresource", body, options);
  }

  /** Modifies the properties of a resource share. */
  updateResourceShare(
    body: UpdateResourceShareRequest,
    options?: RequestOptions
  ): Promise<UpdateResourceShareResponse> {
    return this.request("UpdateResourceShare", "POST", "/updateresourceshare", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RamClientConfig = {}): RamClient {
  return new RamClient(config);
}
