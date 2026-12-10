import { z } from "zod";
import { ApiError, ContriblyClient, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Contribly API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-contribly.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const idSchema = z.string().min(1).describe("Resource id");
const typeSchema = z.string().min(1).describe("Linked profile type, e.g. twitter");
const pageSchema = z.number().int().min(1).optional().describe("Pagination page");
const pageSizeSchema = z.number().int().min(1).optional().describe("Pagination page size");
const str = (description: string) => z.string().optional().describe(description);
const bool = (description: string) => z.boolean().optional().describe(description);
const num = (description: string) => z.number().optional().describe(description);
const jsonSchema = z.record(z.string(), z.unknown()).describe("JSON request body");
const bodyInputSchema = z.object({ body: jsonSchema }).strict();

const ownedBySchema = str("Restrict results to resources owned by this user");
const urlWordsSchema = str("Select a resource by urlWords");
const geohashSchema = str("Geohash (or comma separated geohashes) filter");
const hasLocationSchema = bool("Restrict to entries with a publicly visible location");
const latLongSchema = str("Latitude and longitude as a comma separated pair");
const radiusSchema = num("Radius in kilometers used with latLong");
const mediaTypeSchema = str("Media type filter, e.g. image or video");
const countrySchema = str("Two letter country code");
const createdBeforeSchema = str("Created before this date-time");
const createdAfterSchema = str("Created after this date-time");
const qSchema = str("Keyword matching headline text");
const userSchema = str("User id");
const assignmentSchema = str("Assignment id");

const contributionFilterShape = {
  assignment: assignmentSchema,
  country: countrySchema,
  createdBefore: createdBeforeSchema,
  createdAfter: createdAfterSchema,
  geohash: geohashSchema,
  hasLocation: hasLocationSchema,
  latLong: latLongSchema,
  radius: radiusSchema,
  mediaType: mediaTypeSchema,
  ownedBy: ownedBySchema,
  q: qSchema,
  urlWords: urlWordsSchema,
  user: userSchema,
};

const emptySchema = z.object({}).strict();

const listAssignmentsSchema = z
  .object({
    ownedBy: ownedBySchema,
    page: pageSchema,
    pageSize: pageSizeSchema,
    q: qSchema,
    urlWords: urlWordsSchema,
    open: bool("Select open or closed assignments"),
    alwaysOpen: bool("Select assignments with no closing date"),
    tag: str("Restrict results to assignments tagged with this tag"),
    name: str("Restrict results to the assignment with this exact name"),
  })
  .strict();

const idInputSchema = z.object({ id: idSchema }).strict();

const listContributionsSchema = z
  .object({
    ...contributionFilterShape,
    createdDay: str("Created on this day (date)"),
    createdMonth: str("Created during this month"),
    ids: str("Comma separated list of contribution ids"),
    format: str("Output format: json or rss"),
  })
  .strict();

const refinementsSchema = z
  .object({
    ...contributionFilterShape,
    refinements: str("Comma separated list of refinement names"),
    refinementSize: num("Number of refinement options to return"),
  })
  .strict();

const exportSchema = z
  .object({
    ...contributionFilterShape,
    tagged: bool("Deprecated: tag exported media with metadata"),
    combined: bool("Include a combined file with all contribution text"),
    individual: bool("Include individual text files per contribution"),
    format: str("Media format: none, fullsize, tagged or original"),
    json: bool("Include raw JSON for each contribution"),
  })
  .strict();

const listFormResponsesSchema = z
  .object({ user: userSchema, form: str("Form id"), contribution: str("Contribution id") })
  .strict();

const listFormsSchema = z.object({ ownedBy: z.string().min(1).describe("Owner user id") }).strict();

const listTagsSchema = z
  .object({ ownedBy: ownedBySchema, tagSet: str("Tag set id"), urlWords: urlWordsSchema })
  .strict();

const listTagSetsSchema = z.object({ ownedBy: ownedBySchema, urlWords: urlWordsSchema }).strict();

const listUsersSchema = z
  .object({
    assignment: assignmentSchema,
    country: countrySchema,
    minimumContributions: num("Minimum number of contributions submitted"),
    linkedProfile: str("Restrict to users with a linked profile of this type"),
    ownedBy: ownedBySchema,
    submittedBefore: str("Submitted at least one contribution before this date-time"),
    submittedAfter: str("Submitted at least one contribution after this date-time"),
    username: str("Restrict to the user with this username"),
  })
  .strict();

const previewNotificationSchema = z
  .object({ id: idSchema, message: z.string().min(1).describe("Type of message to preview") })
  .strict();

const linkedProfileSchema = z.object({ id: idSchema, type: typeSchema }).strict();

const mediaSchema = z.object({ data: z.string().min(1).describe("Base64 encoded media file") }).strict();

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

function asBody(value: Record<string, unknown>): JsonObject {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContriblyClient): readonly McpTool[] {
  return [
    {
      name: "artifact_formats",
      description: "List the available artifact formats (GET /artifact-formats).",
      method: "GET",
      path: "/artifact-formats",
      operationId: "artifactFormats",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.artifactFormats()),
    },
    {
      name: "list_assignments",
      description: "List assignments with optional owner, keyword and tag filters (GET /assignments).",
      method: "GET",
      path: "/assignments",
      operationId: "listAssignments",
      inputSchema: listAssignmentsSchema,
      handler: (input) => run(listAssignmentsSchema, input, async (parsed) => client.listAssignments(parsed)),
    },
    {
      name: "create_assignment",
      description: "Create a new assignment from an AssignmentSubmission object (POST /assignments).",
      method: "POST",
      path: "/assignments",
      operationId: "createAssignment",
      inputSchema: bodyInputSchema,
      handler: (input) =>
        run(bodyInputSchema, input, async (parsed) => client.createAssignment(asBody(parsed.body))),
    },
    {
      name: "get_assignment",
      description: "Get a single assignment by id (GET /assignments/{id}).",
      method: "GET",
      path: "/assignments/{id}",
      operationId: "getAssignment",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getAssignment(parsed.id)),
    },
    {
      name: "delete_assignment",
      description: "Delete this assignment and all of its contributions (DELETE /assignments/{id}).",
      method: "DELETE",
      path: "/assignments/{id}",
      operationId: "deleteAssignment",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.deleteAssignment(parsed.id)),
    },
    {
      name: "change_log",
      description: "Recent changes to the Contribly API (GET /change-log).",
      method: "GET",
      path: "/change-log",
      operationId: "changeLog",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.changeLog()),
    },
    {
      name: "contribution_refinement_types",
      description: "List valid contribution refinement types (GET /contribution-refinement-types).",
      method: "GET",
      path: "/contribution-refinement-types",
      operationId: "contributionRefinementTypes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.contributionRefinementTypes()),
    },
    {
      name: "contribution_refinements",
      description: "List contribution refinement options for a contribution query (GET /contribution-refinements).",
      method: "GET",
      path: "/contribution-refinements",
      operationId: "contributionRefinements",
      inputSchema: refinementsSchema,
      handler: (input) => run(refinementsSchema, input, async (parsed) => client.contributionRefinements(parsed)),
    },
    {
      name: "list_contributions",
      description: "Retrieve contributions with rich filtering options (GET /contributions).",
      method: "GET",
      path: "/contributions",
      operationId: "listContributions",
      inputSchema: listContributionsSchema,
      handler: (input) => run(listContributionsSchema, input, async (parsed) => client.listContributions(parsed)),
    },
    {
      name: "create_contribution",
      description: "Create a new contribution (POST /contributions). Requires an OAuth token.",
      method: "POST",
      path: "/contributions",
      operationId: "createContribution",
      inputSchema: bodyInputSchema,
      handler: (input) =>
        run(bodyInputSchema, input, async (parsed) => client.createContribution(asBody(parsed.body))),
    },
    {
      name: "get_contribution",
      description: "Get a single contribution by id (GET /contributions/{id}).",
      method: "GET",
      path: "/contributions/{id}",
      operationId: "getContribution",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getContribution(parsed.id)),
    },
    {
      name: "delete_contribution",
      description: "Delete this contribution (DELETE /contributions/{id}).",
      method: "DELETE",
      path: "/contributions/{id}",
      operationId: "deleteContribution",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.deleteContribution(parsed.id)),
    },
    {
      name: "flag_contribution",
      description: "Raise a flag against this contribution for moderators (POST /contributions/{id}/flag).",
      method: "POST",
      path: "/contributions/{id}/flag",
      operationId: "flagContribution",
      inputSchema: z.object({ id: idSchema, body: jsonSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: jsonSchema }).strict(), input, async (parsed) =>
          client.flagContribution(parsed.id, asBody(parsed.body))
        ),
    },
    {
      name: "like_contribution",
      description: "Mark a contribution as liked, returning the updated like count (POST /contributions/{id}/like).",
      method: "POST",
      path: "/contributions/{id}/like",
      operationId: "likeContribution",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.likeContribution(parsed.id)),
    },
    {
      name: "list_contribution_likes",
      description: "List user ids of users who liked this contribution (GET /contributions/{id}/likes).",
      method: "GET",
      path: "/contributions/{id}/likes",
      operationId: "listContributionLikes",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.listContributionLikes(parsed.id)),
    },
    {
      name: "moderate_contribution",
      description: "Approve or reject a contribution (POST /contributions/{id}/moderate).",
      method: "POST",
      path: "/contributions/{id}/moderate",
      operationId: "moderateContribution",
      inputSchema: z.object({ id: idSchema, body: jsonSchema }).strict(),
      handler: (input) =>
        run(z.object({ id: idSchema, body: jsonSchema }).strict(), input, async (parsed) =>
          client.moderateContribution(parsed.id, asBody(parsed.body))
        ),
    },
    {
      name: "list_credentials",
      description: "List the credentials associated with the authenticated user (GET /credentials).",
      method: "GET",
      path: "/credentials",
      operationId: "listCredentials",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listCredentials()),
    },
    {
      name: "event_types",
      description: "List available notification event types (GET /event-types).",
      method: "GET",
      path: "/event-types",
      operationId: "eventTypes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.eventTypes()),
    },
    {
      name: "export_contributions",
      description: "Begin an export job for the selected contributions (POST /export).",
      method: "POST",
      path: "/export",
      operationId: "exportContributions",
      inputSchema: exportSchema,
      handler: (input) => run(exportSchema, input, async (parsed) => client.exportContributions(parsed)),
    },
    {
      name: "export_summary",
      description: "Preflight summary of an export request (POST /export-summary).",
      method: "POST",
      path: "/export-summary",
      operationId: "exportSummary",
      inputSchema: exportSchema,
      handler: (input) => run(exportSchema, input, async (parsed) => client.exportSummary(parsed)),
    },
    {
      name: "get_export",
      description: "Poll an export job by id (GET /exports/{id}).",
      method: "GET",
      path: "/exports/{id}",
      operationId: "getExport",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getExport(parsed.id)),
    },
    {
      name: "list_form_responses",
      description: "List form responses filtered by user, form or contribution (GET /form-responses).",
      method: "GET",
      path: "/form-responses",
      operationId: "listFormResponses",
      inputSchema: listFormResponsesSchema,
      handler: (input) => run(listFormResponsesSchema, input, async (parsed) => client.listFormResponses(parsed)),
    },
    {
      name: "submit_form_response",
      description: "Submit a response to a form (POST /form-responses).",
      method: "POST",
      path: "/form-responses",
      operationId: "submitFormResponse",
      inputSchema: bodyInputSchema,
      handler: (input) =>
        run(bodyInputSchema, input, async (parsed) => client.submitFormResponse(asBody(parsed.body))),
    },
    {
      name: "get_form_response",
      description: "Get a single form response by id (GET /form-responses/{id}).",
      method: "GET",
      path: "/form-responses/{id}",
      operationId: "getFormResponse",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getFormResponse(parsed.id)),
    },
    {
      name: "list_forms",
      description: "List forms owned by a user (GET /forms).",
      method: "GET",
      path: "/forms",
      operationId: "listForms",
      inputSchema: listFormsSchema,
      handler: (input) => run(listFormsSchema, input, async (parsed) => client.listForms(parsed.ownedBy)),
    },
    {
      name: "create_form",
      description: "Create a form from a FormSubmission object (POST /forms).",
      method: "POST",
      path: "/forms",
      operationId: "createForm",
      inputSchema: bodyInputSchema,
      handler: (input) => run(bodyInputSchema, input, async (parsed) => client.createForm(asBody(parsed.body))),
    },
    {
      name: "get_form",
      description: "Get a single form by id (GET /forms/{id}).",
      method: "GET",
      path: "/forms/{id}",
      operationId: "getForm",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getForm(parsed.id)),
    },
    {
      name: "delete_form",
      description: "Delete this form and all of its responses (DELETE /forms/{id}).",
      method: "DELETE",
      path: "/forms/{id}",
      operationId: "deleteForm",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.deleteForm(parsed.id)),
    },
    {
      name: "submit_media",
      description: "Submit a new media file as base64 encoded content (POST /media).",
      method: "POST",
      path: "/media",
      operationId: "submitMedia",
      inputSchema: mediaSchema,
      handler: (input) => run(mediaSchema, input, async (parsed) => client.submitMedia(parsed.data)),
    },
    {
      name: "preview_notification",
      description: "Preview a notification for a contribution (GET /notifications/contributions/{id}/preview).",
      method: "GET",
      path: "/notifications/contributions/{id}/preview",
      operationId: "previewNotification",
      inputSchema: previewNotificationSchema,
      handler: (input) =>
        run(previewNotificationSchema, input, async (parsed) =>
          client.previewNotification(parsed.id, parsed.message)
        ),
    },
    {
      name: "list_scopes",
      description: "List available token scopes (GET /scopes).",
      method: "GET",
      path: "/scopes",
      operationId: "listScopes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listScopes()),
    },
    {
      name: "subscription_types",
      description: "List available subscription types (GET /subscription-types).",
      method: "GET",
      path: "/subscription-types",
      operationId: "subscriptionTypes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.subscriptionTypes()),
    },
    {
      name: "list_subscriptions",
      description: "List subscriptions for the authorised user (GET /subscriptions).",
      method: "GET",
      path: "/subscriptions",
      operationId: "listSubscriptions",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listSubscriptions()),
    },
    {
      name: "delete_subscription",
      description: "Delete a subscription by id (DELETE /subscriptions/{id}).",
      method: "DELETE",
      path: "/subscriptions/{id}",
      operationId: "deleteSubscription",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.deleteSubscription(parsed.id)),
    },
    {
      name: "list_tags",
      description: "Retrieve tags filtered by owner, tag set or urlWords (GET /tags).",
      method: "GET",
      path: "/tags",
      operationId: "listTags",
      inputSchema: listTagsSchema,
      handler: (input) => run(listTagsSchema, input, async (parsed) => client.listTags(parsed)),
    },
    {
      name: "create_tag",
      description: "Create a new tag from a TagSubmission object (POST /tags).",
      method: "POST",
      path: "/tags",
      operationId: "createTag",
      inputSchema: bodyInputSchema,
      handler: (input) => run(bodyInputSchema, input, async (parsed) => client.createTag(asBody(parsed.body))),
    },
    {
      name: "get_tag",
      description: "Retrieve a single tag by id (GET /tags/{id}).",
      method: "GET",
      path: "/tags/{id}",
      operationId: "getTag",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getTag(parsed.id)),
    },
    {
      name: "list_tag_sets",
      description: "Retrieve tag sets filtered by owner or urlWords (GET /tagsets).",
      method: "GET",
      path: "/tagsets",
      operationId: "listTagSets",
      inputSchema: listTagSetsSchema,
      handler: (input) => run(listTagSetsSchema, input, async (parsed) => client.listTagSets(parsed)),
    },
    {
      name: "create_tag_set",
      description: "Create a new tag set from a TagSetSubmission object (POST /tagsets).",
      method: "POST",
      path: "/tagsets",
      operationId: "createTagSet",
      inputSchema: bodyInputSchema,
      handler: (input) => run(bodyInputSchema, input, async (parsed) => client.createTagSet(asBody(parsed.body))),
    },
    {
      name: "get_tag_set",
      description: "Retrieve a single tag set by id (GET /tagsets/{id}).",
      method: "GET",
      path: "/tagsets/{id}",
      operationId: "getTagSet",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getTagSet(parsed.id)),
    },
    {
      name: "list_users",
      description: "List users with contribution, country and profile filters (GET /users).",
      method: "GET",
      path: "/users",
      operationId: "listUsers",
      inputSchema: listUsersSchema,
      handler: (input) => run(listUsersSchema, input, async (parsed) => client.listUsers(parsed)),
    },
    {
      name: "get_user",
      description: "Retrieve a single user by id (GET /users/{id}).",
      method: "GET",
      path: "/users/{id}",
      operationId: "getUser",
      inputSchema: idInputSchema,
      handler: (input) => run(idInputSchema, input, async (parsed) => client.getUser(parsed.id)),
    },
    {
      name: "get_user_linked_profile",
      description: "Retrieve a users linked profile by type (GET /users/{id}/linked/{type}).",
      method: "GET",
      path: "/users/{id}/linked/{type}",
      operationId: "getUserLinkedProfile",
      inputSchema: linkedProfileSchema,
      handler: (input) =>
        run(linkedProfileSchema, input, async (parsed) => client.getUserLinkedProfile(parsed.id, parsed.type)),
    },
    {
      name: "verify",
      description: "Verify the token and return the authority of the owning user (POST /verify).",
      method: "POST",
      path: "/verify",
      operationId: "verify",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.verify()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContriblyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContriblyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContriblyClient());
