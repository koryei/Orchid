/**
 * Semantic MCP server for the DaniWeb Connect API (v4).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are strict objects with bounded scalars, so oversized, deeply nested
 * or prototype-polluting arguments are rejected before a handler ever runs.
 */
import { z } from "zod";
import type { DaniWebClient, FormFields, HttpMethod, QueryParams } from "./client";
import { DaniWebClient as DaniWebClientImpl } from "./client";
import { LIMITS, assertSafeInput, assertSafeKey } from "./security";

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: HttpMethod;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: DaniWebClient, args: unknown) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodType<unknown, z.ZodTypeDef, unknown>> {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly run: (client: DaniWebClient, input: z.output<S>) => Promise<unknown>;
}

function defineTool<S extends z.ZodType<unknown, z.ZodTypeDef, unknown>>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (client, args) => {
      assertSafeInput(args);
      return config.run(client, config.inputSchema.parse(args));
    },
  };
}

/** Collect defined scalar arguments into query string parameters. */
function asQuery(input: object): QueryParams {
  const out: QueryParams = {};
  for (const [rawKey, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const key = assertSafeKey(rawKey);
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.filter(
        (item): item is string | number | boolean =>
          typeof item === "string" || typeof item === "number" || typeof item === "boolean",
      );
    }
  }
  return out;
}

/** Collect defined scalar arguments into multipart form fields. */
function asForm(input: object): FormFields {
  const out: FormFields = {};
  for (const [rawKey, value] of Object.entries(input)) {
    if (value === undefined) continue;
    const key = assertSafeKey(rawKey);
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.filter(
        (item): item is string | number => typeof item === "string" || typeof item === "number",
      );
    }
  }
  return out;
}

/** Split an input object into its path parameter and the remaining fields. */
function splitId<T extends { ID: unknown }>(input: T): { id: T["ID"]; rest: Omit<T, "ID"> } {
  const { ID, ...rest } = input;
  return { id: ID, rest };
}

/** A bounded free-text scalar: caps ReDoS and oversized-payload abuse. */
const text = z.string().max(LIMITS.stringValue);

/** A bounded list of scalars. */
const textList = z.array(text).max(100);

const privacyEnum = z.enum(["Public", "Private", "Bubbled", "User"]);

/** A positive identifier, or a list of them for batch operations. */
const idValue = z.union([z.number().int().positive(), z.array(z.number().int().positive()).min(1).max(100)]);

/** Schema for batch-friendly path parameters. */
const idOnly = z.object({ ID: idValue }).strict();

/** Schema for single-record path parameters. */
const singleId = z.object({ ID: z.number().int().positive() }).strict();

const offset = z.number().int().min(0).optional();
const limit = z.number().int().min(1).max(100).optional();

const paginationFields = { offset, limit };

const scheduleFields = {
  date: text.optional(),
  limit,
  offset,
  roll_up: z.boolean().optional(),
  sort: z.enum(["asc", "desc"]).optional(),
};

const searchFields = {
  query: text,
  date: text.optional(),
  gt_message_id: z.number().int().optional(),
  limit,
  offset,
};

const metadataFields = {
  metadata_0_key: text.optional(),
  metadata_0_privacy: privacyEnum.optional(),
  "metadata_0_values[]": textList.optional(),
  metadata_1_key: text.optional(),
  metadata_1_privacy: privacyEnum.optional(),
  "metadata_1_values[]": textList.optional(),
  metadata_2_key: text.optional(),
  metadata_2_privacy: privacyEnum.optional(),
  "metadata_2_values[]": textList.optional(),
};

const metadataFilterFields = {
  limit,
  offset,
  metadata_0_key: text.optional(),
  "metadata_0_values[]": textList.optional(),
  metadata_1_key: text.optional(),
  "metadata_1_values[]": textList.optional(),
  metadata_2_key: text.optional(),
  "metadata_2_values[]": textList.optional(),
};

const positionFields = {
  category: z.enum(["Experience", "Education", "Awards", "Affiliations", "Portfolio"]),
  role: text,
  organization: text,
  start_date: text,
  end_date: text.optional(),
  organization_size: text.optional(),
  position: text.optional(),
  summary: text.optional(),
  url: text.optional(),
};

const emptyInput = z.object({}).strict();

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "apps_list",
    description: "Fetch all Daniapps that are currently in production mode.",
    method: "GET",
    path: "/apps",
    operationId: "getApps",
    inputSchema: z.object(paginationFields).strict(),
    run: (client, input) => client.getApps(asQuery(input)),
  }),
  defineTool({
    name: "apps_show",
    description: "Fetch an array of Daniapps that are currently in production mode, by ID.",
    method: "GET",
    path: "/apps/{ID}",
    operationId: "getAppsById",
    inputSchema: idOnly,
    run: (client, input) => client.getAppsById(input.ID),
  }),
  defineTool({
    name: "audiences_list",
    description: "Fetch all Daniapp audience segments that comprise the current access token's bubble.",
    method: "GET",
    path: "/audiences",
    operationId: "getAudiences",
    inputSchema: z.object(paginationFields).strict(),
    run: (client, input) => client.getAudiences(asQuery(input)),
  }),
  defineTool({
    name: "audiences_show",
    description: "Fetch an array of Daniapp audience segments by ID.",
    method: "GET",
    path: "/audiences/{ID}",
    operationId: "getAudiencesById",
    inputSchema: idOnly,
    run: (client, input) => client.getAudiencesById(input.ID),
  }),
  defineTool({
    name: "audiences_memberships_create",
    description: "Create a membership record for the OAuth'ed end-user based on the audience segment/bubble combination.",
    method: "POST",
    path: "/audiences/{ID}/memberships",
    operationId: "postAudiencesMemberships",
    inputSchema: singleId,
    run: (client, input) => client.postAudiencesMemberships(input.ID),
  }),
  defineTool({
    name: "autocompletes_list",
    description:
      "Retrieve names and locations beginning with a query string, filtered by category (conversations, matches, people, locations).",
    method: "GET",
    path: "/autocompletes",
    operationId: "getAutocompletes",
    inputSchema: z.object({ query: text.optional() }).strict(),
    run: (client, input) => client.getAutocompletes(asQuery(input)),
  }),
  defineTool({
    name: "conversations_schedules",
    description: "Paginated report of messages contributed by conversation and date.",
    method: "POST",
    path: "/conversations/schedules",
    operationId: "postConversationsSchedules",
    inputSchema: z.object(scheduleFields).strict(),
    run: (client, input) => client.postConversationsSchedules(asForm(input)),
  }),
  defineTool({
    name: "conversations_searches",
    description: "Fetch messages authored within the current bubble that match a query string, with relevancy scores.",
    method: "POST",
    path: "/conversations/searches",
    operationId: "postConversationsSearches",
    inputSchema: z.object(searchFields).strict(),
    run: (client, input) => client.postConversationsSearches(asForm(input)),
  }),
  defineTool({
    name: "conversations_statuses",
    description: "Retrieve conversations you participate in along with your current relationship with them.",
    method: "GET",
    path: "/conversations/statuses",
    operationId: "getConversationsStatuses",
    inputSchema: z
      .object({
        filter: z.enum(["new", "introductions", "unreplied", "notifications"]).optional(),
        include_archived: z.boolean().optional(),
        bubbled: z.boolean().optional(),
        offset,
        limit,
      })
      .strict(),
    run: (client, input) => client.getConversationsStatuses(asQuery(input)),
  }),
  defineTool({
    name: "conversations_show",
    description: "Fetch an array of conversations by ID.",
    method: "GET",
    path: "/conversations/{ID}",
    operationId: "getConversationsById",
    inputSchema: idOnly,
    run: (client, input) => client.getConversationsById(input.ID),
  }),
  defineTool({
    name: "conversations_messages_list",
    description: "Retrieve the last messages in a conversation, optionally long-polling or paging by message ID.",
    method: "GET",
    path: "/conversations/{ID}/messages",
    operationId: "getConversationsMessages",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        gt_message_id: z.number().int().optional(),
        exclude_self: z.boolean().optional(),
        date: text.optional(),
        bubbled: z.boolean().optional(),
        record_seen: z.boolean().optional(),
        timeout: z.number().int().optional(),
        offset,
        limit,
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getConversationsMessages(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "conversations_messages_create",
    description: "Post a message to a conversation, optionally attaching one metadata key/value pair.",
    method: "POST",
    path: "/conversations/{ID}/messages",
    operationId: "postConversationsMessages",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        text_raw: text,
        text_emoticons: z.boolean().optional(),
        bubbled: z.boolean().optional(),
        ...metadataFields,
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postConversationsMessages(id, asForm(rest));
    },
  }),
  defineTool({
    name: "conversations_schedules_id",
    description: "Paginated report of messages contributed by conversation and date for specific conversations.",
    method: "POST",
    path: "/conversations/{ID}/schedules",
    operationId: "postConversationsIdSchedules",
    inputSchema: z.object({ ID: idValue, ...scheduleFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postConversationsIdSchedules(id, asForm(rest));
    },
  }),
  defineTool({
    name: "conversations_searches_id",
    description: "Fetch messages authored within specified conversations that match a query string.",
    method: "POST",
    path: "/conversations/{ID}/searches",
    operationId: "postConversationsIdSearches",
    inputSchema: z.object({ ID: idValue, ...searchFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postConversationsIdSearches(id, asForm(rest));
    },
  }),
  defineTool({
    name: "conversations_statuses_show",
    description: "Status information about your current relationship with one or more conversations.",
    method: "GET",
    path: "/conversations/{ID}/statuses",
    operationId: "getConversationsIdStatuses",
    inputSchema: idOnly,
    run: (client, input) => client.getConversationsIdStatuses(input.ID),
  }),
  defineTool({
    name: "conversations_statuses_update",
    description: "Archive or unarchive a conversation.",
    method: "PATCH",
    path: "/conversations/{ID}/statuses",
    operationId: "patchConversationsIdStatuses",
    inputSchema: z.object({ ID: z.number().int().positive(), archived_status: z.boolean() }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.patchConversationsIdStatuses(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_list",
    description: "Fetch an array of all groups created by users within the current access token's bubble.",
    method: "GET",
    path: "/groups",
    operationId: "getGroups",
    inputSchema: z.object(paginationFields).strict(),
    run: (client, input) => client.getGroups(asQuery(input)),
  }),
  defineTool({
    name: "groups_create",
    description: "Create a new group for other members to join.",
    method: "POST",
    path: "/groups",
    operationId: "postGroups",
    inputSchema: z
      .object({
        name: text,
        slug: text,
        description: text,
        privacy: z.enum(["Public", "Unlisted", "Private"]),
        passphrase: text.optional(),
      })
      .strict(),
    run: (client, input) => client.postGroups(asForm(input)),
  }),
  defineTool({
    name: "groups_messages_metadata_filters",
    description: "Paginated listing of group messages filtered by arbitrary metadata criteria.",
    method: "POST",
    path: "/groups/messages/metadata/filters",
    operationId: "postGroupsMessagesMetadataFilters",
    inputSchema: z.object(metadataFilterFields).strict(),
    run: (client, input) => client.postGroupsMessagesMetadataFilters(asForm(input)),
  }),
  defineTool({
    name: "groups_messages_delete",
    description: "Delete an array of group messages. Requires group ownership or moderation.",
    method: "DELETE",
    path: "/groups/messages/{ID}",
    operationId: "deleteGroupsMessages",
    inputSchema: idOnly,
    run: (client, input) => client.deleteGroupsMessages(input.ID),
  }),
  defineTool({
    name: "groups_messages_list",
    description: "Fetch an array of group messages.",
    method: "GET",
    path: "/groups/messages/{ID}",
    operationId: "getGroupsMessages",
    inputSchema: idOnly,
    run: (client, input) => client.getGroupsMessages(input.ID),
  }),
  defineTool({
    name: "groups_messages_metadata_list",
    description: "Retrieve all key/value pairs attached to a group message that you have access to.",
    method: "GET",
    path: "/groups/messages/{ID}/metadata",
    operationId: "getGroupsMessagesMetadata",
    inputSchema: z.object({ ID: z.number().int().positive(), offset, limit }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getGroupsMessagesMetadata(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "groups_messages_metadata_create",
    description: "Attach one-to-many key/value pairs of metadata to a group message.",
    method: "POST",
    path: "/groups/messages/{ID}/metadata",
    operationId: "postGroupsMessagesMetadata",
    inputSchema: z.object({ ID: z.number().int().positive(), ...metadataFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postGroupsMessagesMetadata(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_messages_metadata_collections",
    description: "Retrieve metadata attached to a group message, grouped by key.",
    method: "GET",
    path: "/groups/messages/{ID}/metadata/collections",
    operationId: "getGroupsMessagesMetadataCollections",
    inputSchema: singleId,
    run: (client, input) => client.getGroupsMessagesMetadataCollections(input.ID),
  }),
  defineTool({
    name: "groups_schedules",
    description: "Paginated report of group messages contributed by group and date.",
    method: "POST",
    path: "/groups/schedules",
    operationId: "postGroupsSchedules",
    inputSchema: z.object(scheduleFields).strict(),
    run: (client, input) => client.postGroupsSchedules(asForm(input)),
  }),
  defineTool({
    name: "groups_statuses_list",
    description: "Retrieve groups within the current bubble along with your current relationship with them.",
    method: "GET",
    path: "/groups/statuses",
    operationId: "getGroupsStatuses",
    inputSchema: z.object({ existing_membership: z.boolean().optional(), offset, limit }).strict(),
    run: (client, input) => client.getGroupsStatuses(asQuery(input)),
  }),
  defineTool({
    name: "groups_show",
    description: "Fetch an array of groups by ID.",
    method: "GET",
    path: "/groups/{ID}",
    operationId: "getGroupsById",
    inputSchema: idOnly,
    run: (client, input) => client.getGroupsById(input.ID),
  }),
  defineTool({
    name: "groups_update",
    description: "Modify a group you previously created.",
    method: "PATCH",
    path: "/groups/{ID}",
    operationId: "patchGroupsById",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        name: text.optional(),
        slug: text.optional(),
        description: text.optional(),
        privacy: z.enum(["Public", "Unlisted", "Private"]).optional(),
        passphrase: text.optional(),
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.patchGroupsById(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_memberships_leave",
    description: "Leave a group that you are a member of.",
    method: "DELETE",
    path: "/groups/{ID}/memberships",
    operationId: "deleteGroupsMemberships",
    inputSchema: singleId,
    run: (client, input) => client.deleteGroupsMemberships(input.ID),
  }),
  defineTool({
    name: "groups_memberships_list",
    description: "Fetch an array of users who are members of specific groups you also belong to.",
    method: "GET",
    path: "/groups/{ID}/memberships",
    operationId: "getGroupsMemberships",
    inputSchema: z.object({ ID: idValue, moderators_only: z.boolean().optional(), offset }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getGroupsMemberships(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "groups_memberships_update",
    description: "Promote or demote a member's privileges within a group you created.",
    method: "PATCH",
    path: "/groups/{ID}/memberships",
    operationId: "patchGroupsMemberships",
    inputSchema: z
      .object({ ID: z.number().int().positive(), user_id: z.number().int(), moderator: z.boolean().optional() })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.patchGroupsMemberships(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_memberships_create",
    description: "Join a group, or join other users into a group you created.",
    method: "POST",
    path: "/groups/{ID}/memberships",
    operationId: "postGroupsMemberships",
    inputSchema: z
      .object({ ID: z.number().int().positive(), passphrase: text.optional(), user_id: z.number().int().optional() })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postGroupsMemberships(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_messages_stream",
    description: "Retrieve the last messages in a group, optionally long-polling or paging by message ID.",
    method: "GET",
    path: "/groups/{ID}/messages",
    operationId: "getGroupsIdMessages",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        gt_message_id: z.number().int().optional(),
        exclude_self: z.boolean().optional(),
        include_deleted: z.boolean().optional(),
        date: text.optional(),
        bubbled: z.boolean().optional(),
        record_seen: z.boolean().optional(),
        timeout: z.number().int().optional(),
        offset,
        limit,
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getGroupsIdMessages(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "groups_messages_post",
    description: "Post a message to a group you are a member of.",
    method: "POST",
    path: "/groups/{ID}/messages",
    operationId: "postGroupsIdMessages",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        text_raw: text,
        text_emoticons: z.boolean().optional(),
        ...metadataFields,
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postGroupsIdMessages(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_schedules_id",
    description: "Paginated report of group messages contributed by conversation and date for specific groups.",
    method: "POST",
    path: "/groups/{ID}/schedules",
    operationId: "postGroupsIdSchedules",
    inputSchema: z.object({ ID: idValue, ...scheduleFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postGroupsIdSchedules(id, asForm(rest));
    },
  }),
  defineTool({
    name: "groups_statuses_show",
    description: "Status information about your current relationship with one or more groups.",
    method: "GET",
    path: "/groups/{ID}/statuses",
    operationId: "getGroupsIdStatuses",
    inputSchema: idOnly,
    run: (client, input) => client.getGroupsIdStatuses(input.ID),
  }),
  defineTool({
    name: "industries_list",
    description: "Fetch the list of industries supported by the platform.",
    method: "GET",
    path: "/industries",
    operationId: "getIndustries",
    inputSchema: emptyInput,
    run: (client) => client.getIndustries(),
  }),
  defineTool({
    name: "markdown_parse",
    description: "Parse raw markdown text into its rendered form, optionally converting emoticons.",
    method: "POST",
    path: "/markdown",
    operationId: "postMarkdown",
    inputSchema: z.object({ text_raw: text, text_emoticons: z.boolean().optional() }).strict(),
    run: (client, input) => client.postMarkdown(asForm(input)),
  }),
  defineTool({
    name: "markdown_emoticons",
    description: "Fetch the supported emoticon to image mapping.",
    method: "GET",
    path: "/markdown/emoticons",
    operationId: "getMarkdownEmoticons",
    inputSchema: emptyInput,
    run: (client) => client.getMarkdownEmoticons(),
  }),
  defineTool({
    name: "messages_metadata_filters",
    description: "Paginated listing of messages filtered by arbitrary metadata criteria.",
    method: "POST",
    path: "/messages/metadata/filters",
    operationId: "postMessagesMetadataFilters",
    inputSchema: z.object(metadataFilterFields).strict(),
    run: (client, input) => client.postMessagesMetadataFilters(asForm(input)),
  }),
  defineTool({
    name: "messages_show",
    description: "Fetch an array of messages by ID.",
    method: "GET",
    path: "/messages/{ID}",
    operationId: "getMessages",
    inputSchema: idOnly,
    run: (client, input) => client.getMessages(input.ID),
  }),
  defineTool({
    name: "messages_metadata_list",
    description: "Retrieve all key/value pairs attached to a message that you have access to.",
    method: "GET",
    path: "/messages/{ID}/metadata",
    operationId: "getMessagesMetadata",
    inputSchema: z.object({ ID: z.number().int().positive(), offset, limit }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getMessagesMetadata(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "messages_metadata_create",
    description: "Attach one-to-many key/value pairs of metadata to a message.",
    method: "POST",
    path: "/messages/{ID}/metadata",
    operationId: "postMessagesMetadata",
    inputSchema: z.object({ ID: z.number().int().positive(), ...metadataFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postMessagesMetadata(id, asForm(rest));
    },
  }),
  defineTool({
    name: "messages_metadata_collections",
    description: "Retrieve metadata attached to a message, grouped by key.",
    method: "GET",
    path: "/messages/{ID}/metadata/collections",
    operationId: "getMessagesMetadataCollections",
    inputSchema: singleId,
    run: (client, input) => client.getMessagesMetadataCollections(input.ID),
  }),
  defineTool({
    name: "positions_create",
    description: "Update the OAuth'ed end user's Curriculum Vitae by adding a position.",
    method: "POST",
    path: "/positions",
    operationId: "postPositions",
    inputSchema: z.object(positionFields).strict(),
    run: (client, input) => client.postPositions(asForm(input)),
  }),
  defineTool({
    name: "positions_delete",
    description: "Remove an item from the OAuth'ed end user's Curriculum Vitae.",
    method: "DELETE",
    path: "/positions/{ID}",
    operationId: "deletePositions",
    inputSchema: singleId,
    run: (client, input) => client.deletePositions(input.ID),
  }),
  defineTool({
    name: "positions_update",
    description: "Update an existing position on the OAuth'ed end user's Curriculum Vitae.",
    method: "PATCH",
    path: "/positions/{ID}",
    operationId: "patchPositions",
    inputSchema: z.object({ ID: z.number().int().positive(), ...positionFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.patchPositions(id, asForm(rest));
    },
  }),
  defineTool({
    name: "users_list",
    description: "Fetch users you have been matched with, connected with, skipped or muted.",
    method: "GET",
    path: "/users",
    operationId: "getUsers",
    inputSchema: z
      .object({
        filter: z.enum(["connections", "matches", "skipped", "muted"]).optional(),
        order_by: z.enum(["id", "last_activity", "first_name", "last_name", "industry"]).optional(),
        bubbled: z.boolean().optional(),
        offset,
        limit,
      })
      .strict(),
    run: (client, input) => client.getUsers(asQuery(input)),
  }),
  defineTool({
    name: "users_invites_create",
    description: "Invite users into your current bubble by email list or CSV upload.",
    method: "POST",
    path: "/users/invites",
    operationId: "postUsersInvites",
    inputSchema: z.object({ "emails[]": textList.optional(), csv: text.optional() }).strict(),
    run: (client, input) => client.postUsersInvites(asForm(input)),
  }),
  defineTool({
    name: "users_metadata_filters",
    description: "Paginated listing of users filtered by arbitrary metadata criteria.",
    method: "POST",
    path: "/users/metadata/filters",
    operationId: "postUsersMetadataFilters",
    inputSchema: z.object(metadataFilterFields).strict(),
    run: (client, input) => client.postUsersMetadataFilters(asForm(input)),
  }),
  defineTool({
    name: "users_nearby",
    description: "Fetch users geographically close to a set of coordinates.",
    method: "GET",
    path: "/users/nearby",
    operationId: "getUsersNearby",
    inputSchema: z
      .object({ latitude: z.number().optional(), longitude: z.number().optional(), offset, limit })
      .strict(),
    run: (client, input) => client.getUsersNearby(asQuery(input)),
  }),
  defineTool({
    name: "users_searches",
    description: "Weighted search across user profile, CV and metadata fields.",
    method: "POST",
    path: "/users/searches",
    operationId: "postUsersSearches",
    inputSchema: z
      .object({
        active_within_x_days: z.number().int().optional(),
        "audience_ids[]": z.array(z.number().int()).max(100).optional(),
        bubbled: z.boolean().optional(),
        exclude_connections: z.boolean().optional(),
        exclude_matches: z.boolean().optional(),
        exclude_muted: z.boolean().optional(),
        exclude_skipped: z.boolean().optional(),
        geo_latitude: z.number().optional(),
        geo_longitude: z.number().optional(),
        geo_miles_away: z.number().optional(),
        group_id: z.number().int().optional(),
        limit,
        offset,
        location_city_query: text.optional(),
        location_city_weight: z.number().int().optional(),
        location_country_query: text.optional(),
        location_country_weight: z.number().int().optional(),
        location_region_query: text.optional(),
        location_region_weight: z.number().int().optional(),
        metadata_0_key: text.optional(),
        metadata_0_query: text.optional(),
        metadata_0_weight: z.number().int().optional(),
        metadata_1_key: text.optional(),
        metadata_1_query: text.optional(),
        metadata_1_weight: z.number().int().optional(),
        metadata_2_key: text.optional(),
        metadata_2_query: text.optional(),
        metadata_2_weight: z.number().int().optional(),
        position_organization_query: text.optional(),
        position_organization_weight: z.number().int().optional(),
        position_role_query: text.optional(),
        position_role_weight: z.number().int().optional(),
        position_summary_query: text.optional(),
        position_summary_weight: z.number().int().optional(),
        profile_first_name_query: text.optional(),
        profile_first_name_weight: z.number().int().optional(),
        profile_goals_query: text.optional(),
        profile_goals_weight: text.optional(),
        profile_headline_query: text.optional(),
        profile_headline_weight: z.number().int().optional(),
        profile_industry_query: text.optional(),
        profile_industry_weight: z.number().int().optional(),
        profile_last_name_query: text.optional(),
        profile_last_name_weight: z.number().int().optional(),
        profile_pitch_query: text.optional(),
        profile_pitch_weight: z.number().int().optional(),
      })
      .strict(),
    run: (client, input) => client.postUsersSearches(asForm(input)),
  }),
  defineTool({
    name: "users_show",
    description: "Fetch an array of users by ID.",
    method: "GET",
    path: "/users/{ID}",
    operationId: "getUsersById",
    inputSchema: idOnly,
    run: (client, input) => client.getUsersById(input.ID),
  }),
  defineTool({
    name: "users_groups_list",
    description: "Retrieve groups created by a specific user.",
    method: "GET",
    path: "/users/{ID}/groups",
    operationId: "getUsersGroups",
    inputSchema: singleId,
    run: (client, input) => client.getUsersGroups(input.ID),
  }),
  defineTool({
    name: "users_groups_messages",
    description: "Paginated transcript of group messages authored by an individual user.",
    method: "GET",
    path: "/users/{ID}/groups/messages",
    operationId: "getUsersGroupsMessages",
    inputSchema: z.object({ ID: z.number().int().positive(), offset, limit }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getUsersGroupsMessages(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "users_messages_create",
    description: "Initiate a conversation with a user by sending them an introductory message.",
    method: "POST",
    path: "/users/{ID}/messages",
    operationId: "postUsersMessages",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        text_raw: text.optional(),
        text_emoticons: z.boolean().optional(),
        bubbled: z.boolean().optional(),
        ...metadataFields,
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postUsersMessages(id, asForm(rest));
    },
  }),
  defineTool({
    name: "users_metadata_list",
    description: "Retrieve all key/value pairs attached to a user that you have access to.",
    method: "GET",
    path: "/users/{ID}/metadata",
    operationId: "getUsersMetadata",
    inputSchema: z.object({ ID: z.number().int().positive(), offset, limit }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getUsersMetadata(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "users_metadata_create",
    description: "Attach one-to-many key/value pairs of metadata to a user.",
    method: "POST",
    path: "/users/{ID}/metadata",
    operationId: "postUsersMetadata",
    inputSchema: z.object({ ID: z.number().int().positive(), ...metadataFields }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.postUsersMetadata(id, asForm(rest));
    },
  }),
  defineTool({
    name: "users_metadata_collections",
    description: "Retrieve metadata attached to a user, grouped by key.",
    method: "GET",
    path: "/users/{ID}/metadata/collections",
    operationId: "getUsersMetadataCollections",
    inputSchema: singleId,
    run: (client, input) => client.getUsersMetadataCollections(input.ID),
  }),
  defineTool({
    name: "users_positions_list",
    description: "Retrieve the CV of a user.",
    method: "GET",
    path: "/users/{ID}/positions",
    operationId: "getUsersPositions",
    inputSchema: z.object({ ID: z.number().int().positive(), bubbled: z.boolean().optional() }).strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.getUsersPositions(id, asQuery(rest));
    },
  }),
  defineTool({
    name: "users_synergies_list",
    description: "Determine your match relationship with one or more users, including payment details.",
    method: "GET",
    path: "/users/{ID}/synergies",
    operationId: "getUsersSynergies",
    inputSchema: idOnly,
    run: (client, input) => client.getUsersSynergies(input.ID),
  }),
  defineTool({
    name: "users_synergies_update",
    description: "Skip, mute or unmute a user you have been matched with.",
    method: "PATCH",
    path: "/users/{ID}/synergies",
    operationId: "patchUsersSynergies",
    inputSchema: z
      .object({
        ID: z.number().int().positive(),
        relationship_muted: z.boolean().optional(),
        relationship_skipped: z.boolean().optional(),
      })
      .strict(),
    run: (client, input) => {
      const { id, rest } = splitId(input);
      return client.patchUsersSynergies(id, asForm(rest));
    },
  }),
  defineTool({
    name: "users_me",
    description: "Retrieve the currently OAuth'ed end-user, including private settings.",
    method: "GET",
    path: "/users/~",
    operationId: "getUsersMe",
    inputSchema: emptyInput,
    run: (client) => client.getUsersMe(),
  }),
  defineTool({
    name: "users_me_update",
    description: "Update the OAuth'ed end user's account profile.",
    method: "PATCH",
    path: "/users/~",
    operationId: "patchUsersMe",
    inputSchema: z
      .object({
        company: text.optional(),
        company_size: text.optional(),
        first_name: text.optional(),
        "goals[]": textList.optional(),
        headline: text.optional(),
        industry: text.optional(),
        introduction: text.optional(),
        job_position: text.optional(),
        last_name: text.optional(),
        location_importance: z.enum(["Yes", "Somewhat", "No"]).optional(),
        "match_tags[]": textList.optional(),
        pitch: text.optional(),
        "tags[]": textList.optional(),
        targeted_industry: text.optional(),
        url: text.optional(),
      })
      .strict(),
    run: (client, input) => client.patchUsersMe(asForm(input)),
  }),
  defineTool({
    name: "webhooks_list",
    description: "Fetch a listing of all webhooks owned by the current user/bubble combination.",
    method: "GET",
    path: "/webhooks",
    operationId: "getWebhooks",
    inputSchema: emptyInput,
    run: (client) => client.getWebhooks(),
  }),
  defineTool({
    name: "webhooks_create",
    description: "Register a new webhook for the current user/bubble combination.",
    method: "POST",
    path: "/webhooks",
    operationId: "postWebhooks",
    inputSchema: z
      .object({
        name: text,
        event: z.enum([
          "conversation_message",
          "conversation_seen",
          "group_update",
          "group_message",
          "group_seen",
          "user_online",
          "user_update",
        ]),
        uri: text,
        object_id: z.number().int().optional(),
        bubbled: z.boolean().optional(),
      })
      .strict(),
    run: (client, input) => client.postWebhooks(asForm(input)),
  }),
  defineTool({
    name: "webhooks_delete",
    description: "Delete a webhook that was previously registered.",
    method: "DELETE",
    path: "/webhooks/{ID}",
    operationId: "deleteWebhooks",
    inputSchema: singleId,
    run: (client, input) => client.deleteWebhooks(input.ID),
  }),
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: DaniWebClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: DaniWebClient = new DaniWebClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
