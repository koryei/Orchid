/**
 * Zero-dependency TypeScript SDK for the Bungie.Net API
 * (`apisguru-apis-bungie.net-2.18.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP verbs used by the Bungie.Net API document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar accepted as a query-string value. */
export type QueryValue = string | number | boolean | null | undefined;

/** Array-of-scalars accepted as a comma separated query-string value. */
export type QueryArray = readonly (string | number)[];

/** Any value accepted for a path or query parameter. */
export type ParamValue = QueryValue | QueryArray;

/** JSON value accepted as a request body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { readonly [key: string]: JsonValue };

/** `[method, path template, operationId, comma separated query parameter names]`. */
export type OperationTuple = readonly [method: HttpMethod, path: string, operationId: string, query: string];

/**
 * Every operation of the Bungie.Net API document, in document order.
 * Path placeholders are written as `{name}`.
 */
export const OPERATIONS: readonly OperationTuple[] = [
  ["GET", "/App/ApiUsage/{applicationId}/", "App.GetApplicationApiUsage", "end,start"],
  ["GET", "/App/FirstParty/", "App.GetBungieApplications", ""],
  ["GET", "/CommunityContent/Get/{sort}/{mediaFilter}/{page}/", "CommunityContent.GetCommunityContent", ""],
  ["GET", "/Content/GetContentById/{id}/{locale}/", "Content.GetContentById", "head"],
  ["GET", "/Content/GetContentByTagAndType/{tag}/{type}/{locale}/", "Content.GetContentByTagAndType", "head"],
  ["GET", "/Content/GetContentType/{type}/", "Content.GetContentType", ""],
  ["GET", "/Content/Rss/NewsArticles/{pageToken}/", "Content.RssNewsArticles", "categoryfilter,includebody"],
  ["GET", "/Content/Search/{locale}/", "Content.SearchContentWithText", "ctype,currentpage,head,searchtext,source,tag"],
  ["GET", "/Content/SearchContentByTagAndType/{tag}/{type}/{locale}/", "Content.SearchContentByTagAndType", "currentpage,head,itemsperpage"],
  ["GET", "/Content/SearchHelpArticles/{searchtext}/{size}/", "Content.SearchHelpArticles", ""],
  ["POST", "/Destiny2/Actions/Items/EquipItem/", "Destiny2.EquipItem", ""],
  ["POST", "/Destiny2/Actions/Items/EquipItems/", "Destiny2.EquipItems", ""],
  ["POST", "/Destiny2/Actions/Items/InsertSocketPlug/", "Destiny2.InsertSocketPlug", ""],
  ["POST", "/Destiny2/Actions/Items/InsertSocketPlugFree/", "Destiny2.InsertSocketPlugFree", ""],
  ["POST", "/Destiny2/Actions/Items/PullFromPostmaster/", "Destiny2.PullFromPostmaster", ""],
  ["POST", "/Destiny2/Actions/Items/SetLockState/", "Destiny2.SetItemLockState", ""],
  ["POST", "/Destiny2/Actions/Items/SetTrackedState/", "Destiny2.SetQuestTrackedState", ""],
  ["POST", "/Destiny2/Actions/Items/TransferItem/", "Destiny2.TransferItem", ""],
  ["POST", "/Destiny2/Actions/Loadouts/ClearLoadout/", "Destiny2.ClearLoadout", ""],
  ["POST", "/Destiny2/Actions/Loadouts/EquipLoadout/", "Destiny2.EquipLoadout", ""],
  ["POST", "/Destiny2/Actions/Loadouts/SnapshotLoadout/", "Destiny2.SnapshotLoadout", ""],
  ["POST", "/Destiny2/Actions/Loadouts/UpdateLoadoutIdentifiers/", "Destiny2.UpdateLoadoutIdentifiers", ""],
  ["GET", "/Destiny2/Armory/Search/{type}/{searchTerm}/", "Destiny2.SearchDestinyEntities", "page"],
  ["POST", "/Destiny2/Awa/AwaProvideAuthorizationResult/", "Destiny2.AwaProvideAuthorizationResult", ""],
  ["GET", "/Destiny2/Awa/GetActionToken/{correlationId}/", "Destiny2.AwaGetActionToken", ""],
  ["POST", "/Destiny2/Awa/Initialize/", "Destiny2.AwaInitializeRequest", ""],
  ["GET", "/Destiny2/Clan/ClanBannerDictionary/", "Destiny2.GetClanBannerSource", ""],
  ["GET", "/Destiny2/Clan/{groupId}/WeeklyRewardState/", "Destiny2.GetClanWeeklyRewardState", ""],
  ["GET", "/Destiny2/Manifest/", "Destiny2.GetDestinyManifest", ""],
  ["GET", "/Destiny2/Manifest/{entityType}/{hashIdentifier}/", "Destiny2.GetDestinyEntityDefinition", ""],
  ["GET", "/Destiny2/Milestones/", "Destiny2.GetPublicMilestones", ""],
  ["GET", "/Destiny2/Milestones/{milestoneHash}/Content/", "Destiny2.GetPublicMilestoneContent", ""],
  ["POST", "/Destiny2/SearchDestinyPlayerByBungieName/{membershipType}/", "Destiny2.SearchDestinyPlayerByBungieName", ""],
  ["GET", "/Destiny2/Stats/AggregateClanStats/{groupId}/", "Destiny2.GetClanAggregateStats", "modes"],
  ["GET", "/Destiny2/Stats/Definition/", "Destiny2.GetHistoricalStatsDefinition", ""],
  ["GET", "/Destiny2/Stats/Leaderboards/Clans/{groupId}/", "Destiny2.GetClanLeaderboards", "maxtop,modes,statid"],
  ["GET", "/Destiny2/Stats/Leaderboards/{membershipType}/{destinyMembershipId}/{characterId}/", "Destiny2.GetLeaderboardsForCharacter", "maxtop,modes,statid"],
  ["GET", "/Destiny2/Stats/PostGameCarnageReport/{activityId}/", "Destiny2.GetPostGameCarnageReport", ""],
  ["POST", "/Destiny2/Stats/PostGameCarnageReport/{activityId}/Report/", "Destiny2.ReportOffensivePostGameCarnageReportPlayer", ""],
  ["GET", "/Destiny2/Vendors/", "Destiny2.GetPublicVendors", "components"],
  ["GET", "/Destiny2/{membershipType}/Account/{destinyMembershipId}/Character/{characterId}/Stats/", "Destiny2.GetHistoricalStats", "dayend,daystart,groups,modes,periodType"],
  ["GET", "/Destiny2/{membershipType}/Account/{destinyMembershipId}/Character/{characterId}/Stats/Activities/", "Destiny2.GetActivityHistory", "count,mode,page"],
  ["GET", "/Destiny2/{membershipType}/Account/{destinyMembershipId}/Character/{characterId}/Stats/AggregateActivityStats/", "Destiny2.GetDestinyAggregateActivityStats", ""],
  ["GET", "/Destiny2/{membershipType}/Account/{destinyMembershipId}/Character/{characterId}/Stats/UniqueWeapons/", "Destiny2.GetUniqueWeaponHistory", ""],
  ["GET", "/Destiny2/{membershipType}/Account/{destinyMembershipId}/Stats/", "Destiny2.GetHistoricalStatsForAccount", "groups"],
  ["GET", "/Destiny2/{membershipType}/Account/{destinyMembershipId}/Stats/Leaderboards/", "Destiny2.GetLeaderboards", "maxtop,modes,statid"],
  ["GET", "/Destiny2/{membershipType}/Profile/{destinyMembershipId}/", "Destiny2.GetProfile", "components"],
  ["GET", "/Destiny2/{membershipType}/Profile/{destinyMembershipId}/Character/{characterId}/", "Destiny2.GetCharacter", "components"],
  ["GET", "/Destiny2/{membershipType}/Profile/{destinyMembershipId}/Character/{characterId}/Collectibles/{collectiblePresentationNodeHash}/", "Destiny2.GetCollectibleNodeDetails", "components"],
  ["GET", "/Destiny2/{membershipType}/Profile/{destinyMembershipId}/Character/{characterId}/Vendors/", "Destiny2.GetVendors", "components,filter"],
  ["GET", "/Destiny2/{membershipType}/Profile/{destinyMembershipId}/Character/{characterId}/Vendors/{vendorHash}/", "Destiny2.GetVendor", "components"],
  ["GET", "/Destiny2/{membershipType}/Profile/{destinyMembershipId}/Item/{itemInstanceId}/", "Destiny2.GetItem", "components"],
  ["GET", "/Destiny2/{membershipType}/Profile/{membershipId}/LinkedProfiles/", "Destiny2.GetLinkedProfiles", "getAllMemberships"],
  ["GET", "/Fireteam/Clan/{groupId}/ActiveCount/", "Fireteam.GetActivePrivateClanFireteamCount", ""],
  ["GET", "/Fireteam/Clan/{groupId}/Available/{platform}/{activityType}/{dateRange}/{slotFilter}/{publicOnly}/{page}/", "Fireteam.GetAvailableClanFireteams", "excludeImmediate,langFilter"],
  ["GET", "/Fireteam/Clan/{groupId}/My/{platform}/{includeClosed}/{page}/", "Fireteam.GetMyClanFireteams", "groupFilter,langFilter"],
  ["GET", "/Fireteam/Clan/{groupId}/Summary/{fireteamId}/", "Fireteam.GetClanFireteam", ""],
  ["GET", "/Fireteam/Search/Available/{platform}/{activityType}/{dateRange}/{slotFilter}/{page}/", "Fireteam.SearchPublicAvailableClanFireteams", "excludeImmediate,langFilter"],
  ["GET", "/Forum/GetCoreTopicsPaged/{page}/{sort}/{quickDate}/{categoryFilter}/", "Forum.GetCoreTopicsPaged", "locales"],
  ["GET", "/Forum/GetForumTagSuggestions/", "Forum.GetForumTagSuggestions", "partialtag"],
  ["GET", "/Forum/GetPostAndParent/{childPostId}/", "Forum.GetPostAndParent", "showbanned"],
  ["GET", "/Forum/GetPostAndParentAwaitingApproval/{childPostId}/", "Forum.GetPostAndParentAwaitingApproval", "showbanned"],
  ["GET", "/Forum/GetPostsThreadedPaged/{parentPostId}/{page}/{pageSize}/{replySize}/{getParentPost}/{rootThreadMode}/{sortMode}/", "Forum.GetPostsThreadedPaged", "showbanned"],
  ["GET", "/Forum/GetPostsThreadedPagedFromChild/{childPostId}/{page}/{pageSize}/{replySize}/{rootThreadMode}/{sortMode}/", "Forum.GetPostsThreadedPagedFromChild", "showbanned"],
  ["GET", "/Forum/GetTopicForContent/{contentId}/", "Forum.GetTopicForContent", ""],
  ["GET", "/Forum/GetTopicsPaged/{page}/{pageSize}/{group}/{sort}/{quickDate}/{categoryFilter}/", "Forum.GetTopicsPaged", "locales,tagstring"],
  ["GET", "/Forum/Poll/{topicId}/", "Forum.GetPoll", ""],
  ["POST", "/Forum/Recruit/Summaries/", "Forum.GetRecruitmentThreadSummaries", ""],
  ["GET", "/GetAvailableLocales/", ".GetAvailableLocales", ""],
  ["GET", "/GlobalAlerts/", ".GetGlobalAlerts", "includestreaming"],
  ["GET", "/GroupV2/GetAvailableAvatars/", "GroupV2.GetAvailableAvatars", ""],
  ["GET", "/GroupV2/GetAvailableThemes/", "GroupV2.GetAvailableThemes", ""],
  ["GET", "/GroupV2/GetUserClanInviteSetting/{mType}/", "GroupV2.GetUserClanInviteSetting", ""],
  ["GET", "/GroupV2/Name/{groupName}/{groupType}/", "GroupV2.GetGroupByName", ""],
  ["POST", "/GroupV2/NameV2/", "GroupV2.GetGroupByNameV2", ""],
  ["POST", "/GroupV2/Recommended/{groupType}/{createDateRange}/", "GroupV2.GetRecommendedGroups", ""],
  ["GET", "/GroupV2/Recover/{membershipType}/{membershipId}/{groupType}/", "GroupV2.RecoverGroupForFounder", ""],
  ["POST", "/GroupV2/Search/", "GroupV2.GroupSearch", ""],
  ["GET", "/GroupV2/User/Potential/{membershipType}/{membershipId}/{filter}/{groupType}/", "GroupV2.GetPotentialGroupsForMember", ""],
  ["GET", "/GroupV2/User/{membershipType}/{membershipId}/{filter}/{groupType}/", "GroupV2.GetGroupsForMember", ""],
  ["GET", "/GroupV2/{groupId}/", "GroupV2.GetGroup", ""],
  ["POST", "/GroupV2/{groupId}/Admin/AbdicateFoundership/{membershipType}/{founderIdNew}/", "GroupV2.AbdicateFoundership", ""],
  ["GET", "/GroupV2/{groupId}/AdminsAndFounder/", "GroupV2.GetAdminsAndFounderOfGroup", "currentpage"],
  ["GET", "/GroupV2/{groupId}/Banned/", "GroupV2.GetBannedMembersOfGroup", "currentpage"],
  ["POST", "/GroupV2/{groupId}/Edit/", "GroupV2.EditGroup", ""],
  ["POST", "/GroupV2/{groupId}/EditClanBanner/", "GroupV2.EditClanBanner", ""],
  ["POST", "/GroupV2/{groupId}/EditFounderOptions/", "GroupV2.EditFounderOptions", ""],
  ["GET", "/GroupV2/{groupId}/Members/", "GroupV2.GetMembersOfGroup", "currentpage,memberType,nameSearch"],
  ["POST", "/GroupV2/{groupId}/Members/Approve/{membershipType}/{membershipId}/", "GroupV2.ApprovePending", ""],
  ["POST", "/GroupV2/{groupId}/Members/ApproveAll/", "GroupV2.ApproveAllPending", ""],
  ["POST", "/GroupV2/{groupId}/Members/ApproveList/", "GroupV2.ApprovePendingForList", ""],
  ["POST", "/GroupV2/{groupId}/Members/DenyAll/", "GroupV2.DenyAllPending", ""],
  ["POST", "/GroupV2/{groupId}/Members/DenyList/", "GroupV2.DenyPendingForList", ""],
  ["POST", "/GroupV2/{groupId}/Members/IndividualInvite/{membershipType}/{membershipId}/", "GroupV2.IndividualGroupInvite", ""],
  ["POST", "/GroupV2/{groupId}/Members/IndividualInviteCancel/{membershipType}/{membershipId}/", "GroupV2.IndividualGroupInviteCancel", ""],
  ["GET", "/GroupV2/{groupId}/Members/InvitedIndividuals/", "GroupV2.GetInvitedIndividuals", "currentpage"],
  ["GET", "/GroupV2/{groupId}/Members/Pending/", "GroupV2.GetPendingMemberships", "currentpage"],
  ["POST", "/GroupV2/{groupId}/Members/{membershipType}/{membershipId}/Ban/", "GroupV2.BanMember", ""],
  ["POST", "/GroupV2/{groupId}/Members/{membershipType}/{membershipId}/Kick/", "GroupV2.KickMember", ""],
  ["POST", "/GroupV2/{groupId}/Members/{membershipType}/{membershipId}/SetMembershipType/{memberType}/", "GroupV2.EditGroupMembership", ""],
  ["POST", "/GroupV2/{groupId}/Members/{membershipType}/{membershipId}/Unban/", "GroupV2.UnbanMember", ""],
  ["GET", "/GroupV2/{groupId}/OptionalConversations/", "GroupV2.GetGroupOptionalConversations", ""],
  ["POST", "/GroupV2/{groupId}/OptionalConversations/Add/", "GroupV2.AddOptionalConversation", ""],
  ["POST", "/GroupV2/{groupId}/OptionalConversations/Edit/{conversationId}/", "GroupV2.EditOptionalConversation", ""],
  ["GET", "/Settings/", ".GetCommonSettings", ""],
  ["GET", "/Social/Friends/", "Social.GetFriendList", ""],
  ["POST", "/Social/Friends/Add/{membershipId}/", "Social.IssueFriendRequest", ""],
  ["POST", "/Social/Friends/Remove/{membershipId}/", "Social.RemoveFriend", ""],
  ["GET", "/Social/Friends/Requests/", "Social.GetFriendRequestList", ""],
  ["POST", "/Social/Friends/Requests/Accept/{membershipId}/", "Social.AcceptFriendRequest", ""],
  ["POST", "/Social/Friends/Requests/Decline/{membershipId}/", "Social.DeclineFriendRequest", ""],
  ["POST", "/Social/Friends/Requests/Remove/{membershipId}/", "Social.RemoveFriendRequest", ""],
  ["GET", "/Social/PlatformFriends/{friendPlatform}/{page}/", "Social.GetPlatformFriendList", ""],
  ["POST", "/Tokens/Partner/ApplyMissingOffers/{partnerApplicationId}/{targetBnetMembershipId}/", "Tokens.ApplyMissingPartnerOffersWithoutClaim", ""],
  ["POST", "/Tokens/Partner/ClaimOffer/", "Tokens.ClaimPartnerOffer", ""],
  ["POST", "/Tokens/Partner/ForceDropsRepair/", "Tokens.ForceDropsRepair", ""],
  ["GET", "/Tokens/Partner/History/{partnerApplicationId}/{targetBnetMembershipId}/", "Tokens.GetPartnerOfferSkuHistory", ""],
  ["GET", "/Tokens/Partner/History/{targetBnetMembershipId}/Application/{partnerApplicationId}/", "Tokens.GetPartnerRewardHistory", ""],
  ["GET", "/Tokens/Rewards/BungieRewards/", "Tokens.GetBungieRewardsList", ""],
  ["GET", "/Tokens/Rewards/GetRewardsForPlatformUser/{membershipId}/{membershipType}/", "Tokens.GetBungieRewardsForPlatformUser", ""],
  ["GET", "/Tokens/Rewards/GetRewardsForUser/{membershipId}/", "Tokens.GetBungieRewardsForUser", ""],
  ["GET", "/Trending/Categories/", "Trending.GetTrendingCategories", ""],
  ["GET", "/Trending/Categories/{categoryId}/{pageNumber}/", "Trending.GetTrendingCategory", ""],
  ["GET", "/Trending/Details/{trendingEntryType}/{identifier}/", "Trending.GetTrendingEntryDetail", ""],
  ["GET", "/User/GetAvailableThemes/", "User.GetAvailableThemes", ""],
  ["GET", "/User/GetBungieNetUserById/{id}/", "User.GetBungieNetUserById", ""],
  ["GET", "/User/GetCredentialTypesForTargetAccount/{membershipId}/", "User.GetCredentialTypesForTargetAccount", ""],
  ["GET", "/User/GetMembershipFromHardLinkedCredential/{crType}/{credential}/", "User.GetMembershipFromHardLinkedCredential", ""],
  ["GET", "/User/GetMembershipsById/{membershipId}/{membershipType}/", "User.GetMembershipDataById", ""],
  ["GET", "/User/GetMembershipsForCurrentUser/", "User.GetMembershipDataForCurrentUser", ""],
  ["GET", "/User/GetSanitizedPlatformDisplayNames/{membershipId}/", "User.GetSanitizedPlatformDisplayNames", ""],
  ["POST", "/User/Search/GlobalName/{page}/", "User.SearchByGlobalNamePost", ""],
  ["GET", "/User/Search/Prefix/{displayNamePrefix}/{page}/", "User.SearchByGlobalNamePrefix", ""],
  ["GET", "/UserSystemOverrides/", ".GetUserSystemOverrides", ""],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Every operation id exposed by this SDK. */
export type OperationId = (typeof OPERATIONS)[number][2];

const OPERATION_INDEX: ReadonlyMap<string, OperationTuple> = new Map(
  OPERATIONS.map((operation) => [operation[2], operation])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Parameters accepted by {@link OrchidClient.invoke}. */
export interface InvokeArgs {
  /** Path and query parameters, keyed by OpenAPI parameter name. */
  readonly params?: Readonly<Record<string, ParamValue>>;
  /** JSON request body for write operations. */
  readonly body?: JsonValue;
  /** Caller supplied abort signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bungie application key sent as the `X-API-Key` header. */
  apiKey?: string;
  /** OAuth access token sent as a `Bearer` authorization header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** The envelope Bungie.Net wraps around every response payload. */
export interface BungieResponse<T> {
  readonly Response?: T;
  readonly ErrorCode: number;
  readonly ErrorStatus: string;
  readonly Message: string;
  readonly ThrottleSeconds?: number;
  readonly MessageData?: Record<string, string>;
  readonly DetailedErrorTrace?: string;
}

/** Error thrown for non-2xx responses, Bungie error envelopes or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly errorCode: number | undefined;
  readonly errorStatus: string | undefined;

  constructor(message: string, status: number, body: unknown, errorCode?: number, errorStatus?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.errorCode = errorCode;
    this.errorStatus = errorStatus;
  }
}

const DEFAULT_BASE_URL = "https://www.bungie.net/Platform";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;
const SUCCESS_CODE = 1;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function envelopeFailure(parsed: unknown): { code: number; status: string; message: string } | null {
  const record = asRecord(parsed);
  if (record === null) {
    return null;
  }
  const code = record["ErrorCode"];
  if (typeof code !== "number" || code === SUCCESS_CODE) {
    return null;
  }
  const status = typeof record["ErrorStatus"] === "string" ? record["ErrorStatus"] : "Unknown";
  const message = typeof record["Message"] === "string" ? record["Message"] : "";
  return { code, status, message };
}

function flattenParam(value: ParamValue): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.map((entry) => String(entry)).join(",") : null;
  }
  const text = String(value);
  return text.length > 0 ? text : null;
}

/**
 * Typed client for the Bungie.Net API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const manifest = await client.invoke("Destiny2.GetDestinyManifest");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** The operation descriptor for an operation id, or `undefined` when unknown. */
  operation(operationId: string): EndpointSpec | undefined {
    const found = OPERATION_INDEX.get(operationId);
    return found ? { method: found[0], path: found[1], operationId: found[2] } : undefined;
  }

  /** Build a URL for a path template, substituting path params and appending the remaining ones. */
  buildUrl(pathTemplate: string, params: Readonly<Record<string, ParamValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const used = new Set<string>();
    const relative = pathTemplate.replace(PATH_PARAM, (_match, name: string) => {
      const value = flattenParam(params[name]);
      if (value === null) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      used.add(name);
      return encodeURIComponent(value);
    });
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(params)) {
      if (used.has(key)) {
        continue;
      }
      const text = flattenParam(value);
      if (text !== null) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Invoke any operation of the API by its OpenAPI operation id. */
  async invoke<T = unknown>(operationId: OperationId, args: InvokeArgs = {}): Promise<T> {
    const operation = OPERATION_INDEX.get(operationId);
    if (!operation) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request<T>(operation[0], operation[1], args.params ?? {}, args.body, { signal: args.signal });
  }

  /** Invoke an operation and unwrap the `Response` payload of the Bungie envelope. */
  async invokeData<T = unknown>(operationId: OperationId, args: InvokeArgs = {}): Promise<T> {
    const envelope = await this.invoke<BungieResponse<T>>(operationId, args);
    return envelope.Response as T;
  }

  /** Low-level request helper, exposed for operations not present in the document. */
  async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    params: Readonly<Record<string, ParamValue>> = {},
    body?: JsonValue,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, params);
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (!response.ok) {
          if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        }

        const failure = envelopeFailure(parsed);
        if (failure !== null) {
          throw new ApiError(
            `${failure.code} ${failure.status}${failure.message ? `: ${failure.message}` : ""}`,
            response.status,
            parsed,
            failure.code,
            failure.status
          );
        }
        return parsed as T;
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
