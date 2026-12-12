/**
 * Zero-dependency TypeScript SDK for the AWS Firewall Manager Service API
 * (2018-01-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation (`/#X-Amz-Target=AWSFMS_20180101.<Operation>`), matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-fms-2018-01-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";
import type * as T from "./types";

export * from "./types";

/** Error thrown for every non-2xx response. */
export class FmsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "FmsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://fms.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "AWSFMS_20180101";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Operation ids of every endpoint, in OpenAPI document order. */
export const OPERATION_IDS = [
  "AssociateAdminAccount",
  "AssociateThirdPartyFirewall",
  "BatchAssociateResource",
  "BatchDisassociateResource",
  "DeleteAppsList",
  "DeleteNotificationChannel",
  "DeletePolicy",
  "DeleteProtocolsList",
  "DeleteResourceSet",
  "DisassociateAdminAccount",
  "DisassociateThirdPartyFirewall",
  "GetAdminAccount",
  "GetAdminScope",
  "GetAppsList",
  "GetComplianceDetail",
  "GetNotificationChannel",
  "GetPolicy",
  "GetProtectionStatus",
  "GetProtocolsList",
  "GetResourceSet",
  "GetThirdPartyFirewallAssociationStatus",
  "GetViolationDetails",
  "ListAdminAccountsForOrganization",
  "ListAdminsManagingAccount",
  "ListAppsLists",
  "ListComplianceStatus",
  "ListDiscoveredResources",
  "ListMemberAccounts",
  "ListPolicies",
  "ListProtocolsLists",
  "ListResourceSetResources",
  "ListResourceSets",
  "ListTagsForResource",
  "ListThirdPartyFirewallFirewallPolicies",
  "PutAdminAccount",
  "PutAppsList",
  "PutNotificationChannel",
  "PutPolicy",
  "PutProtocolsList",
  "PutResourceSet",
  "TagResource",
  "UntagResource",
] as const;

/** Operation id of one endpoint. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: T.EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
  operationId,
}));

export type SdkEndpoint = T.EndpointSpec;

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

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/**
 * Client for the AWS Firewall Manager Service API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class FmsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: T.FmsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://fms.${region}.amazonaws.com`).replace(/\/+$/, "");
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
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<Result>(
    operationId: OperationId,
    body: T.JsonObject,
    options?: T.RequestOptions,
    query?: T.PaginationQuery
  ): Promise<Result> {
    const path = appendQuery(
      `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`,
      query === undefined ? {} : { MaxResults: query.MaxResults, NextToken: query.NextToken }
    );
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request for ${operationId} was aborted`);
      }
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as Result;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new FmsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof FmsApiError) {
          throw error;
        }
        if (isAborted(external)) {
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

  /** Sets a Firewall Manager default administrator account. */
  associateAdminAccount(
    body: T.AssociateAdminAccountRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociateAdminAccountResponse> {
    return this.request("AssociateAdminAccount", body, options);
  }

  /** Sets the policy administrator as a tenant administrator of a third-party firewall. */
  associateThirdPartyFirewall(
    body: T.AssociateThirdPartyFirewallRequest,
    options?: T.RequestOptions
  ): Promise<T.AssociateThirdPartyFirewallResponse> {
    return this.request("AssociateThirdPartyFirewall", body, options);
  }

  /** Associates resources to a Firewall Manager resource set. */
  batchAssociateResource(
    body: T.BatchAssociateResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.BatchAssociateResourceResponse> {
    return this.request("BatchAssociateResource", body, options);
  }

  /** Disassociates resources from a Firewall Manager resource set. */
  batchDisassociateResource(
    body: T.BatchDisassociateResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.BatchDisassociateResourceResponse> {
    return this.request("BatchDisassociateResource", body, options);
  }

  /** Permanently deletes an applications list. */
  deleteAppsList(
    body: T.DeleteAppsListRequest,
    options?: T.RequestOptions
  ): Promise<T.DeleteAppsListResponse> {
    return this.request("DeleteAppsList", body, options);
  }

  /** Deletes the SNS notification channel association. */
  deleteNotificationChannel(
    body: T.DeleteNotificationChannelRequest = {},
    options?: T.RequestOptions
  ): Promise<T.DeleteNotificationChannelResponse> {
    return this.request("DeleteNotificationChannel", body, options);
  }

  /** Permanently deletes a Firewall Manager policy. */
  deletePolicy(
    body: T.DeletePolicyRequest,
    options?: T.RequestOptions
  ): Promise<T.DeletePolicyResponse> {
    return this.request("DeletePolicy", body, options);
  }

  /** Permanently deletes a protocols list. */
  deleteProtocolsList(
    body: T.DeleteProtocolsListRequest,
    options?: T.RequestOptions
  ): Promise<T.DeleteProtocolsListResponse> {
    return this.request("DeleteProtocolsList", body, options);
  }

  /** Deletes the specified resource set. */
  deleteResourceSet(
    body: T.DeleteResourceSetRequest,
    options?: T.RequestOptions
  ): Promise<T.DeleteResourceSetResponse> {
    return this.request("DeleteResourceSet", body, options);
  }

  /** Disassociates a Firewall Manager administrator account. */
  disassociateAdminAccount(
    body: T.DisassociateAdminAccountRequest = {},
    options?: T.RequestOptions
  ): Promise<T.DisassociateAdminAccountResponse> {
    return this.request("DisassociateAdminAccount", body, options);
  }

  /** Disassociates a policy administrator from a third-party firewall tenant. */
  disassociateThirdPartyFirewall(
    body: T.DisassociateThirdPartyFirewallRequest,
    options?: T.RequestOptions
  ): Promise<T.DisassociateThirdPartyFirewallResponse> {
    return this.request("DisassociateThirdPartyFirewall", body, options);
  }

  /** Returns the account associated as the default administrator. */
  getAdminAccount(
    body: T.GetAdminAccountRequest = {},
    options?: T.RequestOptions
  ): Promise<T.GetAdminAccountResponse> {
    return this.request("GetAdminAccount", body, options);
  }

  /** Returns the administrative scope of the specified account. */
  getAdminScope(
    body: T.GetAdminScopeRequest,
    options?: T.RequestOptions
  ): Promise<T.GetAdminScopeResponse> {
    return this.request("GetAdminScope", body, options);
  }

  /** Returns information about the specified applications list. */
  getAppsList(
    body: T.GetAppsListRequest,
    options?: T.RequestOptions
  ): Promise<T.GetAppsListResponse> {
    return this.request("GetAppsList", body, options);
  }

  /** Returns compliance details for one member account and policy. */
  getComplianceDetail(
    body: T.GetComplianceDetailRequest,
    options?: T.RequestOptions
  ): Promise<T.GetComplianceDetailResponse> {
    return this.request("GetComplianceDetail", body, options);
  }

  /** Returns the SNS topic and role used to record Firewall Manager logs. */
  getNotificationChannel(
    body: T.GetNotificationChannelRequest = {},
    options?: T.RequestOptions
  ): Promise<T.GetNotificationChannelResponse> {
    return this.request("GetNotificationChannel", body, options);
  }

  /** Returns information about the specified policy. */
  getPolicy(
    body: T.GetPolicyRequest,
    options?: T.RequestOptions
  ): Promise<T.GetPolicyResponse> {
    return this.request("GetPolicy", body, options);
  }

  /** Returns Shield Advanced attack summary information for a policy. */
  getProtectionStatus(
    body: T.GetProtectionStatusRequest,
    options?: T.RequestOptions
  ): Promise<T.GetProtectionStatusResponse> {
    return this.request("GetProtectionStatus", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns information about the specified protocols list. */
  getProtocolsList(
    body: T.GetProtocolsListRequest,
    options?: T.RequestOptions
  ): Promise<T.GetProtocolsListResponse> {
    return this.request("GetProtocolsList", body, options);
  }

  /** Gets information about a specific resource set. */
  getResourceSet(
    body: T.GetResourceSetRequest,
    options?: T.RequestOptions
  ): Promise<T.GetResourceSetResponse> {
    return this.request("GetResourceSet", body, options);
  }

  /** Returns the onboarding status of a third-party firewall tenant. */
  getThirdPartyFirewallAssociationStatus(
    body: T.GetThirdPartyFirewallAssociationStatusRequest,
    options?: T.RequestOptions
  ): Promise<T.GetThirdPartyFirewallAssociationStatusResponse> {
    return this.request("GetThirdPartyFirewallAssociationStatus", body, options);
  }

  /** Retrieves violations for a resource based on a policy and account. */
  getViolationDetails(
    body: T.GetViolationDetailsRequest,
    options?: T.RequestOptions
  ): Promise<T.GetViolationDetailsResponse> {
    return this.request("GetViolationDetails", body, options);
  }

  /** Lists the administrators in the organization onboarded to Firewall Manager. */
  listAdminAccountsForOrganization(
    body: T.ListAdminAccountsForOrganizationRequest = {},
    options?: T.RequestOptions
  ): Promise<T.ListAdminAccountsForOrganizationResponse> {
    return this.request("ListAdminAccountsForOrganization", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Lists the accounts managing the specified member account. */
  listAdminsManagingAccount(
    body: T.ListAdminsManagingAccountRequest = {},
    options?: T.RequestOptions
  ): Promise<T.ListAdminsManagingAccountResponse> {
    return this.request("ListAdminsManagingAccount", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of applications list summaries. */
  listAppsLists(
    body: T.ListAppsListsRequest,
    options?: T.RequestOptions
  ): Promise<T.ListAppsListsResponse> {
    return this.request("ListAppsLists", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of policy compliance summaries. */
  listComplianceStatus(
    body: T.ListComplianceStatusRequest,
    options?: T.RequestOptions
  ): Promise<T.ListComplianceStatusResponse> {
    return this.request("ListComplianceStatus", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns resources available to be associated with a resource set. */
  listDiscoveredResources(
    body: T.ListDiscoveredResourcesRequest,
    options?: T.RequestOptions
  ): Promise<T.ListDiscoveredResourcesResponse> {
    return this.request("ListDiscoveredResources", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns the member accounts of the administrator's organization. */
  listMemberAccounts(
    body: T.ListMemberAccountsRequest = {},
    options?: T.RequestOptions
  ): Promise<T.ListMemberAccountsResponse> {
    return this.request("ListMemberAccounts", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of policy summaries. */
  listPolicies(
    body: T.ListPoliciesRequest = {},
    options?: T.RequestOptions
  ): Promise<T.ListPoliciesResponse> {
    return this.request("ListPolicies", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of protocols list summaries. */
  listProtocolsLists(
    body: T.ListProtocolsListsRequest,
    options?: T.RequestOptions
  ): Promise<T.ListProtocolsListsResponse> {
    return this.request("ListProtocolsLists", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns resources currently associated to a resource set. */
  listResourceSetResources(
    body: T.ListResourceSetResourcesRequest,
    options?: T.RequestOptions
  ): Promise<T.ListResourceSetResourcesResponse> {
    return this.request("ListResourceSetResources", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Returns an array of resource set summaries. */
  listResourceSets(
    body: T.ListResourceSetsRequest = {},
    options?: T.RequestOptions
  ): Promise<T.ListResourceSetsResponse> {
    return this.request("ListResourceSets", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Retrieves the list of tags for the specified resource. */
  listTagsForResource(
    body: T.ListTagsForResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.ListTagsForResourceResponse> {
    return this.request("ListTagsForResource", body, options);
  }

  /** Lists third-party firewall policies associated with the tenant administrator. */
  listThirdPartyFirewallFirewallPolicies(
    body: T.ListThirdPartyFirewallFirewallPoliciesRequest,
    options?: T.RequestOptions
  ): Promise<T.ListThirdPartyFirewallFirewallPoliciesResponse> {
    return this.request("ListThirdPartyFirewallFirewallPolicies", body, options, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
  }

  /** Creates or updates a Firewall Manager administrator account. */
  putAdminAccount(
    body: T.PutAdminAccountRequest,
    options?: T.RequestOptions
  ): Promise<T.PutAdminAccountResponse> {
    return this.request("PutAdminAccount", body, options);
  }

  /** Creates an applications list. */
  putAppsList(
    body: T.PutAppsListRequest,
    options?: T.RequestOptions
  ): Promise<T.PutAppsListResponse> {
    return this.request("PutAppsList", body, options);
  }

  /** Designates the IAM role and SNS topic used for logging. */
  putNotificationChannel(
    body: T.PutNotificationChannelRequest,
    options?: T.RequestOptions
  ): Promise<T.PutNotificationChannelResponse> {
    return this.request("PutNotificationChannel", body, options);
  }

  /** Creates a Firewall Manager policy. */
  putPolicy(
    body: T.PutPolicyRequest,
    options?: T.RequestOptions
  ): Promise<T.PutPolicyResponse> {
    return this.request("PutPolicy", body, options);
  }

  /** Creates a protocols list. */
  putProtocolsList(
    body: T.PutProtocolsListRequest,
    options?: T.RequestOptions
  ): Promise<T.PutProtocolsListResponse> {
    return this.request("PutProtocolsList", body, options);
  }

  /** Creates a resource set. */
  putResourceSet(
    body: T.PutResourceSetRequest,
    options?: T.RequestOptions
  ): Promise<T.PutResourceSetResponse> {
    return this.request("PutResourceSet", body, options);
  }

  /** Adds one or more tags to a resource. */
  tagResource(
    body: T.TagResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.TagResourceResponse> {
    return this.request("TagResource", body, options);
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    body: T.UntagResourceRequest,
    options?: T.RequestOptions
  ): Promise<T.UntagResourceResponse> {
    return this.request("UntagResource", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: T.FmsClientConfig = {}): FmsClient {
  return new FmsClient(config);
}
