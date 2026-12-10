import { z } from "zod";
import { ApiError, FlatClient, SDK_ENDPOINTS, type EndpointSpec, type QueryParams } from "./client";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Flat API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-flat.io-2.13.0-openapi";
const SERVER_VERSION = "2.13.0";

/** Identifier accepted by a `{placeholder}` of an operation path. */
const resourceId = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a plain identifier without slashes")
  .describe("Unique identifier of the resource");

const scoreId = resourceId.describe("Score identifier, or `drive-<fileId>` for Google Drive files");
const collectionId = resourceId.describe("Collection identifier, or `root`, `sharedWithMe` or `trash`");
const userId = resourceId.describe("User identifier, or `me` for the authenticated user");

const sharingKey = z
  .string()
  .describe("Sharing key required for `privateLink` documents when not a collaborator");
const direction = z.enum(["asc", "desc"]).describe("Sort direction");
const limit = z.number().int().min(1).max(1000).describe("Maximum number of objects returned");
const next = z.string().describe("Cursor for the next page");
const previous = z.string().describe("Cursor for the previous page");
const sortDirection = z.enum(["asc", "desc"]).describe("Sort direction");

const roleFilter = z.array(z.enum(["user", "teacher", "admin"])).describe("Filter users by role");
const groupFilter = z.array(z.string()).describe("Filter users by group");

const scoreContext = z
  .object({
    measureUuids: z.array(z.string()),
    partUuid: z.string(),
    staffUuid: z.string().optional(),
    staffIdx: z.number().optional(),
    startDpq: z.number(),
    startTimePos: z.number(),
    stopDpq: z.number(),
    stopTimePos: z.number(),
  })
  .strict();

const synchronizationPoint = z
  .object({
    time: z.number().describe("Time in seconds"),
    type: z.enum(["measure", "end"]),
    measureUuid: z.string().optional(),
  })
  .strict();

const attachmentCreation = z
  .object({
    score: z.string().optional(),
    url: z.string().optional(),
    type: z.enum(["flat", "link", "googleDrive", "worksheet"]).optional(),
    sharingMode: z.enum(["read", "write", "copy", "performance"]).optional(),
    googleDriveFileId: z.string().optional(),
    worksheet: z.string().optional(),
    lockScoreTemplate: z.boolean().optional(),
  })
  .strict();

/** Reusable JSON body schemas for the documented request bodies. */
const scoreCreation = z
  .object({
    privacy: z
      .enum(["public", "private", "organizationPublic", "privateLink"])
      .describe("Privacy of the new score"),
    title: z.string().optional().describe("Title of the new score"),
    data: z
      .string()
      .optional()
      .describe("MusicXML, MIDI or Flat JSON payload, possibly base64 encoded"),
    dataEncoding: z.enum(["base64"]).optional().describe("Encoding of `data`"),
    filename: z.string().optional().describe("Original filename when importing"),
    collection: z.string().optional().describe("Collection receiving the score"),
    googleDriveFolder: z.string().optional().describe("Google Drive folder identifier"),
    source: z
      .object({ googleDrive: z.string().optional() })
      .strict()
      .optional()
      .describe("Source of the imported file"),
  })
  .strict();

const scoreModification = z
  .object({
    title: z.string().optional(),
    subtitle: z.string().optional(),
    composer: z.string().optional(),
    arranger: z.string().optional(),
    lyricist: z.string().optional(),
    description: z.string().max(2000).optional(),
    privacy: z.enum(["public", "private", "organizationPublic", "privateLink"]).optional(),
    license: z
      .enum([
        "copyright",
        "cc0",
        "cc-by",
        "cc-by-sa",
        "cc-by-nd",
        "cc-by-nc",
        "cc-by-nc-sa",
        "cc-by-nc-nd",
      ])
      .optional(),
    licenseText: z.string().optional(),
    sharingKey: z.string().optional(),
    tags: z.array(z.string()).optional(),
    creationType: z.enum(["original", "arrangement", "other"]).optional(),
  })
  .strict();

const scoreCommentCreation = z
  .object({
    comment: z.string().min(1).describe("Comment text, mentions use `@[id:username]`"),
    rawComment: z.string().optional().describe("Raw comment without mentions"),
    mentions: z.array(z.string()).optional().describe("Mentioned user identifiers"),
    replyTo: z.string().optional().describe("Parent comment identifier"),
    revision: z.string().optional().describe("Revision identifier, or `last`"),
    context: scoreContext.optional().describe("Inline comment location"),
  })
  .strict();

const scoreCommentUpdate = z
  .object({
    comment: z.string().min(1).max(10000).optional(),
    rawComment: z.string().min(1).max(10000).optional(),
    revision: z.string().optional(),
    context: scoreContext.optional(),
  })
  .strict();

const revisionCreation = z
  .object({
    data: z.string().describe("MusicXML, MIDI or Flat JSON payload"),
    dataEncoding: z.enum(["base64"]).optional(),
    description: z.string().optional(),
    autosave: z.boolean().optional(),
  })
  .strict();

const trackCreation = z
  .object({
    url: z.string().optional().describe("URL of the audio or video track"),
    title: z.string().optional(),
    default: z.boolean().optional(),
    state: z.enum(["draft", "completed", "deleted"]).optional(),
    synchronizationPoints: z.array(synchronizationPoint).optional(),
  })
  .strict();

const trackUpdate = z
  .object({
    title: z.string().optional(),
    default: z.boolean().optional(),
    state: z.enum(["draft", "completed", "deleted"]).optional(),
    synchronizationPoints: z.array(synchronizationPoint).optional(),
  })
  .strict();

const collaboratorCreation = z
  .object({
    user: z.string().optional().describe("Flat user identifier"),
    userEmail: z.string().optional().describe("Email of an invited user"),
    group: z.string().optional().describe("Flat group identifier"),
    userToken: z.string().optional().describe("Invitation token"),
    aclRead: z.boolean().optional(),
    aclWrite: z.boolean().optional(),
    aclAdmin: z.boolean().optional(),
  })
  .strict();

const submissionUpdate = z
  .object({
    attachments: z.array(attachmentCreation).optional(),
    submit: z.boolean().optional(),
    return: z.boolean().optional(),
    draftGrade: z.number().min(0).max(100).nullable().optional(),
    grade: z.number().min(0).max(100).nullable().optional(),
  })
  .strict();

/** One MCP tool declaration before it is bound to the SDK client. */
interface ToolSpec {
  readonly operationId: string;
  readonly summary: string;
  readonly query?: z.ZodTypeAny;
  readonly body?: z.ZodTypeAny;
  readonly pathParams?: Readonly<Record<string, z.ZodTypeAny>>;
}

const q = (shape: z.ZodRawShape): z.ZodTypeAny => z.object(shape).strict();

const TOOL_SPECS: readonly ToolSpec[] = [
  {
    operationId: "listClasses",
    summary: "List the classes available for the current user",
    query: q({ state: z.enum(["active", "inactive", "archived"]).optional() }),
  },
  {
    operationId: "createClass",
    summary: "Create a new class in the organization",
    body: z
      .object({ name: z.string().max(255), section: z.string().max(255).optional() })
      .strict()
      .describe("Details of the new class"),
  },
  { operationId: "enrollClass", summary: "Join a class using an enrollment code" },
  { operationId: "getClass", summary: "Get the details of a single class" },
  {
    operationId: "updateClass",
    summary: "Update the meta information of a class",
    body: z
      .object({ name: z.string().max(255).optional(), section: z.string().max(255).optional() })
      .strict()
      .describe("Details to update"),
  },
  { operationId: "activateClass", summary: "Mark the class as active" },
  { operationId: "unarchiveClass", summary: "Unarchive the class" },
  { operationId: "archiveClass", summary: "Archive the class" },
  { operationId: "listAssignments", summary: "List the assignments of a class" },
  {
    operationId: "createAssignment",
    summary: "Create and post a new assignment to a class",
    body: z
      .object({
        title: z.string().optional(),
        description: z.string().optional(),
        dueDate: z.string().optional(),
        scheduledDate: z.string().optional(),
        maxPoints: z.number().min(0).max(100).nullable().optional(),
        state: z.enum(["draft", "active"]).optional(),
        type: z
          .enum(["none", "newScore", "scoreTemplate", "sharedWriting", "worksheet", "performance"])
          .optional(),
        assignedStudents: z.array(z.string()).optional(),
        assigneeMode: z.enum(["everyone", "selected"]).optional(),
      })
      .strict()
      .describe("Assignment creation details"),
  },
  { operationId: "unarchiveAssignment", summary: "Mark the assignment as active" },
  { operationId: "archiveAssignment", summary: "Archive the assignment" },
  {
    operationId: "copyAssignment",
    summary: "Copy an assignment to another class",
    body: z
      .object({
        classroom: z.string().optional().describe("Destination classroom"),
        assignment: z.string().optional().describe("Optional destination draft assignment"),
        scheduledDate: z.string().optional(),
      })
      .strict(),
  },
  { operationId: "getSubmissions", summary: "List the students' submissions of an assignment" },
  {
    operationId: "createSubmission",
    summary: "Create or submit the work of a student for an assignment",
    body: submissionUpdate,
  },
  {
    operationId: "exportSubmissionsReviewsAsCsv",
    summary: "Export the submissions grades of an assignment as CSV",
  },
  {
    operationId: "exportSubmissionsReviewsAsExcel",
    summary: "Export the submissions grades of an assignment as Excel",
  },
  {
    operationId: "deleteSubmission",
    summary: "Delete a submission so the student can start over",
  },
  { operationId: "getSubmission", summary: "Get a student submission" },
  {
    operationId: "editSubmission",
    summary: "Update a submission and give feedback as a teacher",
    body: submissionUpdate,
  },
  { operationId: "getSubmissionComments", summary: "List the feedback comments of a submission" },
  {
    operationId: "postSubmissionComment",
    summary: "Add a feedback comment to a submission",
    body: z.object({ comment: z.string().min(1).describe("The comment text") }).strict(),
  },
  {
    operationId: "deleteSubmissionComment",
    summary: "Delete a feedback comment of a submission",
  },
  {
    operationId: "updateSubmissionComment",
    summary: "Update a feedback comment of a submission",
    body: z.object({ comment: z.string().min(1) }).strict(),
  },
  {
    operationId: "getSubmissionHistory",
    summary: "Get the state and grade history of a submission",
  },
  {
    operationId: "listClassStudentSubmissions",
    summary: "List all the assignment submissions sent by a student of a class",
  },
  { operationId: "deleteClassUser", summary: "Remove a user from the class, or leave it" },
  { operationId: "addClassUser", summary: "Enroll a Flat user into the class" },
  {
    operationId: "listCollections",
    summary: "List the collections contained in a parent collection",
    query: q({
      parent: z.string().optional(),
      sort: z.enum(["creationDate", "title"]).optional(),
      direction: direction.optional(),
      limit: limit.optional(),
      next: next.optional(),
      previous: previous.optional(),
    }),
  },
  {
    operationId: "createCollection",
    summary: "Create a new collection in the root collection",
    body: z
      .object({ title: z.string().min(1).max(300), privacy: z.enum(["private"]) })
      .strict()
      .describe("Collection to create"),
  },
  { operationId: "deleteCollection", summary: "Schedule the deletion of a collection" },
  {
    operationId: "getCollection",
    summary: "Get the details of a collection",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "editCollection",
    summary: "Update a collection's metadata",
    body: z
      .object({
        title: z.string().min(1).max(300).optional(),
        privacy: z.enum(["private"]).optional(),
      })
      .strict(),
  },
  {
    operationId: "listCollectionScores",
    summary: "List the scores contained in a collection",
    query: q({
      sort: z.enum(["creationDate", "modificationDate", "title"]).optional(),
      direction: direction.optional(),
      limit: limit.optional(),
      next: next.optional(),
      previous: previous.optional(),
      sharingKey: sharingKey.optional(),
    }),
  },
  {
    operationId: "deleteScoreFromCollection",
    summary: "Remove a score from a collection without deleting it",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "addScoreToCollection",
    summary: "Add a score to a collection",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  { operationId: "untrashCollection", summary: "Restore a collection from the trash" },
  { operationId: "getGroupDetails", summary: "Get information about a group" },
  {
    operationId: "getGroupScores",
    summary: "List the scores shared with a group",
    query: q({ parent: z.string().optional() }),
  },
  {
    operationId: "listGroupUsers",
    summary: "List the users member of a group",
    query: q({ source: z.enum(["googleClassroom", "microsoftGraph", "clever"]).optional() }),
  },
  {
    operationId: "getAuthenticatedUser",
    summary: "Get the profile of the authenticated user",
    query: q({ onlyId: z.boolean().optional() }),
  },
  {
    operationId: "listOrganizationInvitations",
    summary: "List the invitations to join the organization",
    query: q({
      role: z.enum(["user", "teacher", "admin"]).optional(),
      limit: limit.optional(),
      next: next.optional(),
      previous: previous.optional(),
    }),
  },
  {
    operationId: "createOrganizationInvitation",
    summary: "Invite a teacher or an admin to join the organization",
    body: z
      .object({
        email: z.string().email().optional(),
        organizationRole: z.enum(["admin", "billing", "teacher", "user"]).optional(),
      })
      .strict(),
  },
  { operationId: "removeOrganizationInvitation", summary: "Remove an organization invitation" },
  { operationId: "listLtiCredentials", summary: "List the LTI 1.x credentials of the organization" },
  {
    operationId: "createLtiCredentials",
    summary: "Create a new couple of LTI 1.x credentials",
    body: z
      .object({
        name: z.string().max(300),
        lms: z.enum([
          "canvas",
          "moodle",
          "schoology",
          "blackboard",
          "desire2learn",
          "sakai",
          "schoolbox",
          "other",
        ]),
      })
      .strict(),
  },
  { operationId: "revokeLtiCredentials", summary: "Revoke a couple of LTI 1.x credentials" },
  {
    operationId: "listOrganizationUsers",
    summary: "List the users of the organization",
    query: q({
      sort: z
        .array(z.enum(["firstname", "lastname", "lastActivityDate", "licenseExpirationDate"]))
        .optional(),
      direction: sortDirection.optional(),
      next: next.optional(),
      previous: previous.optional(),
      role: roleFilter.optional(),
      q: z.string().optional(),
      group: groupFilter.optional(),
      noActiveLicense: z.boolean().optional(),
      licenseExpirationDate: z.array(z.string()).optional(),
      onlyIds: z.boolean().optional(),
      limit: limit.optional(),
    }),
  },
  {
    operationId: "createOrganizationUser",
    summary: "Create a new user account in the organization",
    body: z
      .object({
        username: z.string().min(1).max(30),
        password: z.string().min(6).max(1000),
        email: z.string().email().optional(),
        firstname: z.string().max(60).optional(),
        lastname: z.string().max(60).optional(),
        locale: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "countOrgaUsers",
    summary: "Count the organization users matching the filters",
    query: q({
      role: roleFilter.optional(),
      q: z.string().optional(),
      group: groupFilter.optional(),
      noActiveLicense: z.boolean().optional(),
    }),
  },
  {
    operationId: "removeOrganizationUser",
    summary: "Remove an account from the organization",
    query: q({ convertToIndividual: z.boolean().optional() }),
  },
  {
    operationId: "updateOrganizationUser",
    summary: "Update the account information of an organization user",
    body: z
      .object({
        username: z.string().min(1).max(30).optional(),
        password: z.string().min(6).max(1000).optional(),
        email: z.string().email().optional(),
        firstname: z.string().max(60).optional(),
        lastname: z.string().max(60).optional(),
        organizationRole: z.enum(["admin", "billing", "teacher", "user"]).optional(),
      })
      .strict(),
  },
  { operationId: "createScore", summary: "Create a new music score", body: scoreCreation },
  {
    operationId: "deleteScore",
    summary: "Delete, trash or unshare a score",
    query: q({ now: z.boolean().optional() }),
  },
  {
    operationId: "getScore",
    summary: "Get a score's metadata",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  { operationId: "editScore", summary: "Edit a score's metadata", body: scoreModification },
  {
    operationId: "getScoreCollaborators",
    summary: "List the collaborators of a score",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "addScoreCollaborator",
    summary: "Add, invite or update a collaborator of a score",
    body: collaboratorCreation,
  },
  { operationId: "removeScoreCollaborator", summary: "Remove a collaborator from a score" },
  {
    operationId: "getScoreCollaborator",
    summary: "Get the information of a score collaborator",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "getScoreComments",
    summary: "List the comments of a score",
    query: q({
      type: z.enum(["document", "inline"]).optional(),
      sort: z.enum(["date"]).optional(),
      direction: direction.optional(),
    }),
  },
  {
    operationId: "postScoreComment",
    summary: "Post a document or inline comment on a score",
    body: scoreCommentCreation,
  },
  { operationId: "deleteScoreComment", summary: "Delete a comment of a score" },
  {
    operationId: "updateScoreComment",
    summary: "Update an existing comment of a score",
    body: scoreCommentUpdate,
  },
  { operationId: "markScoreCommentUnresolved", summary: "Mark a comment as unresolved" },
  { operationId: "markScoreCommentResolved", summary: "Mark a comment as resolved" },
  {
    operationId: "forkScore",
    summary: "Fork a score into a new private copy",
    query: q({ sharingKey: sharingKey.optional() }),
    body: z.object({ collection: z.string().optional() }).strict(),
  },
  {
    operationId: "getScoreRevisions",
    summary: "List the revisions of a score",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "createScoreRevision",
    summary: "Create a new revision of a score",
    body: revisionCreation,
  },
  {
    operationId: "getScoreRevision",
    summary: "Get the metadata of a score revision",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "getScoreRevisionData",
    summary: "Download the file of a score revision in a given format",
    query: q({
      sharingKey: sharingKey.optional(),
      parts: z.string().optional(),
      onlyCached: z.boolean().optional(),
      url: z.boolean().optional(),
    }),
    pathParams: {
      format: z
        .enum(["json", "mxl", "xml", "mp3", "wav", "midi", "thumbnail.png", "synchronizationPoints"])
        .describe("Export format"),
      revision: z.string().describe("Revision identifier, or `last`"),
    },
  },
  { operationId: "getScoreSubmissions", summary: "List the submissions related to a score" },
  {
    operationId: "listScoreTracks",
    summary: "List the audio or video tracks linked to a score",
    query: q({
      sharingKey: sharingKey.optional(),
      assignment: z.string().optional(),
      listAutoTrack: z.boolean().optional(),
    }),
  },
  {
    operationId: "addScoreTrack",
    summary: "Add a new video or audio track to a score",
    body: trackCreation,
  },
  { operationId: "deleteScoreTrack", summary: "Remove a track linked to a score" },
  {
    operationId: "getScoreTrack",
    summary: "Retrieve the details of a track linked to a score",
    query: q({ sharingKey: sharingKey.optional() }),
  },
  {
    operationId: "updateScoreTrack",
    summary: "Update a track linked to a score",
    body: trackUpdate,
  },
  { operationId: "untrashScore", summary: "Restore a score from the trash" },
  { operationId: "getUser", summary: "Get the public profile of a user" },
  {
    operationId: "gerUserLikes",
    summary: "List the scores liked by a user",
    query: q({ ids: z.boolean().optional() }),
  },
  {
    operationId: "getUserScores",
    summary: "List the public scores owned by a user",
    query: q({ parent: z.string().optional() }),
  },
];

const PATH_PARAM = /\{([^}]+)\}/g;

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function defaultPathSchema(name: string): z.ZodTypeAny {
  if (name === "score") {
    return scoreId;
  }
  if (name === "collection") {
    return collectionId;
  }
  if (name === "user") {
    return userId;
  }
  return resourceId;
}

function endpointFor(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`No OpenAPI operation named ${operationId}`);
  }
  return found;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const details = error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${details}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  const data = { ...(parsed.data as Record<string, unknown>) };
  try {
    return textResult(await execute(data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool bound to a specific SDK client. */
function buildTool(client: FlatClient, spec: ToolSpec): McpTool {
  const endpoint = endpointFor(spec.operationId);
  const params = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of params) {
    shape[name] = spec.pathParams?.[name] ?? defaultPathSchema(name);
  }
  if (spec.query) {
    shape.query = spec.query.optional().describe("Query string parameters");
  }
  if (spec.body) {
    shape.body = spec.body.optional().describe("JSON request body");
  }
  const schema = z.object(shape).strict();

  return {
    name: snakeCase(spec.operationId),
    description: `${spec.summary} (${endpoint.method} ${endpoint.path}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const pathParams: Record<string, string> = {};
        for (const name of params) {
          pathParams[name] = String(parsed[name]);
        }
        const query = parsed.query as QueryParams | undefined;
        return client.call(spec.operationId, { path: pathParams, query, body: parsed.body });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FlatClient): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => buildTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FlatClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FlatClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FlatClient());
