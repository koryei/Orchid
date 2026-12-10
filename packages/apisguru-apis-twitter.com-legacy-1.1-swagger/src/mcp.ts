/**
 * Semantic MCP server for the Twitter API v1.1 (legacy).
 *
 * Every operation in the OpenAPI document is exposed as an MCP tool with a
 * strict Zod input schema and an executable handler backed by the SDK client.
 */
import { z } from "zod";
import { TwitterClient, type HttpMethod } from "./client";

export interface McpTool {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TwitterClient) => Promise<unknown>;
}

const defaultClient = new TwitterClient({});

interface ToolSpec<S extends z.ZodObject<z.ZodRawShape>> {
  readonly name: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly description: string;
  readonly schema: S;
  readonly pathParams?: readonly string[];
  readonly headerParams?: Readonly<Record<string, string>>;
}

function makeTool<S extends z.ZodObject<z.ZodRawShape>>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    method: spec.method,
    path: spec.path,
    description: spec.description,
    inputSchema: spec.schema,
    async handler(input: unknown, client: TwitterClient = defaultClient): Promise<unknown> {
      const parsed: Record<string, unknown> = spec.schema.parse(input ?? {});
      const query: Record<string, string | number | boolean> = {};
      const pathParams: Record<string, string> = {};
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (value === undefined) continue;
        const headerName = spec.headerParams ? spec.headerParams[key] : undefined;
        if (spec.pathParams && spec.pathParams.includes(key)) {
          pathParams[key] = String(value);
        } else if (headerName) {
          headers[headerName] = String(value);
        } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[key] = value;
        }
      }
      return client.requestOrThrow(spec.method, spec.path, { query, pathParams, headers });
    },
  };
}

const str = z.string();
const optStr = z.string().optional();
const optInt = z.number().int().optional();
const optBool = z.boolean().optional();
const cursor = z.string().optional();

export const MCP_TOOLS: readonly McpTool[] = [
  makeTool({
    name: "account_settings_get",
    method: "GET",
    path: "/account/settings.json",
    description: "Returns settings (trend, geo and sleep time information) for the authenticating user.",
    schema: z
      .object({
        trend_location_woeid: optStr,
        sleep_time_enabled: optStr,
        start_sleep_time: optStr,
        end_sleep_time: optStr,
        time_zone: optStr,
        lang: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "account_settings_post",
    method: "POST",
    path: "/account/settings.json",
    description: "Updates the authenticating user's settings.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "account_update_delivery_device",
    method: "POST",
    path: "/account/update_delivery_device.json",
    description: "Sets which device Twitter delivers updates to for the authenticating user.",
    schema: z.object({ device: str, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "account_update_profile",
    method: "POST",
    path: "/account/update_profile.json",
    description: "Sets values that users can configure under the Account settings tab.",
    schema: z
      .object({
        name: optStr,
        url: optStr,
        location: optStr,
        description: optStr,
        include_entities: optStr,
        skip_status: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "account_update_profile_background_image",
    method: "POST",
    path: "/account/update_profile_background_image.json",
    description: "Updates or toggles the authenticating user's profile background image.",
    schema: z
      .object({
        content_type: str,
        tile: optStr,
        use: optStr,
        include_entities: optStr,
        skip_status: optStr,
      })
      .strict(),
    headerParams: { content_type: "Content-Type" },
  }),
  makeTool({
    name: "account_update_profile_colors",
    method: "POST",
    path: "/account/update_profile_colors.json",
    description: "Sets one or more hex values controlling the profile page color scheme.",
    schema: z
      .object({
        profile_background_color: optStr,
        profile_link_color: optStr,
        profile_sidebar_border_color: optStr,
        profile_sidebar_fill_color: optStr,
        profile_text_color: optStr,
        include_entities: optStr,
        skip_status: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "account_update_profile_image",
    method: "POST",
    path: "/account/update_profile_image.json",
    description: "Updates the authenticating user's profile image from raw multipart data.",
    schema: z.object({ content_type: str, skip_status: optStr }).strict(),
    headerParams: { content_type: "Content-Type" },
  }),
  makeTool({
    name: "application_rate_limit_status",
    method: "GET",
    path: "/application/rate_limit_status.json",
    description: "Returns the current rate limits for methods in the requested resource families.",
    schema: z.object({ resources: optStr }).strict(),
  }),
  makeTool({
    name: "blocks_create",
    method: "POST",
    path: "/blocks/create.json",
    description: "Blocks the specified user from following the authenticating user.",
    schema: z.object({ include_entities: optStr, skip_status: optStr }).strict(),
  }),
  makeTool({
    name: "blocks_destroy",
    method: "POST",
    path: "/blocks/destroy.json",
    description: "Un-blocks the specified user for the authenticating user.",
    schema: z.object({ include_entities: optStr, skip_status: optStr }).strict(),
  }),
  makeTool({
    name: "blocks_ids",
    method: "GET",
    path: "/blocks/ids.json",
    description: "Returns an array of numeric user ids the authenticating user is blocking.",
    schema: z.object({ stringify_ids: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "blocks_list",
    method: "GET",
    path: "/blocks/list.json",
    description: "Returns a cursored collection of user objects the authenticating user is blocking.",
    schema: z.object({ include_entities: optStr, skip_status: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "direct_messages_list",
    method: "GET",
    path: "/direct_messages.json",
    description: "Returns the most recent direct messages sent to the authenticating user.",
    schema: z
      .object({
        count: optStr,
        since_id: optStr,
        max_id: optStr,
        include_entities: optStr,
        page: optStr,
        skip_status: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "direct_messages_destroy",
    method: "POST",
    path: "/direct_messages/destroy.json",
    description: "Destroys the direct message specified in the required id parameter.",
    schema: z.object({ id: str, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "direct_messages_new",
    method: "POST",
    path: "/direct_messages/new.json",
    description: "Sends a new direct message to the specified user from the authenticating user.",
    schema: z.object({ text: str }).strict(),
  }),
  makeTool({
    name: "direct_messages_sent",
    method: "GET",
    path: "/direct_messages/sent.json",
    description: "Returns the most recent direct messages sent by the authenticating user.",
    schema: z
      .object({ count: optStr, since_id: optStr, max_id: optStr, include_entities: optStr, page: optStr })
      .strict(),
  }),
  makeTool({
    name: "direct_messages_show",
    method: "GET",
    path: "/direct_messages/show.json",
    description: "Returns a single direct message, specified by an id parameter.",
    schema: z.object({ id: str }).strict(),
  }),
  makeTool({
    name: "favorites_create",
    method: "POST",
    path: "/favorites/create.json",
    description: "Favorites the status specified in the id parameter as the authenticating user.",
    schema: z.object({ id: str, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "favorites_destroy",
    method: "POST",
    path: "/favorites/destroy.json",
    description: "Un-favorites the status specified in the id parameter.",
    schema: z.object({ id: str, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "favorites_list",
    method: "GET",
    path: "/favorites/list.json",
    description: "Returns the most recent Tweets favorited by the authenticating or specified user.",
    schema: z.object({ count: optStr, since_id: optStr, max_id: optStr, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "followers_ids",
    method: "GET",
    path: "/followers/ids.json",
    description: "Returns a cursored collection of user IDs for every user following the specified user.",
    schema: z.object({ stringify_ids: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "friends_ids",
    method: "GET",
    path: "/friends/ids.json",
    description: "Returns a cursored collection of user IDs for every user the specified user follows.",
    schema: z.object({ stringify_ids: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "friendships_create",
    method: "POST",
    path: "/friendships/create.json",
    description: "Allows the authenticating user to follow the specified user.",
    schema: z.object({ follow: optStr }).strict(),
  }),
  makeTool({
    name: "friendships_destroy",
    method: "POST",
    path: "/friendships/destroy.json",
    description: "Allows the authenticating user to unfollow the specified user.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "friendships_incoming",
    method: "GET",
    path: "/friendships/incoming.json",
    description: "Returns a collection of numeric IDs for every user with a pending follow request.",
    schema: z.object({ stringify_ids: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "friendships_lookup",
    method: "GET",
    path: "/friendships/lookup.json",
    description: "Returns the relationships of the authenticating user to the provided users.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "friendships_outgoing",
    method: "GET",
    path: "/friendships/outgoing.json",
    description: "Returns a collection of numeric IDs for every protected user with a pending follow request.",
    schema: z.object({ stringify_ids: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "friendships_show",
    method: "GET",
    path: "/friendships/show.json",
    description: "Returns detailed information about the relationship between two arbitrary users.",
    schema: z
      .object({
        source_id: optStr,
        source_screen_name: optStr,
        target_id: str,
        target_screen_name: str,
      })
      .strict(),
  }),
  makeTool({
    name: "friendships_update",
    method: "POST",
    path: "/friendships/update.json",
    description: "Enables or disables retweets and device notifications from the specified user.",
    schema: z.object({ device: str, retweets: str }).strict(),
  }),
  makeTool({
    name: "geo_place_id",
    method: "GET",
    path: "/geo/id/{place_id}.json",
    description: "Returns all the information about a known place.",
    schema: z.object({ place_id: str }).strict(),
    pathParams: ["place_id"],
  }),
  makeTool({
    name: "geo_places",
    method: "POST",
    path: "/geo/places.json",
    description: "Creates a new place object at the given latitude and longitude.",
    schema: z.object({ "attribute:street_address": optStr, callback: optStr }).strict(),
  }),
  makeTool({
    name: "geo_reverse_geocode",
    method: "GET",
    path: "/geo/reverse_geocode.json",
    description: "Searches for up to 20 places near a latitude and longitude.",
    schema: z
      .object({
        lat: str,
        long: str,
        accuracy: optStr,
        granularity: optStr,
        max_results: optStr,
        callback: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "geo_search",
    method: "GET",
    path: "/geo/search.json",
    description: "Searches for places that can be attached to a status update.",
    schema: z
      .object({
        accuracy: optStr,
        granularity: optStr,
        contained_within: optStr,
        "attribute:street_address": optStr,
        callback: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "geo_similar_places",
    method: "GET",
    path: "/geo/similar_places.json",
    description: "Locates places near the given coordinates which are similar in name.",
    schema: z
      .object({ contained_within: optStr, "attribute:street_address": optStr, callback: optStr })
      .strict(),
  }),
  makeTool({
    name: "help_configuration",
    method: "GET",
    path: "/help/configuration.json",
    description: "Returns the current configuration used by Twitter.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "help_languages",
    method: "GET",
    path: "/help/languages.json",
    description: "Returns the list of languages supported by Twitter with their ISO 639-1 codes.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "help_privacy",
    method: "GET",
    path: "/help/privacy.json",
    description: "Returns Twitter's Privacy Policy.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "help_tos",
    method: "GET",
    path: "/help/tos.json",
    description: "Returns the Twitter Terms of Service.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "lists_create",
    method: "POST",
    path: "/lists/create.json",
    description: "Creates a new list for the authenticated user.",
    schema: z.object({ name: str, mode: optStr, description: optStr }).strict(),
  }),
  makeTool({
    name: "lists_destroy",
    method: "POST",
    path: "/lists/destroy.json",
    description: "Deletes the specified list owned by the authenticated user.",
    schema: z.object({ owner_screen_name: optStr, owner_id: optStr }).strict(),
  }),
  makeTool({
    name: "lists_list",
    method: "GET",
    path: "/lists/list.json",
    description: "Returns all lists the authenticating or specified user subscribes to.",
    schema: z.object({ screen_name: str, user_id: str }).strict(),
  }),
  makeTool({
    name: "lists_members",
    method: "GET",
    path: "/lists/members.json",
    description: "Returns the members of the specified list.",
    schema: z
      .object({
        owner_screen_name: optStr,
        owner_id: optStr,
        include_entities: optStr,
        skip_status: optStr,
        cursor,
      })
      .strict(),
  }),
  makeTool({
    name: "lists_members_create",
    method: "POST",
    path: "/lists/members/create.json",
    description: "Adds a member to a list owned by the authenticated user.",
    schema: z.object({ owner_screen_name: optStr, owner_id: optStr }).strict(),
  }),
  makeTool({
    name: "lists_members_create_all",
    method: "POST",
    path: "/lists/members/create_all.json",
    description: "Adds multiple members to a list by comma-separated ids or screen names.",
    schema: z
      .object({ owner_screen_name: optStr, owner_id: optStr, user_id: optStr, screen_name: optStr })
      .strict(),
  }),
  makeTool({
    name: "lists_members_destroy",
    method: "POST",
    path: "/lists/members/destroy.json",
    description: "Removes the specified member from the list.",
    schema: z
      .object({
        list_id: str,
        slug: str,
        owner_screen_name: optStr,
        owner_id: optStr,
        user_id: optStr,
        screen_name: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "lists_members_destroy_all",
    method: "POST",
    path: "/lists/members/destroy_all.json",
    description: "Removes multiple members from a list by comma-separated ids or screen names.",
    schema: z
      .object({ owner_screen_name: optStr, owner_id: optStr, screen_name: optStr, user_id: optStr })
      .strict(),
  }),
  makeTool({
    name: "lists_members_show",
    method: "GET",
    path: "/lists/members/show.json",
    description: "Checks if the specified user is a member of the specified list.",
    schema: z
      .object({ owner_screen_name: optStr, owner_id: optStr, include_entities: optStr, skip_status: optStr })
      .strict(),
  }),
  makeTool({
    name: "lists_memberships",
    method: "GET",
    path: "/lists/memberships.json",
    description: "Returns the lists the specified user has been added to.",
    schema: z
      .object({ user_id: optStr, screen_name: optStr, cursor, filter_to_owned_lists: optStr })
      .strict(),
  }),
  makeTool({
    name: "lists_show",
    method: "GET",
    path: "/lists/show.json",
    description: "Returns the specified list.",
    schema: z.object({ owner_screen_name: optStr, owner_id: optStr }).strict(),
  }),
  makeTool({
    name: "lists_statuses",
    method: "GET",
    path: "/lists/statuses.json",
    description: "Returns the tweet timeline for members of the specified list.",
    schema: z
      .object({
        owner_screen_name: optStr,
        owner_id: optStr,
        since_id: optStr,
        max_id: optStr,
        count: optStr,
        include_entities: optStr,
        include_rts: str,
      })
      .strict(),
  }),
  makeTool({
    name: "lists_subscribers",
    method: "GET",
    path: "/lists/subscribers.json",
    description: "Returns the subscribers of the specified list.",
    schema: z
      .object({
        owner_screen_name: optStr,
        owner_id: optStr,
        cursor,
        include_entities: optStr,
        skip_status: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "lists_subscribers_create",
    method: "POST",
    path: "/lists/subscribers/create.json",
    description: "Subscribes the authenticated user to the specified list.",
    schema: z.object({ owner_screen_name: optStr, owner_id: optStr }).strict(),
  }),
  makeTool({
    name: "lists_subscribers_destroy",
    method: "POST",
    path: "/lists/subscribers/destroy.json",
    description: "Unsubscribes the authenticated user from the specified list.",
    schema: z.object({ owner_screen_name: optStr, owner_id: optStr }).strict(),
  }),
  makeTool({
    name: "lists_subscribers_show",
    method: "GET",
    path: "/lists/subscribers/show.json",
    description: "Checks if the specified user is a subscriber of the specified list.",
    schema: z
      .object({ owner_screen_name: optStr, owner_id: optStr, include_entities: optStr, skip_status: optStr })
      .strict(),
  }),
  makeTool({
    name: "lists_subscriptions",
    method: "GET",
    path: "/lists/subscriptions.json",
    description: "Returns the lists the specified user is subscribed to.",
    schema: z.object({ count: optStr, cursor }).strict(),
  }),
  makeTool({
    name: "lists_update",
    method: "POST",
    path: "/lists/update.json",
    description: "Updates the specified list owned by the authenticated user.",
    schema: z
      .object({
        owner_screen_name: optStr,
        owner_id: optStr,
        name: optStr,
        mode: optStr,
        description: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "saved_searches_create",
    method: "POST",
    path: "/saved_searches/create.json",
    description: "Creates a new saved search for the authenticated user.",
    schema: z.object({ query: str }).strict(),
  }),
  makeTool({
    name: "saved_searches_destroy",
    method: "POST",
    path: "/saved_searches/destroy/{id}.json",
    description: "Destroys a saved search owned by the authenticating user.",
    schema: z.object({ id: str }).strict(),
    pathParams: ["id"],
  }),
  makeTool({
    name: "saved_searches_list",
    method: "GET",
    path: "/saved_searches/list.json",
    description: "Returns the authenticated user's saved search queries.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "saved_searches_show",
    method: "GET",
    path: "/saved_searches/show/{id}.json",
    description: "Returns the saved search matching the given id for the authenticated user.",
    schema: z.object({ id: str }).strict(),
    pathParams: ["id"],
  }),
  makeTool({
    name: "search_tweets",
    method: "GET",
    path: "/search/tweets.json",
    description: "Returns a collection of relevant Tweets matching a specified query.",
    schema: z
      .object({
        q: str,
        geocode: optStr,
        lang: optStr,
        locale: optStr,
        result_type: optStr,
        count: optStr,
        until: optStr,
        since_id: optStr,
        max_id: optStr,
        include_entities: optStr,
        callback: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "statuses_destroy",
    method: "POST",
    path: "/statuses/destroy/{id}.json",
    description: "Destroys the status specified by id. The authenticating user must be the author.",
    schema: z.object({ id: str, trim_user: optStr }).strict(),
    pathParams: ["id"],
  }),
  makeTool({
    name: "statuses_home_timeline",
    method: "GET",
    path: "/statuses/home_timeline.json",
    description: "Returns the most recent Tweets and retweets posted by the authenticating user and follows.",
    schema: z
      .object({
        count: optInt,
        max_id: optInt,
        since_id: optInt,
        trim_user: optStr,
        exclude_replies: optStr,
        contributor_details: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "statuses_mentions_timeline",
    method: "GET",
    path: "/statuses/mentions_timeline.json",
    description: "Returns the most recent mentions for the authenticating user.",
    schema: z
      .object({
        count: optInt,
        since_id: optInt,
        max_id: optInt,
        trim_user: optStr,
        contributor_details: optStr,
        include_entities: optBool,
      })
      .strict(),
  }),
  makeTool({
    name: "statuses_oembed",
    method: "GET",
    path: "/statuses/oembed.json",
    description: "Returns an embedded representation of a Tweet for third party sites.",
    schema: z
      .object({
        maxwidth: optInt,
        hide_media: optStr,
        hide_thread: optStr,
        omit_script: optStr,
        align: z.enum(["left", "right", "center", "none"]).optional(),
        related: optStr,
        lang: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "statuses_retweet",
    method: "POST",
    path: "/statuses/retweet/{id}.json",
    description: "Retweets a tweet and returns the original tweet with retweet details embedded.",
    schema: z.object({ id: str, trim_user: optStr }).strict(),
    pathParams: ["id"],
  }),
  makeTool({
    name: "statuses_retweets",
    method: "GET",
    path: "/statuses/retweets/{id}.json",
    description: "Returns up to 100 of the first retweets of a given tweet.",
    schema: z.object({ id: str, count: optStr, trim_user: optStr }).strict(),
    pathParams: ["id"],
  }),
  makeTool({
    name: "statuses_show",
    method: "GET",
    path: "/statuses/show/{id}.json",
    description: "Returns a single status specified by id, with its author returned inline.",
    schema: z
      .object({ id: str, trim_user: optStr, include_my_retweet: optStr, include_entities: optStr })
      .strict(),
    pathParams: ["id"],
  }),
  makeTool({
    name: "statuses_update",
    method: "POST",
    path: "/statuses/update.json",
    description: "Updates the authenticating user's status, also known as tweeting.",
    schema: z
      .object({
        status: str,
        in_reply_to_status_id: optStr,
        lat: optStr,
        long: optStr,
        place_id: optStr,
        display_coordinates: z.enum(["false", "true", ""]).optional(),
        trim_user: optStr,
      })
      .strict(),
  }),
  makeTool({
    name: "statuses_update_with_media",
    method: "POST",
    path: "/statuses/update_with_media.json",
    description: "Updates the authenticating user's status and attaches media for upload.",
    schema: z
      .object({
        status: str,
        media: str,
        possibly_sensitive: optStr,
        in_reply_to_status_id: optStr,
        lat: optStr,
        long: optStr,
        place_id: optStr,
        display_coordinates: optStr,
        content_type: str,
      })
      .strict(),
    headerParams: { content_type: "Content-Type" },
  }),
  makeTool({
    name: "statuses_user_timeline",
    method: "GET",
    path: "/statuses/user_timeline.json",
    description: "Returns the most recent statuses posted by the authenticating or specified user.",
    schema: z
      .object({
        count: optInt,
        since_id: optInt,
        max_id: optInt,
        trim_user: optStr,
        exclude_replies: optBool,
        contributor_details: optBool,
        include_rts: optBool,
      })
      .strict(),
  }),
  makeTool({
    name: "trends_available",
    method: "GET",
    path: "/trends/available.json",
    description: "Returns the locations that Twitter has trending topic information for.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "trends_closest",
    method: "GET",
    path: "/trends/closest.json",
    description: "Returns the trending-topic locations closest to a specified coordinate.",
    schema: z.object({ lat: optStr, long: optStr }).strict(),
  }),
  makeTool({
    name: "trends_place",
    method: "GET",
    path: "/trends/place.json",
    description: "Returns the top 10 trending topics for a specific WOEID.",
    schema: z.object({ id: str, exclude: optStr }).strict(),
  }),
  makeTool({
    name: "users_contributees",
    method: "GET",
    path: "/users/contributees.json",
    description: "Returns a collection of users that the specified user can contribute to.",
    schema: z.object({ include_entities: optStr, skip_status: optStr }).strict(),
  }),
  makeTool({
    name: "users_contributors",
    method: "GET",
    path: "/users/contributors.json",
    description: "Returns a collection of users who can contribute to the specified account.",
    schema: z.object({ include_entities: optStr, skip_status: optStr }).strict(),
  }),
  makeTool({
    name: "users_lookup",
    method: "GET",
    path: "/users/lookup.json",
    description: "Returns fully-hydrated user objects for up to 100 users per request.",
    schema: z.object({ screen_name: optStr, user_id: optStr, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "users_report_spam",
    method: "POST",
    path: "/users/report_spam.json",
    description: "Blocks the specified user and reports them as a spammer.",
    schema: z.object({}).strict(),
  }),
  makeTool({
    name: "users_search",
    method: "GET",
    path: "/users/search.json",
    description: "Provides a simple relevance-based search interface to public user accounts.",
    schema: z.object({ q: str, page: optStr, count: optStr, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "users_show",
    method: "GET",
    path: "/users/show.json",
    description: "Returns a variety of information about the user specified by id or screen name.",
    schema: z.object({ screen_name: str, user_id: str, include_entities: optStr }).strict(),
  }),
  makeTool({
    name: "users_suggestions",
    method: "GET",
    path: "/users/suggestions.json",
    description: "Returns the list of suggested user categories.",
    schema: z.object({ lang: optStr }).strict(),
  }),
  makeTool({
    name: "users_suggestions_slug",
    method: "GET",
    path: "/users/suggestions/{slug}.json",
    description: "Returns the users in a given category of the suggested user list.",
    schema: z.object({ slug: str, lang: optStr }).strict(),
    pathParams: ["slug"],
  }),
  makeTool({
    name: "users_suggestions_slug_members",
    method: "GET",
    path: "/users/suggestions/{slug}/members.json",
    description: "Returns the users in a suggested category with their most recent status.",
    schema: z.object({ slug: str }).strict(),
    pathParams: ["slug"],
  }),
];

export function createMcpServer(client: TwitterClient = defaultClient): {
  tools: readonly McpTool[];
  callTool: (name: string, input: unknown) => Promise<unknown>;
} {
  return {
    tools: MCP_TOOLS,
    async callTool(name: string, input: unknown): Promise<unknown> {
      const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
      if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
      return tool.handler(input, client);
    },
  };
}
