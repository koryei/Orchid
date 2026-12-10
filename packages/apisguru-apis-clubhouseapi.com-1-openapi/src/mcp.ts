import { z } from "zod";
import { ApiError, ClubhouseClient, type JsonRecord } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Clubhouse API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-clubhouseapi.com-1-openapi";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

const paginationShape = {
  page_size: z.number().int().positive().optional().describe("Number of results per page"),
  page: z.number().int().positive().optional().describe("1-based page number"),
};

const paginationSchema = z.object(paginationShape).strict();

const phoneAuthSchema = z
  .object({ phone_number: z.string().min(3).describe("Phone number in E.164 form, e.g. +11234567890") })
  .strict();

const completePhoneAuthSchema = z
  .object({
    phone_number: z.string().min(3).describe("Phone number in E.164 form"),
    verification_code: z.string().min(1).describe("SMS verification code"),
  })
  .strict();

const checkForUpdateSchema = z
  .object({ is_testflight: z.number().int().optional().describe("1 when the build came from TestFlight") })
  .strict();

const createChannelSchema = z
  .object({
    club_id: z.number().int().nullable().optional().describe("Club hosting the room, or null"),
    event_id: z.number().int().nullable().optional().describe("Event the room belongs to, or null"),
    is_private: z.boolean().optional().describe("Create a private room"),
    is_social_mode: z.boolean().optional().describe("Create a social-mode room"),
    topic: z.string().nullable().optional().describe("Room topic"),
    user_ids: z.array(z.number().int()).optional().describe("Users to invite when the room opens"),
  })
  .strict();

const followSchema = z.object({ user_id: z.number().int().describe("User to follow") }).strict();

const clubSchema = z.object({ club_id: z.number().int().describe("Club identifier") }).strict();

const topicIdSchema = z.object({ topic_id: z.number().int().describe("Topic identifier") }).strict();

const eventsSchema = z
  .object({
    is_filtered: z.boolean().optional().describe("Return only filtered events"),
    ...paginationShape,
  })
  .strict();

const followingSchema = z
  .object({ user_id: z.number().int().optional().describe("User whose follow graph to read") })
  .strict();

const profileSchema = z.object({ user_id: z.number().int().describe("User identifier") }).strict();

const suggestedFollowsAllSchema = z
  .object({
    in_onboarding: z.boolean().optional().describe("Restrict to the onboarding flow"),
    ...paginationShape,
  })
  .strict();

const usersForTopicSchema = z
  .object({
    topic_id: z.number().int().optional().describe("Topic to look users up for"),
    ...paginationShape,
  })
  .strict();

const contactSchema = z
  .object({
    phone_number: z.string().min(3).describe("Contact phone number in E.164 form"),
    name: z.string().min(1).optional().describe("Contact display name"),
  })
  .strict();

const contactsSchema = z
  .object({
    club_id: z.number().int().nullable().optional().describe("Club to scope the lookup to, or null"),
    contacts: z.array(contactSchema).describe("Contacts to match against Clubhouse users"),
    upload_contacts: z.boolean().optional().describe("Persist the uploaded contacts"),
  })
  .strict();

const similarFollowsSchema = z
  .object({ user_id: z.number().int().optional().describe("Seed user for similarity") })
  .strict();

const suggestedSpeakersSchema = z
  .object({ channel: z.string().nullable().optional().describe("Channel to suggest speakers for") })
  .strict();

const waitlistInviteSchema = z.object({ user_id: z.number().int().describe("Waitlisted user to wave in") }).strict();

const inviteToAppSchema = z
  .object({
    name: z.string().min(1).describe("Invitee name"),
    phone_number: z.string().min(3).describe("Invitee phone number in E.164 form"),
    message: z.string().nullable().optional().describe("Optional personal message"),
  })
  .strict();

const joinChannelSchema = z
  .object({
    channel: z.string().min(1).describe("Channel slug"),
    attribution_details: z.string().optional().describe("Opaque base64 attribution blob"),
    attribution_source: z.string().optional().describe("Attribution source, e.g. feed"),
  })
  .strict();

const leaveChannelSchema = z.object({ channel: z.string().min(1).describe("Channel slug") }).strict();

const meSchema = z
  .object({
    return_blocked_ids: z.boolean().optional().describe("Include blocked user ids"),
    return_following_ids: z.boolean().optional().describe("Include followed user ids"),
    timezone_identifier: z.string().min(1).optional().describe("IANA timezone, e.g. America/Los_Angeles"),
  })
  .strict();

const actionTrailSchema = z
  .object({
    trail_type: z.string().min(1).describe("Trail event name, e.g. app_opened"),
    client_time_created: z.number().int().describe("Unix timestamp from the client"),
    blob_data: z.record(z.unknown()).optional().describe("Arbitrary analytics payload"),
  })
  .strict();

const recordActionTrailsSchema = z
  .object({ action_trails: z.array(actionTrailSchema).describe("Analytics trails to record") })
  .strict();

const refreshTokenSchema = z.object({ refresh: z.string().min(1).describe("Refresh token") }).strict();

const searchSchema = z
  .object({
    query: z.string().min(1).describe("Search query"),
    cofollows_only: z.boolean().optional().describe("Restrict to co-follows"),
    followers_only: z.boolean().optional().describe("Restrict to followers"),
    following_only: z.boolean().optional().describe("Restrict to followed accounts"),
  })
  .strict();

const updateNotificationsSchema = z
  .object({
    apn_token: z.string().nullable().optional().describe("APNs device token"),
    enable_trending: z.number().int().optional().describe("Trending notifications flag (-1 to skip)"),
    frequency: z.number().int().optional().describe("Notification frequency (-1 to skip)"),
    is_sandbox: z.boolean().optional().describe("APNs sandbox environment"),
    pause_till: z.number().int().optional().describe("Pause notifications until this timestamp (-1 to skip)"),
    system_enabled: z.number().int().optional().describe("System notification permission state"),
  })
  .strict();

const updateUsernameSchema = z.object({ username: z.string().min(1).describe("New username") }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ClubhouseClient): readonly McpTool[] {
  return [
    {
      name: "call_phone_number_auth",
      description: "Trigger a verification phone call for a phone number instead of an SMS code.",
      method: "POST",
      path: "/call_phone_number_auth",
      operationId: "callPhoneNumberAuth",
      inputSchema: phoneAuthSchema,
      handler: (input) => run(phoneAuthSchema, input, (p) => client.callPhoneNumberAuth({ phone_number: p.phone_number })),
    },
    {
      name: "check_for_update",
      description: "Ask whether a newer Clubhouse build is available for the calling app version.",
      method: "GET",
      path: "/check_for_update",
      operationId: "checkForUpdate",
      inputSchema: checkForUpdateSchema,
      handler: (input) => run(checkForUpdateSchema, input, (p) => client.checkForUpdate({ is_testflight: p.is_testflight })),
    },
    {
      name: "check_waitlist_status",
      description: "Read whether the authenticated account is waitlisted or still onboarding.",
      method: "POST",
      path: "/check_waitlist_status",
      operationId: "checkWaitlistStatus",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.checkWaitlistStatus()),
    },
    {
      name: "complete_phone_number_auth",
      description: "Exchange a phone number and SMS verification code for access, refresh and auth tokens.",
      method: "POST",
      path: "/complete_phone_number_auth",
      operationId: "completePhoneNumberAuth",
      inputSchema: completePhoneAuthSchema,
      handler: (input) =>
        run(completePhoneAuthSchema, input, (p) =>
          client.completePhoneNumberAuth({ phone_number: p.phone_number, verification_code: p.verification_code })
        ),
    },
    {
      name: "create_channel",
      description: "Create a new audio room, optionally private or in social mode, with invited users.",
      method: "POST",
      path: "/create_channel",
      operationId: "createChannel",
      inputSchema: createChannelSchema,
      handler: (input) =>
        run(createChannelSchema, input, (p) =>
          client.createChannel({
            club_id: p.club_id,
            event_id: p.event_id,
            is_private: p.is_private,
            is_social_mode: p.is_social_mode,
            topic: p.topic,
            user_ids: p.user_ids,
          })
        ),
    },
    {
      name: "follow",
      description: "Follow another Clubhouse user by id.",
      method: "POST",
      path: "/follow",
      operationId: "follow",
      inputSchema: followSchema,
      handler: (input) => run(followSchema, input, (p) => client.follow({ user_id: p.user_id })),
    },
    {
      name: "get_actionable_notifications",
      description: "List actionable notifications, such as invites and follow requests.",
      method: "GET",
      path: "/get_actionable_notifications",
      operationId: "getActionableNotifications",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getActionableNotifications()),
    },
    {
      name: "get_all_topics",
      description: "List every topic and nested sub-topic known to Clubhouse.",
      method: "GET",
      path: "/get_all_topics",
      operationId: "getAllTopics",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getAllTopics()),
    },
    {
      name: "get_channels",
      description: "List the currently open channels and events on the Clubhouse home feed.",
      method: "GET",
      path: "/get_channels",
      operationId: "getChannels",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getChannels()),
    },
    {
      name: "get_club",
      description: "Fetch a club by id, including membership flags and topics.",
      method: "POST",
      path: "/get_club",
      operationId: "getClub",
      inputSchema: clubSchema,
      handler: (input) => run(clubSchema, input, (p) => client.getClub({ club_id: p.club_id })),
    },
    {
      name: "get_clubs_for_topic",
      description: "List clubs tagged with a topic, paginated.",
      method: "POST",
      path: "/get_clubs_for_topic",
      operationId: "getClubsForTopic",
      inputSchema: topicIdSchema,
      handler: (input) => run(topicIdSchema, input, (p) => client.getClubsForTopic({ topic_id: p.topic_id })),
    },
    {
      name: "get_create_channel_targets",
      description: "Fetch the clubs, users and events offered when the user taps Create Room.",
      method: "POST",
      path: "/get_create_channel_targets",
      operationId: "getCreateChannelTargets",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getCreateChannelTargets()),
    },
    {
      name: "get_events",
      description: "List upcoming events for the authenticated user, with optional filtering and paging.",
      method: "GET",
      path: "/get_events",
      operationId: "getEvents",
      inputSchema: eventsSchema,
      handler: (input) =>
        run(eventsSchema, input, (p) =>
          client.getEvents({ is_filtered: p.is_filtered, page_size: p.page_size, page: p.page })
        ),
    },
    {
      name: "get_following",
      description: "List the users and clubs a user follows; bios are truncated to about 80 characters.",
      method: "POST",
      path: "/get_following",
      operationId: "getFollowing",
      inputSchema: followingSchema,
      handler: (input) => run(followingSchema, input, (p) => client.getFollowing({ user_id: p.user_id })),
    },
    {
      name: "get_notifications",
      description: "Read the bell-icon notification feed, paginated.",
      method: "GET",
      path: "/get_notifications",
      operationId: "getNotifications",
      inputSchema: paginationSchema,
      handler: (input) =>
        run(paginationSchema, input, (p) => client.getNotifications({ page_size: p.page_size, page: p.page })),
    },
    {
      name: "get_online_friends",
      description: "List online friends as clubs and users for the app home screen.",
      method: "POST",
      path: "/get_online_friends",
      operationId: "getOnlineFriends",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getOnlineFriends()),
    },
    {
      name: "get_profile",
      description: "Look up a user profile by id, including clubs, topics and follower counts.",
      method: "POST",
      path: "/get_profile",
      operationId: "getProfile",
      inputSchema: profileSchema,
      handler: (input) => run(profileSchema, input, (p) => client.getProfile({ user_id: p.user_id })),
    },
    {
      name: "get_release_notes",
      description: "Read the release notes shown in the app after an update.",
      method: "POST",
      path: "/get_release_notes",
      operationId: "getReleaseNotes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getReleaseNotes()),
    },
    {
      name: "get_settings",
      description: "Read notification settings for the authenticated account.",
      method: "GET",
      path: "/get_settings",
      operationId: "getSettings",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getSettings()),
    },
    {
      name: "get_suggested_club_invites",
      description: "Find users to invite to clubs by matching uploaded phone contacts.",
      method: "POST",
      path: "/get_suggested_club_invites",
      operationId: "getSuggestedClubInvites",
      inputSchema: contactsSchema,
      handler: (input) =>
        run(contactsSchema, input, (p) =>
          client.getSuggestedClubInvites({
            club_id: p.club_id,
            contacts: p.contacts,
            upload_contacts: p.upload_contacts,
          })
        ),
    },
    {
      name: "get_suggested_follows_all",
      description: "List suggested accounts to follow during signup, paginated.",
      method: "GET",
      path: "/get_suggested_follows_all",
      operationId: "getSuggestedFollowsAll",
      inputSchema: suggestedFollowsAllSchema,
      handler: (input) =>
        run(suggestedFollowsAllSchema, input, (p) =>
          client.getSuggestedFollowsAll({ in_onboarding: p.in_onboarding, page_size: p.page_size, page: p.page })
        ),
    },
    {
      name: "get_suggested_follows_friends_only",
      description: "Find people to follow by uploading contacts during signup.",
      method: "POST",
      path: "/get_suggested_follows_friends_only",
      operationId: "getSuggestedFollowsFriendsOnly",
      inputSchema: contactsSchema,
      handler: (input) =>
        run(contactsSchema, input, (p) =>
          client.getSuggestedFollowsFriendsOnly({
            club_id: p.club_id,
            contacts: p.contacts,
            upload_contacts: p.upload_contacts,
          })
        ),
    },
    {
      name: "get_suggested_follows_similar",
      description: "Find users similar to a given user, the sparkles action on a profile.",
      method: "POST",
      path: "/get_suggested_follows_similar",
      operationId: "getSuggestedFollowsSimilar",
      inputSchema: similarFollowsSchema,
      handler: (input) =>
        run(similarFollowsSchema, input, (p) => client.getSuggestedFollowsSimilar({ user_id: p.user_id })),
    },
    {
      name: "get_suggested_invites",
      description: "Find people that can be invited to Clubhouse from phone numbers.",
      method: "POST",
      path: "/get_suggested_invites",
      operationId: "getSuggestedInvites",
      inputSchema: contactsSchema,
      handler: (input) =>
        run(contactsSchema, input, (p) =>
          client.getSuggestedInvites({ club_id: p.club_id, contacts: p.contacts, upload_contacts: p.upload_contacts })
        ),
    },
    {
      name: "get_suggested_speakers",
      description: "Suggest speakers to invite when starting a private room.",
      method: "POST",
      path: "/get_suggested_speakers",
      operationId: "getSuggestedSpeakers",
      inputSchema: suggestedSpeakersSchema,
      handler: (input) =>
        run(suggestedSpeakersSchema, input, (p) => client.getSuggestedSpeakers({ channel: p.channel })),
    },
    {
      name: "get_topic",
      description: "Look up a topic by id.",
      method: "POST",
      path: "/get_topic",
      operationId: "getTopic",
      inputSchema: topicIdSchema,
      handler: (input) => run(topicIdSchema, input, (p) => client.getTopic({ topic_id: p.topic_id })),
    },
    {
      name: "get_users_for_topic",
      description: "List users interested in a topic, paginated with truncated bios.",
      method: "GET",
      path: "/get_users_for_topic",
      operationId: "getUsersForTopic",
      inputSchema: usersForTopicSchema,
      handler: (input) =>
        run(usersForTopicSchema, input, (p) =>
          client.getUsersForTopic({ topic_id: p.topic_id, page_size: p.page_size, page: p.page })
        ),
    },
    {
      name: "get_welcome_channel",
      description: "Fetch the welcome channel shown during signup.",
      method: "GET",
      path: "/get_welcome_channel",
      operationId: "getWelcomeChannel",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getWelcomeChannel()),
    },
    {
      name: "invite_from_waitlist",
      description: "Wave at a waitlisted user to give them access to Clubhouse.",
      method: "POST",
      path: "/invite_from_waitlist",
      operationId: "inviteFromWaitlist",
      inputSchema: waitlistInviteSchema,
      handler: (input) => run(waitlistInviteSchema, input, (p) => client.inviteFromWaitlist({ user_id: p.user_id })),
    },
    {
      name: "invite_to_app",
      description: "Invite someone to Clubhouse using one of the account's invites.",
      method: "POST",
      path: "/invite_to_app",
      operationId: "inviteToApp",
      inputSchema: inviteToAppSchema,
      handler: (input) =>
        run(inviteToAppSchema, input, (p) =>
          client.inviteToApp({ name: p.name, phone_number: p.phone_number, message: p.message })
        ),
    },
    {
      name: "join_channel",
      description: "Join an audio room and receive the tokens needed to connect to it.",
      method: "POST",
      path: "/join_channel",
      operationId: "joinChannel",
      inputSchema: joinChannelSchema,
      handler: (input) =>
        run(joinChannelSchema, input, (p) =>
          client.joinChannel({
            channel: p.channel,
            attribution_details: p.attribution_details,
            attribution_source: p.attribution_source,
          })
        ),
    },
    {
      name: "leave_channel",
      description: "Leave an audio room.",
      method: "POST",
      path: "/leave_channel",
      operationId: "leaveChannel",
      inputSchema: leaveChannelSchema,
      handler: (input) => run(leaveChannelSchema, input, (p) => client.leaveChannel({ channel: p.channel })),
    },
    {
      name: "me",
      description: "Fetch the authenticated user's session, optionally including blocked and followed ids.",
      method: "POST",
      path: "/me",
      operationId: "me",
      inputSchema: meSchema,
      handler: (input) =>
        run(meSchema, input, (p) =>
          client.me({
            return_blocked_ids: p.return_blocked_ids,
            return_following_ids: p.return_following_ids,
            timezone_identifier: p.timezone_identifier,
          })
        ),
    },
    {
      name: "record_action_trails",
      description: "Record client analytics trails such as app_opened.",
      method: "POST",
      path: "/record_action_trails",
      operationId: "recordActionTrails",
      inputSchema: recordActionTrailsSchema,
      handler: (input) =>
        run(recordActionTrailsSchema, input, (p) => client.recordActionTrails({ action_trails: p.action_trails })),
    },
    {
      name: "refresh_token",
      description: "Exchange a refresh token for a fresh access and refresh token pair.",
      method: "POST",
      path: "/refresh_token",
      operationId: "refreshToken",
      inputSchema: refreshTokenSchema,
      handler: (input) => run(refreshTokenSchema, input, (p) => client.refreshToken({ refresh: p.refresh })),
    },
    {
      name: "resend_phone_number_auth",
      description: "Resend the SMS verification code for a phone number.",
      method: "POST",
      path: "/resend_phone_number_auth",
      operationId: "resendPhoneNumberAuth",
      inputSchema: phoneAuthSchema,
      handler: (input) =>
        run(phoneAuthSchema, input, (p) => client.resendPhoneNumberAuth({ phone_number: p.phone_number })),
    },
    {
      name: "search_clubs",
      description: "Search clubs by name or description, optionally scoped to social graph filters.",
      method: "POST",
      path: "/search_clubs",
      operationId: "searchClubs",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, (p) =>
          client.searchClubs({
            query: p.query,
            cofollows_only: p.cofollows_only,
            followers_only: p.followers_only,
            following_only: p.following_only,
          })
        ),
    },
    {
      name: "search_users",
      description: "Search users by name or username, optionally scoped to social graph filters.",
      method: "POST",
      path: "/search_users",
      operationId: "searchUsers",
      inputSchema: searchSchema,
      handler: (input) =>
        run(searchSchema, input, (p) =>
          client.searchUsers({
            query: p.query,
            cofollows_only: p.cofollows_only,
            followers_only: p.followers_only,
            following_only: p.following_only,
          })
        ),
    },
    {
      name: "start_phone_number_auth",
      description: "Start phone authentication by sending an SMS verification code.",
      method: "POST",
      path: "/start_phone_number_auth",
      operationId: "startPhoneNumberAuth",
      inputSchema: phoneAuthSchema,
      handler: (input) =>
        run(phoneAuthSchema, input, (p) => client.startPhoneNumberAuth({ phone_number: p.phone_number })),
    },
    {
      name: "update_notifications",
      description: "Update notification preferences during signup.",
      method: "POST",
      path: "/update_notifications",
      operationId: "updateNotifications",
      inputSchema: updateNotificationsSchema,
      handler: (input) =>
        run(updateNotificationsSchema, input, (p) =>
          client.updateNotifications({
            apn_token: p.apn_token,
            enable_trending: p.enable_trending,
            frequency: p.frequency,
            is_sandbox: p.is_sandbox,
            pause_till: p.pause_till,
            system_enabled: p.system_enabled,
          })
        ),
    },
    {
      name: "update_username",
      description: "Set the username of the authenticated account.",
      method: "POST",
      path: "/update_username",
      operationId: "updateUsername",
      inputSchema: updateUsernameSchema,
      handler: (input) => run(updateUsernameSchema, input, (p) => client.updateUsername({ username: p.username })),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ClubhouseClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ClubhouseClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ClubhouseClient());

export type { JsonRecord };
