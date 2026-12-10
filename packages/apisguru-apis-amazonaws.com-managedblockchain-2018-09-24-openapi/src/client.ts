/**
 * Zero-dependency TypeScript SDK for the Amazon Managed Blockchain API
 * (2018-09-24).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-managedblockchain-2018-09-24-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ManagedBlockchainClient}. */
export interface ManagedBlockchainClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ManagedBlockchainApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ManagedBlockchainApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://managedblockchain.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** A tag map: at most 50 key/value pairs. */
export type TagMap = Record<string, string>;
/** Unique identifier of a Managed Blockchain resource (1-32 chars). */
export type ResourceId = string;
/** Amazon Resource Name. */
export type Arn = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Blockchain framework supported by Managed Blockchain. */
export type Framework = "HYPERLEDGER_FABRIC" | "ETHEREUM";
/** Edition of Managed Blockchain. */
export type Edition = "STARTER" | "STANDARD";
/** Status of a network. */
export type NetworkStatus = "CREATING" | "AVAILABLE" | "CREATE_FAILED" | "DELETING" | "DELETED";
/** Status of a member. */
export type MemberStatus =
  | "CREATING"
  | "AVAILABLE"
  | "CREATE_FAILED"
  | "UPDATING"
  | "DELETING"
  | "DELETED"
  | "INACCESSIBLE_ENCRYPTION_KEY";
/** Status of a node. */
export type NodeStatus =
  | "CREATING"
  | "AVAILABLE"
  | "UNHEALTHY"
  | "CREATE_FAILED"
  | "UPDATING"
  | "DELETING"
  | "DELETED"
  | "FAILED"
  | "INACCESSIBLE_ENCRYPTION_KEY";
/** Status of a proposal. */
export type ProposalStatus = "IN_PROGRESS" | "APPROVED" | "REJECTED" | "EXPIRED" | "ACTION_FAILED";
/** Value of a vote. */
export type VoteValue = "YES" | "NO";
/** Status of an invitation. */
export type InvitationStatus = "PENDING" | "ACCEPTED" | "ACCEPTING" | "REJECTED" | "EXPIRED";

/** Input of CreateAccessor. */
export interface CreateAccessorInput {
  ClientRequestToken: string;
  AccessorType: "BILLING_TOKEN";
  Tags?: TagMap;
}

/** Input of CreateMember. */
export interface CreateMemberInput {
  ClientRequestToken: string;
  InvitationId: ResourceId;
  MemberConfiguration: JsonObject;
}

/** Input of CreateNetwork. */
export interface CreateNetworkInput {
  ClientRequestToken: string;
  Name: string;
  Description?: string;
  Framework: Framework;
  FrameworkVersion: string;
  FrameworkConfiguration?: JsonObject;
  VotingPolicy: JsonObject;
  MemberConfiguration: JsonObject;
  Tags?: TagMap;
}

/** Input of CreateNode. */
export interface CreateNodeInput {
  ClientRequestToken: string;
  MemberId?: ResourceId;
  NodeConfiguration: JsonObject;
  Tags?: TagMap;
}

/** Input of CreateProposal. */
export interface CreateProposalInput {
  ClientRequestToken: string;
  MemberId: ResourceId;
  Actions: JsonObject;
  Description?: string;
  Tags?: TagMap;
}

/** Input of UpdateMember. */
export interface UpdateMemberInput {
  LogPublishingConfiguration?: JsonObject;
}

/** Input of UpdateNode. */
export interface UpdateNodeInput {
  MemberId?: ResourceId;
  LogPublishingConfiguration?: JsonObject;
}

/** Input of TagResource. */
export interface TagResourceInput {
  Tags: TagMap;
}

/** Input of VoteOnProposal. */
export interface VoteOnProposalInput {
  VoterMemberId: ResourceId;
  Vote: VoteValue;
}

/** Query of ListAccessors. */
export interface ListAccessorsQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query of ListMembers. */
export interface ListMembersQuery {
  name?: string;
  status?: MemberStatus;
  isOwned?: boolean;
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query of ListNetworks. */
export interface ListNetworksQuery {
  name?: string;
  framework?: Framework;
  status?: NetworkStatus;
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query of ListNodes. */
export interface ListNodesQuery {
  memberId?: ResourceId;
  status?: NodeStatus;
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query of ListProposals. */
export interface ListProposalsQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query of ListProposalVotes. */
export interface ListProposalVotesQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query of ListInvitations. */
export interface ListInvitationsQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Query carrying an optional member filter for node operations. */
export interface MemberFilterQuery {
  memberId?: ResourceId;
}

/** Query of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: ReadonlyArray<string>;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/accessors", operationId: "CreateAccessor" },
  { method: "GET", path: "/accessors", operationId: "ListAccessors" },
  { method: "POST", path: "/networks/{networkId}/members", operationId: "CreateMember" },
  { method: "GET", path: "/networks/{networkId}/members", operationId: "ListMembers" },
  { method: "POST", path: "/networks", operationId: "CreateNetwork" },
  { method: "GET", path: "/networks", operationId: "ListNetworks" },
  { method: "POST", path: "/networks/{networkId}/nodes", operationId: "CreateNode" },
  { method: "GET", path: "/networks/{networkId}/nodes", operationId: "ListNodes" },
  { method: "POST", path: "/networks/{networkId}/proposals", operationId: "CreateProposal" },
  { method: "GET", path: "/networks/{networkId}/proposals", operationId: "ListProposals" },
  { method: "DELETE", path: "/accessors/{AccessorId}", operationId: "DeleteAccessor" },
  { method: "GET", path: "/accessors/{AccessorId}", operationId: "GetAccessor" },
  {
    method: "DELETE",
    path: "/networks/{networkId}/members/{memberId}",
    operationId: "DeleteMember",
  },
  { method: "GET", path: "/networks/{networkId}/members/{memberId}", operationId: "GetMember" },
  { method: "PATCH", path: "/networks/{networkId}/members/{memberId}", operationId: "UpdateMember" },
  { method: "DELETE", path: "/networks/{networkId}/nodes/{nodeId}", operationId: "DeleteNode" },
  { method: "GET", path: "/networks/{networkId}/nodes/{nodeId}", operationId: "GetNode" },
  { method: "PATCH", path: "/networks/{networkId}/nodes/{nodeId}", operationId: "UpdateNode" },
  { method: "GET", path: "/networks/{networkId}", operationId: "GetNetwork" },
  {
    method: "GET",
    path: "/networks/{networkId}/proposals/{proposalId}",
    operationId: "GetProposal",
  },
  { method: "GET", path: "/invitations", operationId: "ListInvitations" },
  {
    method: "GET",
    path: "/networks/{networkId}/proposals/{proposalId}/votes",
    operationId: "ListProposalVotes",
  },
  {
    method: "POST",
    path: "/networks/{networkId}/proposals/{proposalId}/votes",
    operationId: "VoteOnProposal",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/invitations/{invitationId}", operationId: "RejectInvitation" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** One entry of {@link SDK_ENDPOINTS}. */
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
 * Client for the Amazon Managed Blockchain API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class ManagedBlockchainClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ManagedBlockchainClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://managedblockchain.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, options.pathParams ?? {}), options.query ?? {});
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ManagedBlockchainApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ManagedBlockchainApiError) {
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

  /** Creates an accessor used for token based access to Ethereum nodes. */
  createAccessor(input: CreateAccessorInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateAccessor", "/accessors", {
      body: { ...input },
      ...options,
    });
  }

  /** Lists accessors and their properties. */
  listAccessors(query: ListAccessorsQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListAccessors", "/accessors", { query: { ...query }, ...options });
  }

  /** Creates a member within a Managed Blockchain network. */
  createMember(
    networkId: ResourceId,
    input: CreateMemberInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "CreateMember", "/networks/{networkId}/members", {
      pathParams: { networkId },
      body: { ...input },
      ...options,
    });
  }

  /** Lists the members of a network. */
  listMembers(
    networkId: ResourceId,
    query: ListMembersQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListMembers", "/networks/{networkId}/members", {
      pathParams: { networkId },
      query: { ...query },
      ...options,
    });
  }

  /** Creates a new blockchain network. */
  createNetwork(input: CreateNetworkInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateNetwork", "/networks", {
      body: { ...input },
      ...options,
    });
  }

  /** Lists the networks the current account participates in. */
  listNetworks(query: ListNetworksQuery = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListNetworks", "/networks", { query: { ...query }, ...options });
  }

  /** Creates a node on a network. */
  createNode(
    networkId: ResourceId,
    input: CreateNodeInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "CreateNode", "/networks/{networkId}/nodes", {
      pathParams: { networkId },
      body: { ...input },
      ...options,
    });
  }

  /** Lists the nodes within a network. */
  listNodes(
    networkId: ResourceId,
    query: ListNodesQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListNodes", "/networks/{networkId}/nodes", {
      pathParams: { networkId },
      query: { ...query },
      ...options,
    });
  }

  /** Creates a proposal that network members can vote on. */
  createProposal(
    networkId: ResourceId,
    input: CreateProposalInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "CreateProposal", "/networks/{networkId}/proposals", {
      pathParams: { networkId },
      body: { ...input },
      ...options,
    });
  }

  /** Lists the proposals of a network. */
  listProposals(
    networkId: ResourceId,
    query: ListProposalsQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListProposals", "/networks/{networkId}/proposals", {
      pathParams: { networkId },
      query: { ...query },
      ...options,
    });
  }

  /** Deletes an accessor owned by the current account. */
  deleteAccessor(accessorId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "DeleteAccessor", "/accessors/{AccessorId}", {
      pathParams: { AccessorId: accessorId },
      ...options,
    });
  }

  /** Returns detailed information about an accessor. */
  getAccessor(accessorId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "GetAccessor", "/accessors/{AccessorId}", {
      pathParams: { AccessorId: accessorId },
      ...options,
    });
  }

  /** Deletes a member and all associated resources from a network. */
  deleteMember(
    networkId: ResourceId,
    memberId: ResourceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteMember", "/networks/{networkId}/members/{memberId}", {
      pathParams: { networkId, memberId },
      ...options,
    });
  }

  /** Returns detailed information about a member. */
  getMember(
    networkId: ResourceId,
    memberId: ResourceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "GetMember", "/networks/{networkId}/members/{memberId}", {
      pathParams: { networkId, memberId },
      ...options,
    });
  }

  /** Updates a member configuration. */
  updateMember(
    networkId: ResourceId,
    memberId: ResourceId,
    input: UpdateMemberInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PATCH", "UpdateMember", "/networks/{networkId}/members/{memberId}", {
      pathParams: { networkId, memberId },
      body: { ...input },
      ...options,
    });
  }

  /** Deletes a node owned by the current account. */
  deleteNode(
    networkId: ResourceId,
    nodeId: ResourceId,
    query: MemberFilterQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "DeleteNode", "/networks/{networkId}/nodes/{nodeId}", {
      pathParams: { networkId, nodeId },
      query: { ...query },
      ...options,
    });
  }

  /** Returns detailed information about a node. */
  getNode(
    networkId: ResourceId,
    nodeId: ResourceId,
    query: MemberFilterQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "GetNode", "/networks/{networkId}/nodes/{nodeId}", {
      pathParams: { networkId, nodeId },
      query: { ...query },
      ...options,
    });
  }

  /** Updates a node configuration. */
  updateNode(
    networkId: ResourceId,
    nodeId: ResourceId,
    input: UpdateNodeInput = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("PATCH", "UpdateNode", "/networks/{networkId}/nodes/{nodeId}", {
      pathParams: { networkId, nodeId },
      body: { ...input },
      ...options,
    });
  }

  /** Returns detailed information about a network. */
  getNetwork(networkId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "GetNetwork", "/networks/{networkId}", {
      pathParams: { networkId },
      ...options,
    });
  }

  /** Returns detailed information about a proposal. */
  getProposal(
    networkId: ResourceId,
    proposalId: ResourceId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "GetProposal",
      "/networks/{networkId}/proposals/{proposalId}",
      { pathParams: { networkId, proposalId }, ...options }
    );
  }

  /** Lists all invitations for the current account. */
  listInvitations(
    query: ListInvitationsQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "ListInvitations", "/invitations", {
      query: { ...query },
      ...options,
    });
  }

  /** Lists the votes cast on a proposal. */
  listProposalVotes(
    networkId: ResourceId,
    proposalId: ResourceId,
    query: ListProposalVotesQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "GET",
      "ListProposalVotes",
      "/networks/{networkId}/proposals/{proposalId}/votes",
      { pathParams: { networkId, proposalId }, query: { ...query }, ...options }
    );
  }

  /** Casts a vote on a proposal on behalf of a member. */
  voteOnProposal(
    networkId: ResourceId,
    proposalId: ResourceId,
    input: VoteOnProposalInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request(
      "POST",
      "VoteOnProposal",
      "/networks/{networkId}/proposals/{proposalId}/votes",
      { pathParams: { networkId, proposalId }, body: { ...input }, ...options }
    );
  }

  /** Returns the tags of a resource. */
  listTagsForResource(resourceArn: Arn, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      ...options,
    });
  }

  /** Adds or overwrites tags for a resource. */
  tagResource(
    resourceArn: Arn,
    input: TagResourceInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body: { ...input },
      ...options,
    });
  }

  /** Rejects an invitation to join a network. */
  rejectInvitation(invitationId: ResourceId, options?: RequestOptions): Promise<JsonObject> {
    return this.request("DELETE", "RejectInvitation", "/invitations/{invitationId}", {
      pathParams: { invitationId },
      ...options,
    });
  }

  /** Removes the specified tags from a resource. */
  untagResource(
    resourceArn: Arn,
    query: UntagResourceQuery,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn },
      query: { tagKeys: query.tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ManagedBlockchainClientConfig = {}
): ManagedBlockchainClient {
  return new ManagedBlockchainClient(config);
}
