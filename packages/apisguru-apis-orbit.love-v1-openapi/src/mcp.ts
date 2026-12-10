/**
 * Semantic MCP (Model Context Protocol) server surface for the Orbit API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link OrbitClient}.
 */
import { z } from "zod";
import { OrbitClient } from "./client";

/** A single MCP tool exposing one Orbit operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: OrbitClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: OrbitClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: OrbitClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const workspaceSlug = z.string().min(1).max(128).describe("Workspace slug, e.g. `acme`");
const memberSlug = z.string().min(1).max(128).describe("Member slug, e.g. `jane-doe`");
const entityId = z.string().min(1).max(128).describe("Orbit resource identifier");
const pageParam = z.string().min(1).max(32).optional().describe("Page number, 1-based");
const itemsParam = z.enum(["10", "50", "100"]).optional().describe("Page size");
const directionParam = z.enum(["ASC", "DESC"]).optional().describe("Sort direction");
const dateParam = z.string().min(1).max(32).optional().describe("Date filter, format YYYY-MM-DD");

const activitySort = z.enum(["occurred_at", "member"]).optional().describe("Activity sort key");

const activityFilters = {
  affiliation: z.enum(["member", "teammate"]).optional().describe("Restrict to members or teammates"),
  member_tags: z.string().optional().describe("Tags with `,` for AND and `|` for OR"),
  orbit: z.string().optional().describe("Orbit levels, e.g. `23` for levels 2 and 3, `n` for none"),
  activity_type: z.string().optional().describe("Comma separated activity types"),
  identity: z.enum(["github", "twitter", "email", "discourse", "linkedin", "devto", "slack", "discord"]).optional(),
  "company[]": z.string().optional().describe("Comma separated companies (union)"),
  "title[]": z.string().optional().describe("Comma separated job titles (union)"),
  "regions[]": z.string().optional().describe("Comma separated regions (union)"),
  "countries[]": z.string().optional().describe("Comma separated countries (union)"),
  "cities[]": z.string().optional().describe("Comma separated cities (union)"),
  start_date: dateParam.describe("Filter activities after this date"),
  end_date: dateParam.describe("Filter activities before this date"),
  relative: z.string().optional().describe("Relative timeframe, e.g. `this_30_days`"),
  page: pageParam,
  direction: directionParam,
  items: itemsParam,
  type: z.string().optional().describe("Deprecated: use activity_type"),
};

const memberFilters = {
  ...activityFilters,
  query: z.string().optional().describe("Free text search across member fields"),
  activities_count_min: z.string().optional().describe("Minimum activities count"),
  activities_count_max: z.string().optional().describe("Maximum activities count"),
  sort: z
    .enum([
      "activities_count",
      "company",
      "created_at",
      "first_activity",
      "github_followers",
      "id",
      "last_activity",
      "location",
      "love",
      "name",
      "orbit",
      "reach",
      "title",
      "twitter_followers",
      "updated_at",
      "occurred_at",
      "member",
    ])
    .optional()
    .describe("Member sort key"),
};

const identitySchema = z
  .object({
    source: z.string().min(1).max(64).describe("Source system: github, twitter, email, discourse, ..."),
    source_host: z.string().max(255).optional(),
    uid: z.string().max(255).optional(),
    username: z.string().max(255).optional(),
    email: z.string().max(255).optional(),
    name: z.string().max(255).optional(),
    url: z.string().max(2048).optional(),
  })
  .strict();

const memberSchema = z
  .object({
    name: z.string().max(255).optional(),
    slug: z.string().max(255).optional(),
    email: z.string().max(255).optional(),
    github: z.string().max(255).optional(),
    twitter: z.string().max(255).optional(),
    linkedin: z.string().max(255).optional(),
    devto: z.string().max(255).optional(),
    discord: z.string().max(255).optional(),
    discourse: z.string().max(255).optional(),
    company: z.string().max(255).optional(),
    title: z.string().max(255).optional(),
    location: z.string().max(255).optional(),
    bio: z.string().max(4096).optional(),
    birthday: z.string().max(32).optional(),
    pronouns: z.string().max(64).optional(),
    tshirt: z.string().max(32).optional(),
    shipping_address: z.string().max(1024).optional(),
    url: z.string().max(2048).optional(),
    tags: z.string().max(2048).optional().describe("Replaces all member tags"),
    tags_to_add: z.string().max(2048).optional().describe("Adds tags to the member"),
    tag_list: z.string().max(2048).optional().describe("Deprecated: use tags"),
    teammate: z.boolean().optional(),
  })
  .strict();

const activitySchema = z
  .object({
    activity_type: z.string().max(128).optional().describe("Legacy activity type key"),
    activity_type_key: z.string().max(128).optional().describe("Custom activity type key"),
    title: z.string().min(1).max(255).describe("Activity title shown in the timeline"),
    description: z.string().max(4096).optional(),
    key: z.string().max(255).optional().describe("Unique key, generated when omitted"),
    link: z.string().max(2048).optional(),
    link_text: z.string().max(255).optional(),
    occurred_at: z.string().max(64).optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
    weight: z.string().max(32).optional(),
  })
  .strict();

const postActivitySchema = z
  .object({
    activity_type: z.literal("content"),
    url: z.string().min(1).max(2048).describe("URL representing the published content"),
    occurred_at: z.string().max(64).optional(),
  })
  .strict();

const activityAndIdentitySchema = z
  .object({
    activity: z
      .union([
        activitySchema.extend({ member: memberSchema.optional() }),
        postActivitySchema.extend({ member: memberSchema.optional() }),
      ])
      .optional(),
    identity: identitySchema.optional(),
  })
  .strict();

const memberAndIdentitySchema = z
  .object({
    member: memberSchema.optional(),
    identity: identitySchema.optional(),
  })
  .strict();

const noteSchema = z.object({ body: z.string().min(1).max(10000).describe("Note body") }).strict();

const organizationSchema = z
  .object({
    lifecycle_stage: z.string().min(1).max(128),
    crm_url: z.string().min(1).max(2048),
    source: z.string().min(1).max(128),
    crm_uid: z.string().max(255).optional(),
    deal_closed_date: z.string().max(64).optional(),
    owner_email: z.string().max(255).optional(),
    owner_name: z.string().max(255).optional(),
    price_plan: z.string().max(128).optional(),
  })
  .strict();

const webhookSubscriptionSchema = z
  .object({
    name: z.string().min(1).max(255),
    event_type: z.string().min(1).max(128),
    url: z.string().min(1).max(2048),
    secret: z.string().max(255).optional(),
    activity_tags: z.array(z.string()).optional(),
    activity_types: z.array(z.string()).optional(),
    member_tags: z.array(z.string()).optional(),
  })
  .strict();

const organizationActivityFilters = {
  page: pageParam,
  direction: directionParam,
  items: itemsParam,
  sort: activitySort,
  activity_type: z
    .enum(["content", "custom", "discord", "discourse", "github", "slack", "twitter"])
    .optional()
    .describe("Activity source channel"),
};

const organizationListFilters = {
  query: z.string().optional(),
  page: pageParam,
  direction: directionParam,
  items: itemsParam,
  sort: z.enum(["name", "website", "members_count", "employees_count"]).optional(),
};

const reportFilters = {
  start_date: dateParam.describe("Filter activities after this date"),
  end_date: dateParam.describe("Filter activities before this date"),
  relative: z.string().optional().describe("Relative timeframe, e.g. `this_30_days`"),
  properties: z.string().optional().describe("Comma separated properties"),
  activity_type: z.string().optional().describe("Comma separated activity types"),
  type: z.string().optional().describe("Deprecated: use activity_type"),
};

const memberActivityFilters = {
  page: pageParam,
  direction: directionParam,
  items: itemsParam,
  sort: activitySort,
  activity_type: z.string().optional(),
  type: z.string().optional().describe("Deprecated: use activity_type"),
};

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_user",
    description: "Get info about the current user.",
    method: "GET",
    path: "/user",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.getUser(),
  }),
  defineTool({
    name: "list_workspaces",
    description: "Get all workspaces for the current user.",
    method: "GET",
    path: "/workspaces",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.listWorkspaces(),
  }),
  defineTool({
    name: "get_workspace",
    description: "Get a workspace, optionally including orbit level counts.",
    method: "GET",
    path: "/workspaces/{workspace_slug}",
    inputSchema: z
      .object({
        workspace_slug: workspaceSlug,
        include_orbit_level_counts: z.boolean().optional().describe("Include member counts by orbit level"),
      })
      .strict(),
    handler: (input, client) =>
      client.getWorkspace(input.workspace_slug, { include_orbit_level_counts: input.include_orbit_level_counts }),
  }),
  defineTool({
    name: "list_activities",
    description: "List activities for a workspace with rich filtering.",
    method: "GET",
    path: "/{workspace_slug}/activities",
    inputSchema: z.object({ workspace_slug: workspaceSlug, ...activityFilters }).strict(),
    handler: (input, client) => client.listActivities(input.workspace_slug, input),
  }),
  defineTool({
    name: "create_activity",
    description:
      "Create a Custom or Content activity for a new or existing member, identified by identity or member fields.",
    method: "POST",
    path: "/{workspace_slug}/activities",
    inputSchema: z.object({ workspace_slug: workspaceSlug, ...activityAndIdentitySchema.shape }).strict(),
    handler: (input, client) =>
      client.createActivity(input.workspace_slug, { activity: input.activity, identity: input.identity }),
  }),
  defineTool({
    name: "get_activity",
    description: "Get an activity in the workspace.",
    method: "GET",
    path: "/{workspace_slug}/activities/{id}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, id: entityId }).strict(),
    handler: (input, client) => client.getActivity(input.workspace_slug, input.id),
  }),
  defineTool({
    name: "list_activity_types",
    description: "List all activity types for a workspace.",
    method: "GET",
    path: "/{workspace_slug}/activity_types",
    inputSchema: z.object({ workspace_slug: workspaceSlug }).strict(),
    handler: (input, client) => client.listActivityTypes(input.workspace_slug),
  }),
  defineTool({
    name: "list_members",
    description: "List members in a workspace with filtering, sorting and pagination.",
    method: "GET",
    path: "/{workspace_slug}/members",
    inputSchema: z.object({ workspace_slug: workspaceSlug, ...memberFilters }).strict(),
    handler: (input, client) => client.listMembers(input.workspace_slug, input),
  }),
  defineTool({
    name: "upsert_member",
    description: "Create or update a member from an identity or member attributes.",
    method: "POST",
    path: "/{workspace_slug}/members",
    inputSchema: z.object({ workspace_slug: workspaceSlug, ...memberAndIdentitySchema.shape }).strict(),
    handler: (input, client) =>
      client.upsertMember(input.workspace_slug, { member: input.member, identity: input.identity }),
  }),
  defineTool({
    name: "find_member",
    description: "Find a member by an identity such as github, twitter or email.",
    method: "GET",
    path: "/{workspace_slug}/members/find",
    inputSchema: z
      .object({
        workspace_slug: workspaceSlug,
        source: z.string().max(64).optional(),
        source_host: z.string().max(255).optional(),
        uid: z.string().max(255).optional(),
        username: z.string().max(255).optional(),
        email: z.string().max(255).optional(),
        github: z.string().max(255).optional().describe("Deprecated: use source=github and username"),
      })
      .strict(),
    handler: (input, client) => client.findMember(input.workspace_slug, input),
  }),
  defineTool({
    name: "get_member",
    description: "Get a member by slug.",
    method: "GET",
    path: "/{workspace_slug}/members/{member_slug}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, member_slug: memberSlug }).strict(),
    handler: (input, client) => client.getMember(input.workspace_slug, input.member_slug),
  }),
  defineTool({
    name: "update_member",
    description: "Update a member's attributes.",
    method: "PUT",
    path: "/{workspace_slug}/members/{member_slug}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, member_slug: memberSlug, body: memberSchema }).strict(),
    handler: (input, client) => client.updateMember(input.workspace_slug, input.member_slug, input.body),
  }),
  defineTool({
    name: "delete_member",
    description: "Delete a member.",
    method: "DELETE",
    path: "/{workspace_slug}/members/{member_slug}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, member_slug: memberSlug }).strict(),
    handler: (input, client) => client.deleteMember(input.workspace_slug, input.member_slug),
  }),
  defineTool({
    name: "list_member_activities",
    description: "List activities for a member.",
    method: "GET",
    path: "/{workspace_slug}/members/{member_slug}/activities",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, member_slug: memberSlug, ...memberActivityFilters })
      .strict(),
    handler: (input, client) => client.listMemberActivities(input.workspace_slug, input.member_slug, input),
  }),
  defineTool({
    name: "create_member_activity",
    description: "Create a Custom or Content activity for a member.",
    method: "POST",
    path: "/{workspace_slug}/members/{member_slug}/activities",
    inputSchema: z
      .object({
        workspace_slug: workspaceSlug,
        member_slug: memberSlug,
        body: z.union([activitySchema, postActivitySchema]),
      })
      .strict(),
    handler: (input, client) => client.createMemberActivity(input.workspace_slug, input.member_slug, input.body),
  }),
  defineTool({
    name: "update_member_activity",
    description: "Update a custom activity for a member.",
    method: "PUT",
    path: "/{workspace_slug}/members/{member_slug}/activities/{id}",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, member_slug: memberSlug, id: entityId, body: activitySchema })
      .strict(),
    handler: (input, client) =>
      client.updateMemberActivity(input.workspace_slug, input.member_slug, input.id, input.body),
  }),
  defineTool({
    name: "delete_member_activity",
    description: "Delete a post activity.",
    method: "DELETE",
    path: "/{workspace_slug}/members/{member_slug}/activities/{id}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, member_slug: memberSlug, id: entityId }).strict(),
    handler: (input, client) => client.deleteMemberActivity(input.workspace_slug, input.member_slug, input.id),
  }),
  defineTool({
    name: "add_identity",
    description: "Add an identity to a member.",
    method: "POST",
    path: "/{workspace_slug}/members/{member_slug}/identities",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, member_slug: memberSlug, body: identitySchema })
      .strict(),
    handler: (input, client) => client.addIdentity(input.workspace_slug, input.member_slug, input.body),
  }),
  defineTool({
    name: "remove_identity",
    description: "Remove an identity from a member.",
    method: "DELETE",
    path: "/{workspace_slug}/members/{member_slug}/identities",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, member_slug: memberSlug, body: identitySchema })
      .strict(),
    handler: (input, client) => client.removeIdentity(input.workspace_slug, input.member_slug, input.body),
  }),
  defineTool({
    name: "list_notes",
    description: "Get the member's notes.",
    method: "GET",
    path: "/{workspace_slug}/members/{member_slug}/notes",
    inputSchema: z.object({ workspace_slug: workspaceSlug, member_slug: memberSlug, page: pageParam }).strict(),
    handler: (input, client) =>
      client.listNotes(input.workspace_slug, input.member_slug, { page: input.page }),
  }),
  defineTool({
    name: "create_note",
    description: "Create a note on a member.",
    method: "POST",
    path: "/{workspace_slug}/members/{member_slug}/notes",
    inputSchema: z.object({ workspace_slug: workspaceSlug, member_slug: memberSlug, body: noteSchema }).strict(),
    handler: (input, client) => client.createNote(input.workspace_slug, input.member_slug, input.body),
  }),
  defineTool({
    name: "update_note",
    description: "Update a note on a member.",
    method: "PUT",
    path: "/{workspace_slug}/members/{member_slug}/notes/{id}",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, member_slug: memberSlug, id: entityId, body: noteSchema })
      .strict(),
    handler: (input, client) => client.updateNote(input.workspace_slug, input.member_slug, input.id, input.body),
  }),
  defineTool({
    name: "list_organizations",
    description: "List organizations in a workspace.",
    method: "GET",
    path: "/{workspace_slug}/organizations",
    inputSchema: z.object({ workspace_slug: workspaceSlug, ...organizationListFilters }).strict(),
    handler: (input, client) => client.listOrganizations(input.workspace_slug, input),
  }),
  defineTool({
    name: "get_organization",
    description: "Get an organization.",
    method: "GET",
    path: "/{workspace_slug}/organizations/{organization_id}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, organization_id: entityId }).strict(),
    handler: (input, client) => client.getOrganization(input.workspace_slug, input.organization_id),
  }),
  defineTool({
    name: "update_organization",
    description: "Update an organization's CRM metadata.",
    method: "PUT",
    path: "/{workspace_slug}/organizations/{organization_id}",
    inputSchema: z
      .object({
        workspace_slug: workspaceSlug,
        organization_id: entityId,
        body: organizationSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.updateOrganization(input.workspace_slug, input.organization_id, input.body),
  }),
  defineTool({
    name: "list_organization_activities",
    description: "List member activities in an organization.",
    method: "GET",
    path: "/{workspace_slug}/organizations/{organization_id}/activities",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, organization_id: entityId, ...organizationActivityFilters })
      .strict(),
    handler: (input, client) =>
      client.listOrganizationActivities(input.workspace_slug, input.organization_id, input),
  }),
  defineTool({
    name: "list_organization_members",
    description: "List members in an organization.",
    method: "GET",
    path: "/{workspace_slug}/organizations/{organization_id}/members",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, organization_id: entityId, page: pageParam, items: itemsParam })
      .strict(),
    handler: (input, client) =>
      client.listOrganizationMembers(input.workspace_slug, input.organization_id, {
        page: input.page,
        items: input.items,
      }),
  }),
  defineTool({
    name: "get_reports",
    description: "Get workspace statistics for a timeframe.",
    method: "GET",
    path: "/{workspace_slug}/reports",
    inputSchema: z.object({ workspace_slug: workspaceSlug, ...reportFilters }).strict(),
    handler: (input, client) => client.getReports(input.workspace_slug, input),
  }),
  defineTool({
    name: "list_webhooks",
    description: "List webhooks in a workspace.",
    method: "GET",
    path: "/{workspace_slug}/webhooks",
    inputSchema: z.object({ workspace_slug: workspaceSlug }).strict(),
    handler: (input, client) => client.listWebhooks(input.workspace_slug),
  }),
  defineTool({
    name: "create_webhook",
    description: "Create a webhook subscription in a workspace.",
    method: "POST",
    path: "/{workspace_slug}/webhooks",
    inputSchema: z.object({ workspace_slug: workspaceSlug, body: webhookSubscriptionSchema }).strict(),
    handler: (input, client) => client.createWebhook(input.workspace_slug, input.body),
  }),
  defineTool({
    name: "get_webhook",
    description: "Get a webhook by id.",
    method: "GET",
    path: "/{workspace_slug}/webhooks/{id}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, id: entityId }).strict(),
    handler: (input, client) => client.getWebhook(input.workspace_slug, input.id),
  }),
  defineTool({
    name: "update_webhook",
    description: "Update a webhook subscription.",
    method: "PUT",
    path: "/{workspace_slug}/webhooks/{id}",
    inputSchema: z
      .object({ workspace_slug: workspaceSlug, id: entityId, body: webhookSubscriptionSchema })
      .strict(),
    handler: (input, client) => client.updateWebhook(input.workspace_slug, input.id, input.body),
  }),
  defineTool({
    name: "delete_webhook",
    description: "Delete a webhook.",
    method: "DELETE",
    path: "/{workspace_slug}/webhooks/{id}",
    inputSchema: z.object({ workspace_slug: workspaceSlug, id: entityId }).strict(),
    handler: (input, client) => client.deleteWebhook(input.workspace_slug, input.id),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: OrbitClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
