/**
 * Semantic MCP server for the Mastodon REST API.
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MastodonClient,
  withPath,
  type QueryParams,
  type QueryValue,
} from "./client";

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown) => Promise<unknown>;
}

export interface McpToolResult {
  readonly tool: string;
  readonly content: ReadonlyArray<{ readonly type: "json"; readonly json: unknown }>;
}

const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

const asRecord = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;

const readValue = (source: unknown, key: string): unknown => {
  const record = asRecord(source);
  if (!record) return undefined;
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
};

const readString = (source: unknown, key: string): string | undefined => {
  const value = readValue(source, key);
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return undefined;
};

const pathParamsOf = (path: string): ReadonlyArray<string> =>
  Array.from(path.matchAll(/\{([^}]+)\}/g), (match) => match[1] ?? "");

const querySchemaFor = (keys: ReadonlyArray<string>): z.ZodObject<z.ZodRawShape, "strict"> => {
  const shape: z.ZodRawShape = {};
  for (const rawKey of keys) {
    const required = rawKey.startsWith("*");
    const key = required ? rawKey.slice(1) : rawKey;
    shape[key] = required ? queryValueSchema : queryValueSchema.optional();
  }
  return z.object(shape).strict();
};

const inputSchemaFor = (
  pathParams: ReadonlyArray<string>,
  queryKeys: ReadonlyArray<string>,
  hasBody: boolean
): z.ZodTypeAny => {
  const shape: z.ZodRawShape = {};
  for (const key of pathParams) shape[key] = z.string().min(1);
  if (queryKeys.length > 0) shape["query"] = querySchemaFor(queryKeys).optional();
  if (hasBody) shape["body"] = z.unknown().optional();
  return z.object(shape).strict();
};

const readQuery = (source: unknown, keys: ReadonlyArray<string>): QueryParams | undefined => {
  if (keys.length === 0) return undefined;
  const nested = asRecord(readValue(source, "query"));
  const out: Record<string, QueryValue> = {};
  if (!nested) return out;
  for (const rawKey of keys) {
    const key = rawKey.startsWith("*") ? rawKey.slice(1) : rawKey;
    const value = nested[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.map((item) => (typeof item === "number" ? item : String(item)));
    }
  }
  return out;
};

/**
 * Route table. Format: `METHOD|PATH|TOOL_NAME|QUERY_KEYS|BODY_FLAG`.
 * Query keys are comma separated; a `*` prefix marks a required parameter.
 * The body flag is `b` when the operation accepts a request body.
 */
const ROUTES: ReadonlyArray<string> = [
  "GET|/api/oembed|getOembed|url,maxwidth,maxheight|",
  "GET|/api/proofs|getProofs|provider,username|",
  "POST|/api/v1/accounts|createAccount||b",
  "GET|/api/v1/accounts/relationships|getAccountRelationships|*id|",
  "GET|/api/v1/accounts/search|searchAccounts|*q,limit,resolve,following|",
  "PATCH|/api/v1/accounts/update_credentials|updateCredentials||b",
  "GET|/api/v1/accounts/verify_credentials|verifyCredentials||",
  "GET|/api/v1/accounts/{id}|getAccount||",
  "POST|/api/v1/accounts/{id}/block|blockAccount||",
  "GET|/api/v1/accounts/{id}/featured_tags|getAccountFeaturedTags||",
  "POST|/api/v1/accounts/{id}/follow|followAccount||b",
  "GET|/api/v1/accounts/{id}/followers|getAccountFollowers|max_id,since_id,limit|",
  "GET|/api/v1/accounts/{id}/following|getAccountFollowing|max_id,since_id,limit|",
  "GET|/api/v1/accounts/{id}/identity_proofs|getAccountIdentityProofs||",
  "GET|/api/v1/accounts/{id}/lists|getAccountLists||",
  "POST|/api/v1/accounts/{id}/mute|muteAccount||b",
  "POST|/api/v1/accounts/{id}/note|setAccountNote||b",
  "POST|/api/v1/accounts/{id}/pin|pinAccount||",
  "GET|/api/v1/accounts/{id}/statuses|getAccountStatuses||",
  "POST|/api/v1/accounts/{id}/unblock|unblockAccount||",
  "POST|/api/v1/accounts/{id}/unfollow|unfollowAccount||",
  "POST|/api/v1/accounts/{id}/unmute|unmuteAccount||",
  "POST|/api/v1/accounts/{id}/unpin|unpinAccount||",
  "GET|/api/v1/admin/accounts|getAdminAccounts|local,remote,by_domain,active,pending,disabled,silenced,suspended,staff,username,display_name,email,ip|",
  "GET|/api/v1/admin/accounts/{id}|getAdminAccount||",
  "POST|/api/v1/admin/accounts/{id}/action|actOnAdminAccount||b",
  "POST|/api/v1/admin/accounts/{id}/approve|approveAdminAccount||",
  "POST|/api/v1/admin/accounts/{id}/enable|enableAdminAccount||",
  "POST|/api/v1/admin/accounts/{id}/reject|rejectAdminAccount||",
  "POST|/api/v1/admin/accounts/{id}/unsilence|unsilenceAdminAccount||",
  "POST|/api/v1/admin/accounts/{id}/unsuspend|unsuspendAdminAccount||",
  "GET|/api/v1/admin/reports|getAdminReports|resolved,account_id,target_account_id|",
  "GET|/api/v1/admin/reports/{id}|getAdminReport||",
  "POST|/api/v1/admin/reports/{id}/assign_to_self|assignAdminReportToSelf||",
  "POST|/api/v1/admin/reports/{id}/reopen|reopenAdminReport||",
  "POST|/api/v1/admin/reports/{id}/resolve|resolveAdminReport||",
  "POST|/api/v1/admin/reports/{id}/unassign|unassignAdminReport||",
  "GET|/api/v1/announcements|getAnnouncements|with_dismissed|",
  "POST|/api/v1/announcements/{id}/dismiss|dismissAnnouncement||",
  "DELETE|/api/v1/announcements/{id}/reactions/{name}|deleteAnnouncementReaction||",
  "PUT|/api/v1/announcements/{id}/reactions/{name}|putAnnouncementReaction||",
  "POST|/api/v1/apps|createApp||b",
  "GET|/api/v1/apps/verify_credentials|verifyAppCredentials||",
  "GET|/api/v1/blocks|getBlocks|limit,max_id,since_id|",
  "GET|/api/v1/bookmarks|getBookmarks|limit,max_id,since_id,min_id|",
  "GET|/api/v1/conversations|getConversations|limit,max_id,since_id,min_id|",
  "DELETE|/api/v1/conversations/{id}|deleteConversation||",
  "POST|/api/v1/conversations/{id}/read|readConversation||",
  "GET|/api/v1/custom_emojis|getCustomEmojis||",
  "GET|/api/v1/directory|getDirectory|limit,offset,order,local|",
  "DELETE|/api/v1/domain_blocks|deleteDomainBlock|*domain|",
  "GET|/api/v1/domain_blocks|getDomainBlocks|limit,max_id,since_id|",
  "POST|/api/v1/domain_blocks|createDomainBlock||b",
  "GET|/api/v1/endorsements|getEndorsements|limit,max_id,since_id|",
  "GET|/api/v1/favourites|getFavourites|limit,max_id,min_id|",
  "GET|/api/v1/featured_tags|getFeaturedTags||",
  "POST|/api/v1/featured_tags|createFeaturedTag||b",
  "GET|/api/v1/featured_tags/suggestions|getFeaturedTagSuggestions||",
  "DELETE|/api/v1/featured_tags/{id}|deleteFeaturedTag||",
  "GET|/api/v1/filters|getFilters||",
  "POST|/api/v1/filters|createFilter||b",
  "DELETE|/api/v1/filters/{id}|deleteFilter||",
  "GET|/api/v1/filters/{id}|getFilter||",
  "PUT|/api/v1/filters/{id}|updateFilter||b",
  "GET|/api/v1/follow_requests|getFollowRequests|limit|",
  "POST|/api/v1/follow_requests/{id}/authorize|authorizeFollowRequest||",
  "POST|/api/v1/follow_requests/{id}/reject|rejectFollowRequest||",
  "GET|/api/v1/instance|getInstance||",
  "GET|/api/v1/instance/activity|getInstanceActivity||",
  "GET|/api/v1/instance/peers|getInstancePeers||",
  "DELETE|/api/v1/lists|deleteList||",
  "GET|/api/v1/lists|getLists||",
  "POST|/api/v1/lists|createList||b",
  "PUT|/api/v1/lists|updateList||b",
  "GET|/api/v1/lists/{id}|getList||",
  "DELETE|/api/v1/lists/{id}/accounts|deleteListAccounts|*account_ids|",
  "GET|/api/v1/lists/{id}/accounts|getListAccounts|limit,max_id,since_id|",
  "POST|/api/v1/lists/{id}/accounts|addListAccounts||b",
  "GET|/api/v1/markers|getMarkers|*timeline|",
  "POST|/api/v1/markers|createMarkers||b",
  "POST|/api/v1/media|createMedia||b",
  "GET|/api/v1/media/{id}|getMedia||",
  "POST|/api/v1/media/{id}|updateMedia||b",
  "GET|/api/v1/mutes|getMutes|limit,max_id,since_id|",
  "GET|/api/v1/notifications|getNotifications|limit,max_id,since_id,min_id,exclude_types,account_id|",
  "POST|/api/v1/notifications/clear|clearNotifications||",
  "GET|/api/v1/notifications/{id}|getNotification||",
  "POST|/api/v1/notifications/{id}/dismiss|dismissNotification||",
  "GET|/api/v1/polls/{id}|getPoll||",
  "POST|/api/v1/polls/{id}|votePoll||b",
  "GET|/api/v1/preferences|getPreferences||",
  "DELETE|/api/v1/push/subscription|deletePushSubscription||",
  "GET|/api/v1/push/subscription|getPushSubscription||",
  "POST|/api/v1/push/subscription|createPushSubscription||b",
  "PUT|/api/v1/push/subscription|updatePushSubscription||b",
  "POST|/api/v1/reports|createReport||b",
  "GET|/api/v1/scheduled_statuses|getScheduledStatuses|limit,max_id,since_id,min_id|",
  "DELETE|/api/v1/scheduled_statuses/{id}|deleteScheduledStatus||",
  "GET|/api/v1/scheduled_statuses/{id}|getScheduledStatus||",
  "PUT|/api/v1/scheduled_statuses/{id}|updateScheduledStatus||b",
  "POST|/api/v1/statuses|createStatus||b",
  "DELETE|/api/v1/statuses/{id}|deleteStatus||",
  "GET|/api/v1/statuses/{id}|getStatus||",
  "POST|/api/v1/statuses/{id}/bookmark|bookmarkStatus||",
  "GET|/api/v1/statuses/{id}/context|getStatusContext||",
  "POST|/api/v1/statuses/{id}/favourite|favouriteStatus||",
  "GET|/api/v1/statuses/{id}/favourited_by|getStatusFavouritedBy||",
  "POST|/api/v1/statuses/{id}/mute|muteStatus||",
  "POST|/api/v1/statuses/{id}/pin|pinStatus||",
  "POST|/api/v1/statuses/{id}/reblog|reblogStatus||b",
  "GET|/api/v1/statuses/{id}/reblogged_by|getStatusRebloggedBy||",
  "POST|/api/v1/statuses/{id}/unbookmark|unbookmarkStatus||",
  "POST|/api/v1/statuses/{id}/unfavourite|unfavouriteStatus||",
  "POST|/api/v1/statuses/{id}/unmute|unmuteStatus||",
  "POST|/api/v1/statuses/{id}/unpin|unpinStatus||",
  "POST|/api/v1/statuses/{id}/unreblog|unreblogStatus||",
  "GET|/api/v1/suggestions|getSuggestions|limit|",
  "DELETE|/api/v1/suggestions/{id}|deleteSuggestion||",
  "GET|/api/v1/timelines/home|getHomeTimeline|local,limit,max_id,since_id,min_id|",
  "GET|/api/v1/timelines/list/{list_id}|getListTimeline|limit,max_id,since_id,min_id|",
  "GET|/api/v1/timelines/public|getPublicTimeline|local,remote,only_media,limit,max_id,since_id,min_id|",
  "GET|/api/v1/timelines/tag/{hashtag}|getTagTimeline|local,remote,only_media,limit,max_id,since_id,min_id|",
  "GET|/api/v1/trends|getTrends|limit|",
  "GET|/api/v2/search|searchV2|*q,limit,resolve,following,account_id,max_id,min_id,type,exclude_unreviewed,offset|",
  "GET|/oauth/authorize|authorizeOAuth|*response_type,*client_id,*redirect_uri,scope,force_login|",
  "POST|/oauth/revoke|revokeOAuthToken||b",
  "POST|/oauth/token|createOAuthToken||b",
];

interface ParsedRoute {
  readonly method: string;
  readonly path: string;
  readonly name: string;
  readonly queryKeys: ReadonlyArray<string>;
  readonly hasBody: boolean;
}

const parseRoute = (route: string): ParsedRoute => {
  const [method = "", path = "", name = "", queryCsv = "", bodyFlag = ""] = route.split("|");
  const queryKeys = queryCsv.length > 0 ? queryCsv.split(",") : [];
  return { method, path, name, queryKeys, hasBody: bodyFlag === "b" };
};

export const createMastodonMcpTools = (resolveClient: () => MastodonClient): ReadonlyArray<McpTool> =>
  ROUTES.map((route) => {
    const { method, path, name, queryKeys, hasBody } = parseRoute(route);
    const pathParams = pathParamsOf(path);
    const inputSchema = inputSchemaFor(pathParams, queryKeys, hasBody);
    const handler = async (raw: unknown): Promise<unknown> => {
      const parsed = inputSchema.safeParse(raw === undefined || raw === null ? {} : raw);
      if (!parsed.success) {
        throw new Error(`Invalid input for ${name}: ${parsed.error.message}`);
      }
      const input: unknown = parsed.data;
      const values: Record<string, string> = {};
      for (const key of pathParams) {
        const value = readString(input, key);
        if (value === undefined) throw new Error(`Missing path parameter "${key}" for ${name}`);
        values[key] = value;
      }
      const query = readQuery(input, queryKeys);
      const body = hasBody ? readValue(input, "body") : undefined;
      const client = resolveClient();
      return client.request(method, withPath(path, values), { query, body });
    };
    return {
      name,
      description: `Mastodon REST API operation: ${method} ${path}.`,
      method,
      path,
      inputSchema,
      handler,
    };
  });

let sharedClient: MastodonClient | null = null;

const resolveSharedClient = (): MastodonClient => {
  if (sharedClient === null) {
    const env = typeof process === "undefined" ? undefined : process.env;
    sharedClient = new MastodonClient({
      baseUrl: env?.MASTODON_BASE_URL ?? "https://mastodon.social",
      accessToken: env?.MASTODON_ACCESS_TOKEN,
    });
  }
  return sharedClient;
};

export const MCP_TOOLS: ReadonlyArray<McpTool> = createMastodonMcpTools(resolveSharedClient);

export const MCP_TOOL_NAMES: ReadonlyArray<string> = MCP_TOOLS.map((tool) => tool.name);

export const findMcpTool = (name: string): McpTool | undefined =>
  MCP_TOOLS.find((tool) => tool.name === name);

export const callMcpTool = async (name: string, args: unknown): Promise<McpToolResult> => {
  const tool = findMcpTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  const json = await tool.handler(args);
  return { tool: tool.name, content: [{ type: "json", json }] };
};

export const MCP_SERVER_INFO = {
  name: "mastodon-mcp",
  version: "1.0.0",
  description: "Semantic MCP server exposing every Mastodon REST API operation as a strict Zod tool.",
} as const;
