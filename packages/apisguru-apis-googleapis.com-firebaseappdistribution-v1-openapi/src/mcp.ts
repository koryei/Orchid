/**
 * Semantic MCP server for the Firebase App Distribution API (v1).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { FirebaseAppDistributionClient, QueryParams } from "./client";
import { FirebaseAppDistributionClient as ClientImpl } from "./client";
import type {
  BatchAddTestersRequest,
  BatchDeleteReleasesRequest,
  BatchJoinGroupRequest,
  BatchLeaveGroupRequest,
  BatchRemoveTestersRequest,
  CancelOperationRequest,
  DistributeReleaseRequest,
  Group,
  Tester,
  WaitOperationRequest,
} from "./types";

/** Wire names of the Google standard query parameters. */
export const STANDARD_QUERY_PARAM_NAMES: readonly string[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
];

/** Google standard query parameters shared by every endpoint. */
export const standardQuerySchema = z
  .object({
    /** V1 error format: "1" or "2". */
    xgafv: z.enum(["1", "2"]).optional(),
    /** OAuth access token (prefer the client Authorization header). */
    accessToken: z.string().min(1).optional(),
    /** Data format for the response. */
    alt: z.enum(["json", "media", "proto"]).optional(),
    /** JSONP callback name. */
    callback: z.string().min(1).optional(),
    /** Selector specifying which fields to include in a partial response. */
    fields: z.string().min(1).optional(),
    /** API key. */
    key: z.string().min(1).optional(),
    /** OAuth 2.0 token for the current user. */
    oauthToken: z.string().min(1).optional(),
    /** Returns the response with indentations and line breaks. */
    prettyPrint: z.boolean().optional(),
    /** Quota accounting key, at most 40 characters. */
    quotaUser: z.string().max(40).optional(),
    /** Upload protocol ("raw" or "multipart"). */
    uploadProtocol: z.string().min(1).optional(),
    /** Legacy upload protocol for media ("media" or "multipart"). */
    uploadType: z.string().min(1).optional(),
  })
  .strict();

/** Inferred shape of the standard query parameters. */
export type StandardQuery = z.infer<typeof standardQuerySchema>;

/** Shorthand for the standard query schema. */
const std = standardQuerySchema;

/** Maps camelCase tool arguments onto their wire query names. */
export function toQuery(input: Record<string, unknown>): QueryParams {
  const query: QueryParams = {
    "$.xgafv": input.xgafv as string | undefined,
    access_token: input.accessToken as string | undefined,
    alt: input.alt as string | undefined,
    callback: input.callback as string | undefined,
    fields: input.fields as string | undefined,
    key: input.key as string | undefined,
    oauth_token: input.oauthToken as string | undefined,
    prettyPrint: input.prettyPrint as boolean | undefined,
    quotaUser: input.quotaUser as string | undefined,
    upload_protocol: input.uploadProtocol as string | undefined,
    uploadType: input.uploadType as string | undefined,
    filter: input.filter as string | undefined,
    pageSize: input.pageSize as number | undefined,
    pageToken: input.pageToken as string | undefined,
    orderBy: input.orderBy as string | undefined,
    updateMask: input.updateMask as string | undefined,
    groupId: input.groupId as string | undefined,
  };
  return query;
}

/** Resource name: one or more non-empty `/`-separated segments. */
const resourceName = z
  .string()
  .min(1)
  .refine(
    (value) => value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    { message: "resource name must not contain empty, '.' or '..' segments" },
  );

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: FirebaseAppDistributionClient, args: unknown) => Promise<unknown>;
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "upload_release",
    description:
      "Uploads a binary to a release. Creates a new release, updates an existing one, or is a no-op when the binary already exists. App resource: `projects/{project_number}/apps/{app_id}`.",
    method: "POST",
    path: "/v1/{app}/releases:upload",
    operationId: "firebaseappdistribution.media.upload",
    inputSchema: z
      .object({ app: resourceName, content: z.string(), contentType: z.string().min(1).optional() })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({ app: resourceName, content: z.string(), contentType: z.string().min(1).optional() })
        .strict()
        .merge(std)
        .parse(args);
      return client.uploadRelease(input.app, input.content, {
        headers: { "Content-Type": input.contentType ?? "application/octet-stream" },
        query: toQuery(input),
      });
    },
  },
  {
    name: "batch_join_group",
    description:
      "Batch adds members to a group. Testers gain access to all releases the group can access. Group resource: `projects/{project_number}/groups/{group_alias}`.",
    method: "POST",
    path: "/v1/{group}:batchJoin",
    operationId: "firebaseappdistribution.projects.groups.batchJoin",
    inputSchema: z
      .object({
        group: resourceName,
        createMissingTesters: z.boolean().optional(),
        emails: z.array(z.string().email()).min(1).max(999),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          group: resourceName,
          createMissingTesters: z.boolean().optional(),
          emails: z.array(z.string().email()).min(1).max(999),
        })
        .strict()
        .merge(std)
        .parse(args);
      const body: BatchJoinGroupRequest = {
        createMissingTesters: input.createMissingTesters,
        emails: input.emails,
      };
      return client.batchJoinGroup(input.group, body, { query: toQuery(input) });
    },
  },
  {
    name: "batch_leave_group",
    description:
      "Batch removes members from a group. Testers lose access to all releases the group can access. Group resource: `projects/{project_number}/groups/{group_alias}`.",
    method: "POST",
    path: "/v1/{group}:batchLeave",
    operationId: "firebaseappdistribution.projects.groups.batchLeave",
    inputSchema: z
      .object({ group: resourceName, emails: z.array(z.string().email()).min(1).max(999) })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({ group: resourceName, emails: z.array(z.string().email()).min(1).max(999) })
        .strict()
        .merge(std)
        .parse(args);
      const body: BatchLeaveGroupRequest = { emails: input.emails };
      return client.batchLeaveGroup(input.group, body, { query: toQuery(input) });
    },
  },
  {
    name: "delete_group",
    description: "Deletes a group. Resource name: `projects/{project_number}/groups/{group_alias}`.",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "firebaseappdistribution.projects.groups.delete",
    inputSchema: z.object({ name: resourceName }).strict().merge(std),
    handler: async (client, args) => {
      const input = z.object({ name: resourceName }).strict().merge(std).parse(args);
      return client.deleteGroup(input.name, { query: toQuery(input) });
    },
  },
  {
    name: "get_group",
    description: "Gets a group. Resource name: `projects/{project_number}/groups/{group_alias}`.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "firebaseappdistribution.projects.groups.get",
    inputSchema: z.object({ name: resourceName }).strict().merge(std),
    handler: async (client, args) => {
      const input = z.object({ name: resourceName }).strict().merge(std).parse(args);
      return client.getGroup(input.name, { query: toQuery(input) });
    },
  },
  {
    name: "patch_tester",
    description:
      "Updates a tester. Joining a group grants access to every release that group can access. Tester resource: `projects/{project_number}/testers/{email_address}`.",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "firebaseappdistribution.projects.testers.patch",
    inputSchema: z
      .object({
        name: resourceName,
        updateMask: z.string().min(1).optional(),
        displayName: z.string().optional(),
        groups: z.array(resourceName).optional(),
        lastActivityTime: z.string().datetime({ offset: true }).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          name: resourceName,
          updateMask: z.string().min(1).optional(),
          displayName: z.string().optional(),
          groups: z.array(resourceName).optional(),
          lastActivityTime: z.string().datetime({ offset: true }).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      const body: Tester = {
        name: input.name,
        displayName: input.displayName,
        groups: input.groups,
        lastActivityTime: input.lastActivityTime,
      };
      return client.patchTester(input.name, body, { query: toQuery(input) });
    },
  },
  {
    name: "list_operations",
    description:
      "Lists long-running operations matching a filter. Parent: `projects/{project_number}/apps/{app_id}/releases/{release_id}`.",
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "firebaseappdistribution.projects.apps.releases.operations.list",
    inputSchema: z
      .object({
        name: resourceName,
        filter: z.string().min(1).optional(),
        pageSize: z.number().int().min(0).optional(),
        pageToken: z.string().min(1).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          name: resourceName,
          filter: z.string().min(1).optional(),
          pageSize: z.number().int().min(0).optional(),
          pageToken: z.string().min(1).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      return client.listOperations(input.name, { query: toQuery(input) });
    },
  },
  {
    name: "cancel_operation",
    description:
      "Starts asynchronous cancellation of a long-running operation. On success the operation keeps existing but carries an error with code CANCELLED.",
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "firebaseappdistribution.projects.apps.releases.operations.cancel",
    inputSchema: z.object({ name: resourceName }).strict().merge(std),
    handler: async (client, args) => {
      const input = z.object({ name: resourceName }).strict().merge(std).parse(args);
      const body: CancelOperationRequest = {};
      return client.cancelOperation(input.name, body, { query: toQuery(input) });
    },
  },
  {
    name: "distribute_release",
    description:
      "Distributes a release to testers and groups: creates missing testers, grants access, and emails invitations or release notes. Release resource: `projects/{project_number}/apps/{app_id}/releases/{release_id}`.",
    method: "POST",
    path: "/v1/{name}:distribute",
    operationId: "firebaseappdistribution.projects.apps.releases.distribute",
    inputSchema: z
      .object({
        name: resourceName,
        groupAliases: z.array(z.string().min(1)).max(999).optional(),
        testerEmails: z.array(z.string().email()).max(999).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          name: resourceName,
          groupAliases: z.array(z.string().min(1)).max(999).optional(),
          testerEmails: z.array(z.string().email()).max(999).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      const body: DistributeReleaseRequest = {
        groupAliases: input.groupAliases,
        testerEmails: input.testerEmails,
      };
      return client.distributeRelease(input.name, body, { query: toQuery(input) });
    },
  },
  {
    name: "wait_operation",
    description:
      "Waits until a long-running operation is done or the timeout is reached, returning the latest state on a best-effort basis.",
    method: "POST",
    path: "/v1/{name}:wait",
    operationId: "firebaseappdistribution.projects.apps.releases.operations.wait",
    inputSchema: z.object({ name: resourceName, timeout: z.string().min(1).optional() }).strict().merge(std),
    handler: async (client, args) => {
      const input = z
        .object({ name: resourceName, timeout: z.string().min(1).optional() })
        .strict()
        .merge(std)
        .parse(args);
      const body: WaitOperationRequest = { timeout: input.timeout };
      return client.waitOperation(input.name, body, { query: toQuery(input) });
    },
  },
  {
    name: "list_feedback_reports",
    description:
      "Lists feedback reports for a release, sorted by createTime descending by default. Parent: `projects/{project_number}/apps/{app}/releases/{release}`.",
    method: "GET",
    path: "/v1/{parent}/feedbackReports",
    operationId: "firebaseappdistribution.projects.apps.releases.feedbackReports.list",
    inputSchema: z
      .object({
        parent: resourceName,
        pageSize: z.number().int().min(1).max(100).optional(),
        pageToken: z.string().min(1).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceName,
          pageSize: z.number().int().min(1).max(100).optional(),
          pageToken: z.string().min(1).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      return client.listFeedbackReports(input.parent, { query: toQuery(input) });
    },
  },
  {
    name: "list_groups",
    description:
      "Lists groups of a project. Parent: `projects/{project_number}`. At most 1000 groups are returned per page.",
    method: "GET",
    path: "/v1/{parent}/groups",
    operationId: "firebaseappdistribution.projects.groups.list",
    inputSchema: z
      .object({
        parent: resourceName,
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().min(1).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceName,
          pageSize: z.number().int().min(1).max(1000).optional(),
          pageToken: z.string().min(1).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      return client.listGroups(input.parent, { query: toQuery(input) });
    },
  },
  {
    name: "create_group",
    description:
      "Creates a group in a project. `groupId` becomes the final component of the group resource name and must be unique per project.",
    method: "POST",
    path: "/v1/{parent}/groups",
    operationId: "firebaseappdistribution.projects.groups.create",
    inputSchema: z
      .object({
        parent: resourceName,
        groupId: z.string().min(4).max(63).optional(),
        displayName: z.string().min(1),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceName,
          groupId: z.string().min(4).max(63).optional(),
          displayName: z.string().min(1),
        })
        .strict()
        .merge(std)
        .parse(args);
      const body: Group = { displayName: input.displayName };
      return client.createGroup(input.parent, body, { query: toQuery(input) });
    },
  },
  {
    name: "list_releases",
    description:
      "Lists releases of an app, sorted by createTime descending by default. Parent: `projects/{project_number}/apps/{app_id}`. Supports AIP-160 filters and orderBy.",
    method: "GET",
    path: "/v1/{parent}/releases",
    operationId: "firebaseappdistribution.projects.apps.releases.list",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().min(1).optional(),
        orderBy: z.string().min(1).optional(),
        pageSize: z.number().int().min(1).max(100).optional(),
        pageToken: z.string().min(1).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceName,
          filter: z.string().min(1).optional(),
          orderBy: z.string().min(1).optional(),
          pageSize: z.number().int().min(1).max(100).optional(),
          pageToken: z.string().min(1).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      return client.listReleases(input.parent, { query: toQuery(input) });
    },
  },
  {
    name: "batch_delete_releases",
    description:
      "Deletes releases in bulk, at most 100 per request. Names look like `projects/{project_number}/apps/{app_id}/releases/{release_id}`.",
    method: "POST",
    path: "/v1/{parent}/releases:batchDelete",
    operationId: "firebaseappdistribution.projects.apps.releases.batchDelete",
    inputSchema: z
      .object({ parent: resourceName, names: z.array(resourceName).min(1).max(100) })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({ parent: resourceName, names: z.array(resourceName).min(1).max(100) })
        .strict()
        .merge(std)
        .parse(args);
      const body: BatchDeleteReleasesRequest = { names: input.names };
      return client.batchDeleteReleases(input.parent, body, { query: toQuery(input) });
    },
  },
  {
    name: "list_testers",
    description:
      "Lists testers and their resource ids. Parent: `projects/{project_number}`. Supports AIP-160 filters on name, displayName and groups.",
    method: "GET",
    path: "/v1/{parent}/testers",
    operationId: "firebaseappdistribution.projects.testers.list",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().min(1).optional(),
        pageSize: z.number().int().min(1).max(1000).optional(),
        pageToken: z.string().min(1).optional(),
      })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({
          parent: resourceName,
          filter: z.string().min(1).optional(),
          pageSize: z.number().int().min(1).max(1000).optional(),
          pageToken: z.string().min(1).optional(),
        })
        .strict()
        .merge(std)
        .parse(args);
      return client.listTesters(input.parent, { query: toQuery(input) });
    },
  },
  {
    name: "batch_add_testers",
    description:
      "Batch adds testers, creating them when they do not exist yet, and returns all requested testers (idempotent). Project: `projects/{project_number}`.",
    method: "POST",
    path: "/v1/{project}/testers:batchAdd",
    operationId: "firebaseappdistribution.projects.testers.batchAdd",
    inputSchema: z
      .object({ project: resourceName, emails: z.array(z.string().email()).min(1).max(999) })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({ project: resourceName, emails: z.array(z.string().email()).min(1).max(999) })
        .strict()
        .merge(std)
        .parse(args);
      const body: BatchAddTestersRequest = { emails: input.emails };
      return client.batchAddTesters(input.project, body, { query: toQuery(input) });
    },
  },
  {
    name: "batch_remove_testers",
    description:
      "Batch removes testers for the given emails and returns the deleted testers. Project: `projects/{project_number}`.",
    method: "POST",
    path: "/v1/{project}/testers:batchRemove",
    operationId: "firebaseappdistribution.projects.testers.batchRemove",
    inputSchema: z
      .object({ project: resourceName, emails: z.array(z.string().email()).min(1).max(999) })
      .strict()
      .merge(std),
    handler: async (client, args) => {
      const input = z
        .object({ project: resourceName, emails: z.array(z.string().email()).min(1).max(999) })
        .strict()
        .merge(std)
        .parse(args);
      const body: BatchRemoveTestersRequest = { emails: input.emails };
      return client.batchRemoveTesters(input.project, body, { query: toQuery(input) });
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: FirebaseAppDistributionClient,
  name: string,
  args: unknown,
): Promise<unknown> {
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
export function createMcpServer(client: FirebaseAppDistributionClient = new ClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
