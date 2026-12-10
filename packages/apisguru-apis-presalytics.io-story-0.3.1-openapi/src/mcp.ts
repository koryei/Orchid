import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Event,
  type JsonObject,
  type JsonValue,
  type Message,
  type PermissionType,
  type Session,
  type Status,
  type Story,
  type StoryCollaborator,
  type View,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Presalytics Story API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-presalytics.io-story-0.3.1-openapi";
const SERVER_VERSION = "0.3.1";

/** Convert a validated handler value into an MCP text result. */
function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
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

async function runTool<Schema extends z.ZodTypeAny, Out>(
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

/** Decode a base64 string into a Blob without Node-only APIs. */
function blobFromBase64(data: string, type?: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], type === undefined ? undefined : { type });
}

const idField = z.string().min(1).describe("Story id (uuid)");
const userIdField = z.string().min(1).describe("Presalytics user id (uuid) of the collaborator");
const bool = (description: string) => z.boolean().optional().describe(description);

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    {
      name: "story_get",
      description: "List the stories belonging to the user identified by the access token (GET /).",
      method: "GET",
      path: "/",
      operationId: "story_get",
      inputSchema: z
        .object({
          include_relationships: bool("Include child relationships in the returned objects"),
          include_outline: bool("Include the story outline (defaults to true server-side)"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              include_relationships: z.boolean().optional(),
              include_outline: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Story[]> =>
            client.getStories({ include_relationships: parsed.include_relationships, include_outline: parsed.include_outline })
        ),
    },
    {
      name: "story_post",
      description: "Upload a new story from a story outline JSON object (POST /).",
      method: "POST",
      path: "/",
      operationId: "story_post",
      inputSchema: z
        .object({
          outline: z.string().optional().describe("Stringified story outline"),
          include_outline: bool("Include the story outline in the response"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z.object({ outline: z.string().optional(), include_outline: z.boolean().optional() }).strict(),
          input,
          async (parsed): Promise<Story> =>
            client.createStory(
              parsed.outline === undefined ? {} : { outline: parsed.outline },
              { include_outline: parsed.include_outline }
            )
        ),
    },
    {
      name: "cache_post",
      description: "Cache an html subdocument for retrieval by the browser via a one-time nonce (POST /cache).",
      method: "POST",
      path: "/cache",
      operationId: "cache_post",
      inputSchema: z
        .object({
          current_user_id: z.string().min(1).optional().describe("User id (uuid) owning the cache entry"),
          nonce: z.string().min(1).optional().describe("One-time token (uuid) for retrieval"),
          subdocument: z.string().optional().describe("Html subdocument to cache"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({ current_user_id: z.string().optional(), nonce: z.string().optional(), subdocument: z.string().optional() })
            .strict(),
          input,
          async (parsed): Promise<void> => client.cacheSubdocument(parsed)
        ),
    },
    {
      name: "cache_nonce_get",
      description: "Retrieve a cached html subdocument via its nonce token (GET /cache/{nonce}).",
      method: "GET",
      path: "/cache/{nonce}",
      operationId: "cache_nonce_get",
      inputSchema: z.object({ nonce: z.string().min(1).describe("One-time token (uuid)") }).strict(),
      handler: (input) =>
        runTool(z.object({ nonce: z.string().min(1) }).strict(), input, async (parsed): Promise<string> =>
          client.getCachedSubdocument(parsed.nonce)
        ),
    },
    {
      name: "collaborators_post",
      description: "Bulk update collaborator metadata across stories (admin only) (POST /collaborators).",
      method: "POST",
      path: "/collaborators",
      operationId: "collaborators_post",
      inputSchema: z
        .object({
          active: z.boolean().optional().describe("New active state for the collaborator"),
          lead_id: z.number().int().optional().describe("Lead id of the collaborator"),
          user_id: z.string().min(1).optional().describe("User id (uuid) of the collaborator"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z.object({ active: z.boolean().optional(), lead_id: z.number().int().optional(), user_id: z.string().optional() }).strict(),
          input,
          async (parsed): Promise<PermissionType[]> => client.bulkUpdateCollaborators(parsed)
        ),
    },
    {
      name: "get_environment",
      description: "Fetch rendering metadata for client-side scripts (GET /environment/).",
      method: "GET",
      path: "/environment/",
      operationId: "get_environment",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        runTool(z.object({}).strict(), input, async (): Promise<JsonObject> => client.getEnvironment()),
    },
    {
      name: "story_post_file",
      description: "Upload a new story from a base64 encoded Open Office Xml file (POST /file).",
      method: "POST",
      path: "/file",
      operationId: "story_post_file",
      inputSchema: z
        .object({
          file_base64: z.string().min(1).describe("Base64 encoded pptx/xlsx document"),
          mimetype: z.string().optional().describe("MIME type of the uploaded document"),
          include_outline: bool("Include the story outline in the response"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({ file_base64: z.string().min(1), mimetype: z.string().optional(), include_outline: z.boolean().optional() })
            .strict(),
          input,
          async (parsed): Promise<Story> =>
            client.uploadStoryFile(blobFromBase64(parsed.file_base64, parsed.mimetype), {
              include_outline: parsed.include_outline,
            })
        ),
    },
    {
      name: "story_post_file_json",
      description: "Upload a new story from a JSON base64 file object (POST /file/json).",
      method: "POST",
      path: "/file/json",
      operationId: "story_post_file_json",
      inputSchema: z
        .object({
          file: z.string().min(1).describe("Base64 encoded file contents"),
          file_name: z.string().optional().describe("Original file name"),
          mimetype: z.string().optional().describe("MIME type of the file"),
          content_length: z.number().int().optional().describe("Byte length of the decoded file"),
          include_outline: bool("Include the story outline in the response"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              file: z.string().min(1),
              file_name: z.string().optional(),
              mimetype: z.string().optional(),
              content_length: z.number().int().optional(),
              include_outline: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Story> =>
            client.uploadStoryFileJson(
              {
                file: parsed.file,
                file_name: parsed.file_name,
                mimetype: parsed.mimetype,
                content_length: parsed.content_length,
              },
              { include_outline: parsed.include_outline }
            )
        ),
    },
    {
      name: "spec_no_tags",
      description: "Return this OpenAPI specification with tags stripped for codegen (GET /no_tags_spec).",
      method: "GET",
      path: "/no_tags_spec",
      operationId: "spec_no_tags",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        runTool(z.object({}).strict(), input, async (): Promise<JsonValue> => client.getSpecNoTags()),
    },
    {
      name: "story_outline_schema",
      description: "Fetch the JSON schema used to validate story outlines (GET /outline-schema/{schema_version}/story-outline.json).",
      method: "GET",
      path: "/outline-schema/{schema_version}/story-outline.json",
      operationId: "story_outline_schema",
      inputSchema: z.object({ schema_version: z.string().min(1).describe("Semantic version, e.g. 0.3.1") }).strict(),
      handler: (input) =>
        runTool(z.object({ schema_version: z.string().min(1) }).strict(), input, async (parsed): Promise<JsonValue> =>
          client.getStoryOutlineSchema(parsed.schema_version)
        ),
    },
    {
      name: "story_permission_types_get",
      description: "List all possible user permission types (GET /permission_types).",
      method: "GET",
      path: "/permission_types",
      operationId: "story_permission_types_get",
      inputSchema: z.object({}).strict(),
      handler: (input) =>
        runTool(z.object({}).strict(), input, async (): Promise<PermissionType[]> => client.getPermissionTypes()),
    },
    {
      name: "session_id_delete",
      description: "Remove a viewing session and its dependent data (DELETE /sessions/{session_id}).",
      method: "DELETE",
      path: "/sessions/{session_id}",
      operationId: "session_id_delete",
      inputSchema: z.object({ session_id: z.string().min(1).describe("Session id (uuid)") }).strict(),
      handler: (input) =>
        runTool(z.object({ session_id: z.string().min(1) }).strict(), input, async (parsed): Promise<void> =>
          client.deleteSession(parsed.session_id)
        ),
    },
    {
      name: "session_id_get",
      description: "Get metadata for a viewing session (GET /sessions/{session_id}).",
      method: "GET",
      path: "/sessions/{session_id}",
      operationId: "session_id_get",
      inputSchema: z
        .object({
          session_id: z.string().min(1).describe("Session id (uuid)"),
          include_relationships: bool("Include child relationships"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z.object({ session_id: z.string().min(1), include_relationships: z.boolean().optional() }).strict(),
          input,
          async (parsed): Promise<Session> =>
            client.getSession(parsed.session_id, { include_relationships: parsed.include_relationships })
        ),
    },
    {
      name: "sessions_id_views_get",
      description: "List all views recorded in a session (GET /sessions/{session_id}/views).",
      method: "GET",
      path: "/sessions/{session_id}/views",
      operationId: "sessions_id_views_get",
      inputSchema: z.object({ session_id: z.string().min(1).describe("Session id (uuid)") }).strict(),
      handler: (input) =>
        runTool(z.object({ session_id: z.string().min(1) }).strict(), input, async (parsed): Promise<View[]> =>
          client.getSessionViews(parsed.session_id)
        ),
    },
    {
      name: "sessions_id_views_post",
      description: "Create a page view object for a viewing session (POST /sessions/{session_id}/views).",
      method: "POST",
      path: "/sessions/{session_id}/views",
      operationId: "sessions_id_views_post",
      inputSchema: z
        .object({
          session_id: z.string().min(1).describe("Session id (uuid)"),
          pageNumber: z.number().int().describe("Story outline page number that was viewed"),
          startTime: z.string().min(1).describe("ISO date-time when the view started"),
          endTime: z.string().min(1).describe("ISO date-time when the view ended"),
          activeMSecs: z.number().int().optional().describe("Active milliseconds in the view"),
          additional: z.string().optional().describe("Additional view metadata"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              session_id: z.string().min(1),
              pageNumber: z.number().int(),
              startTime: z.string().min(1),
              endTime: z.string().min(1),
              activeMSecs: z.number().int().optional(),
              additional: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<View> =>
            client.createSessionView(parsed.session_id, {
              pageNumber: parsed.pageNumber,
              startTime: parsed.startTime,
              endTime: parsed.endTime,
              activeMSecs: parsed.activeMSecs,
              additional: parsed.additional,
            })
        ),
    },
    {
      name: "views_id_delete",
      description: "Remove a page view and its dependent data (DELETE /views/{view_id}).",
      method: "DELETE",
      path: "/views/{view_id}",
      operationId: "views_id_delete",
      inputSchema: z.object({ view_id: z.string().min(1).describe("View id (uuid)") }).strict(),
      handler: (input) =>
        runTool(z.object({ view_id: z.string().min(1) }).strict(), input, async (parsed): Promise<void> =>
          client.deleteView(parsed.view_id)
        ),
    },
    {
      name: "views_id_get",
      description: "Get page view metadata (GET /views/{view_id}).",
      method: "GET",
      path: "/views/{view_id}",
      operationId: "views_id_get",
      inputSchema: z.object({ view_id: z.string().min(1).describe("View id (uuid)") }).strict(),
      handler: (input) =>
        runTool(z.object({ view_id: z.string().min(1) }).strict(), input, async (parsed): Promise<View> =>
          client.getView(parsed.view_id)
        ),
    },
    {
      name: "story_id_delete",
      description: "Remove a story and its dependent data (DELETE /{id}).",
      method: "DELETE",
      path: "/{id}",
      operationId: "story_id_delete",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<void> =>
          client.deleteStory(parsed.id)
        ),
    },
    {
      name: "story_id_get",
      description: "Get story metadata including the story outline (GET /{id}).",
      method: "GET",
      path: "/{id}",
      operationId: "story_id_get",
      inputSchema: z
        .object({
          id: idField,
          include_relationships: bool("Include child relationships"),
          include_outline: bool("Include the story outline"),
          full: bool("Pull the story with collaborator, permission and session data"),
          refresh_cache: bool("Force the API to reload the full story object"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              include_relationships: z.boolean().optional(),
              include_outline: z.boolean().optional(),
              full: z.boolean().optional(),
              refresh_cache: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Story> =>
            client.getStory(parsed.id, {
              include_relationships: parsed.include_relationships,
              include_outline: parsed.include_outline,
              full: parsed.full,
              refresh_cache: parsed.refresh_cache,
            })
        ),
    },
    {
      name: "story_id_put",
      description: "Update story metadata and outline (PUT /{id}).",
      method: "PUT",
      path: "/{id}",
      operationId: "story_id_put",
      inputSchema: z
        .object({
          id: idField,
          title: z.string().optional().describe("New story title"),
          outline: z.string().optional().describe("Stringified story outline"),
          is_public: z.boolean().optional().describe("Whether the story is publicly viewable"),
          revision: z.number().int().optional().describe("Optimistic concurrency revision"),
          include_outline: bool("Include the outline in the response"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              title: z.string().optional(),
              outline: z.string().optional(),
              is_public: z.boolean().optional(),
              revision: z.number().int().optional(),
              include_outline: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Story> => {
            const story: Story = {
              id: parsed.id,
              title: parsed.title,
              outline: parsed.outline,
              is_public: parsed.is_public,
              revision: parsed.revision,
            };
            return client.updateStory(parsed.id, story, { include_outline: parsed.include_outline });
          }
        ),
    },
    {
      name: "story_id_analytics",
      description: "Return an html document with session and event metrics for a story (GET /{id}/analytics).",
      method: "GET",
      path: "/{id}/analytics",
      operationId: "story_id_analytics",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<string> =>
          client.getStoryAnalytics(parsed.id)
        ),
    },
    {
      name: "story_id_collaborators_get",
      description: "List users that can read or edit the story (GET /{id}/collaborators).",
      method: "GET",
      path: "/{id}/collaborators",
      operationId: "story_id_collaborators_get",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<StoryCollaborator[]> =>
          client.getStoryCollaborators(parsed.id)
        ),
    },
    {
      name: "story_id_collaborators_post",
      description: "Add a collaborator to the story (POST /{id}/collaborators).",
      method: "POST",
      path: "/{id}/collaborators",
      operationId: "story_id_collaborators_post",
      inputSchema: z
        .object({
          id: idField,
          user_id: z.string().min(1).optional().describe("User id (uuid) to add"),
          user_email: z.string().min(1).optional().describe("Email of the user to add"),
          collaborator_type: z.string().optional().describe("Permission type name, e.g. editor"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              user_id: z.string().optional(),
              user_email: z.string().optional(),
              collaborator_type: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<StoryCollaborator> =>
            client.addStoryCollaborator(parsed.id, {
              user_id: parsed.user_id,
              user_email: parsed.user_email,
              collaborator_type: parsed.collaborator_type,
            })
        ),
    },
    {
      name: "story_id_collaborators_userid_permissiontype_get",
      description:
        "Check whether a user holds a permission type on a story; 204 means granted, 403 forbidden (GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}).",
      method: "GET",
      path: "/{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}",
      operationId: "story_id_collaborators_userid_permissiontype_get",
      inputSchema: z
        .object({
          id: idField,
          story_collaborator_userid: userIdField,
          permissiontype: z
            .string()
            .min(1)
            .describe("Permission type name (owner, editor, viewer, admin) or field (can_edit, can_view)"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), story_collaborator_userid: z.string().min(1), permissiontype: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.checkStoryAuthorization(parsed.id, parsed.story_collaborator_userid, parsed.permissiontype)
        ),
    },
    {
      name: "story_id_collaborators_inactive_post",
      description: "Edit story permissions for inactive users; requires admin rights (POST /{id}/collaborators/inactive).",
      method: "POST",
      path: "/{id}/collaborators/inactive",
      operationId: "story_id_collaborators_inactive_post",
      inputSchema: z
        .object({
          id: idField,
          action: z.string().min(1).describe("Either delete or activate"),
          lead_id: z.number().int().optional().describe("Lead id of the collaborator"),
          user_id: z.string().min(1).optional().describe("User id (uuid), takes precedence over lead_id"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              action: z.string().min(1),
              lead_id: z.number().int().optional(),
              user_id: z.string().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<StoryCollaborator> =>
            client.editInactiveCollaborator(parsed.id, {
              action: parsed.action,
              lead_id: parsed.lead_id,
              user_id: parsed.user_id,
            })
        ),
    },
    {
      name: "story_id_collaborators_userid_delete",
      description: "Remove a collaborator from the story (DELETE /{id}/collaborators/{story_collaborator_userid}).",
      method: "DELETE",
      path: "/{id}/collaborators/{story_collaborator_userid}",
      operationId: "story_id_collaborators_userid_delete",
      inputSchema: z.object({ id: idField, story_collaborator_userid: userIdField }).strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), story_collaborator_userid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<void> => client.removeStoryCollaborator(parsed.id, parsed.story_collaborator_userid)
        ),
    },
    {
      name: "story_id_collaborators_userid_get",
      description: "Get access rights of a collaborator on this story (GET /{id}/collaborators/{story_collaborator_userid}).",
      method: "GET",
      path: "/{id}/collaborators/{story_collaborator_userid}",
      operationId: "story_id_collaborators_userid_get",
      inputSchema: z.object({ id: idField, story_collaborator_userid: userIdField }).strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), story_collaborator_userid: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<StoryCollaborator> =>
            client.getStoryCollaborator(parsed.id, parsed.story_collaborator_userid)
        ),
    },
    {
      name: "story_id_collaborators_userid_put",
      description:
        "Modify a user's access rights to this story, e.g. grant edit permissions (PUT /{id}/collaborators/{story_collaborator_userid}).",
      method: "PUT",
      path: "/{id}/collaborators/{story_collaborator_userid}",
      operationId: "story_id_collaborators_userid_put",
      inputSchema: z
        .object({
          id: idField,
          story_collaborator_userid: userIdField,
          permission_type_id: z.string().min(1).optional().describe("Permission type id (uuid) to grant"),
          active: z.boolean().optional().describe("Whether the collaborator is active"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              story_collaborator_userid: z.string().min(1),
              permission_type_id: z.string().optional(),
              active: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<StoryCollaborator> =>
            client.updateStoryCollaboratorPermissions(parsed.id, parsed.story_collaborator_userid, {
              user_id: parsed.story_collaborator_userid,
              permission_type_id: parsed.permission_type_id,
              active: parsed.active,
            })
        ),
    },
    {
      name: "story_id_events_get",
      description: "List the events available to users of this story (GET /{id}/events).",
      method: "GET",
      path: "/{id}/events",
      operationId: "story_id_events_get",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<Event[]> =>
          client.getStoryEvents(parsed.id)
        ),
    },
    {
      name: "story_id_events_post",
      description: "Manage story events: create, fire, change or delete (POST /{id}/events).",
      method: "POST",
      path: "/{id}/events",
      operationId: "story_id_events_post",
      inputSchema: z
        .object({
          id: idField,
          action: z.enum(["create", "fire", "change", "delete"]).describe("Event action to perform"),
          name: z.string().nullable().optional().describe("Event name"),
          action_params: z
            .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
            .optional()
            .describe("Arbitrary JSON parameters for the action"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              action: z.enum(["create", "fire", "change", "delete"]),
              name: z.string().nullable().optional(),
              action_params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<JsonObject> => {
            const actionParams: JsonObject | undefined = parsed.action_params;
            return client.manageStoryEvent(parsed.id, {
              action: parsed.action,
              name: parsed.name,
              action_params: actionParams,
            });
          }
        ),
    },
    {
      name: "story_id_file_post",
      description: "Upload a base64 encoded file to an existing story (POST /{id}/file).",
      method: "POST",
      path: "/{id}/file",
      operationId: "story_id_file_post",
      inputSchema: z
        .object({
          id: idField,
          file_base64: z.string().min(1).describe("Base64 encoded pptx/xlsx document"),
          mimetype: z.string().optional().describe("MIME type of the uploaded document"),
          replace_existing: bool("Replace existing story contents"),
          obsolete_id: z.string().min(1).optional().describe("Primary key of an obsolete item"),
          include_outline: bool("Include the story outline in the response"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({
              id: z.string().min(1),
              file_base64: z.string().min(1),
              mimetype: z.string().optional(),
              replace_existing: z.boolean().optional(),
              obsolete_id: z.string().optional(),
              include_outline: z.boolean().optional(),
            })
            .strict(),
          input,
          async (parsed): Promise<Story> =>
            client.uploadStoryFileToStory(parsed.id, blobFromBase64(parsed.file_base64, parsed.mimetype), {
              replace_existing: parsed.replace_existing,
              obsolete_id: parsed.obsolete_id,
              include_outline: parsed.include_outline,
            })
        ),
    },
    {
      name: "story_id_file_ooxmlautomationid_delete",
      description: "Delete a subdocument (pptx, docx, xlsx) of this story (DELETE /{id}/file/{ooxml_automation_id}).",
      method: "DELETE",
      path: "/{id}/file/{ooxml_automation_id}",
      operationId: "story_id_file_ooxmlautomationid_delete",
      inputSchema: z
        .object({ id: idField, ooxml_automation_id: z.string().min(1).describe("Ooxml automation id (uuid)") })
        .strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), ooxml_automation_id: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<void> => client.deleteStorySubdocument(parsed.id, parsed.ooxml_automation_id)
        ),
    },
    {
      name: "story_id_file_ooxmlautomationid_get",
      description: "Download the updated story as an Open Office Xml file (GET /{id}/file/{ooxml_automation_id}).",
      method: "GET",
      path: "/{id}/file/{ooxml_automation_id}",
      operationId: "story_id_file_ooxmlautomationid_get",
      inputSchema: z
        .object({ id: idField, ooxml_automation_id: z.string().min(1).describe("Ooxml automation id (uuid)") })
        .strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), ooxml_automation_id: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<{ contentType: string; size: number }> => {
            const blob: Blob = await client.downloadStoryFile(parsed.id, parsed.ooxml_automation_id);
            return { contentType: blob.type, size: blob.size };
          }
        ),
    },
    {
      name: "story_id_messages_get",
      description: "List the conversation messages of this story (GET /{id}/messages).",
      method: "GET",
      path: "/{id}/messages",
      operationId: "story_id_messages_get",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<Message[]> =>
          client.getStoryMessages(parsed.id)
        ),
    },
    {
      name: "story_id_messages_post",
      description: "Send a message to the story conversation (POST /{id}/messages).",
      method: "POST",
      path: "/{id}/messages",
      operationId: "story_id_messages_post",
      inputSchema: z.object({ id: idField, message: z.string().min(1).describe("Message text") }).strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), message: z.string().min(1) }).strict(),
          input,
          async (parsed): Promise<void> => client.postStoryMessage(parsed.id, parsed.message)
        ),
    },
    {
      name: "story_id_outline_get",
      description: "Return the story outline as a string (GET /{id}/outline).",
      method: "GET",
      path: "/{id}/outline",
      operationId: "story_id_outline_get",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<string> =>
          client.getStoryOutline(parsed.id)
        ),
    },
    {
      name: "story_id_outline_post",
      description: "Update the story outline (POST /{id}/outline).",
      method: "POST",
      path: "/{id}/outline",
      operationId: "story_id_outline_post",
      inputSchema: z.object({ id: idField, outline: z.string().describe("Stringified story outline object") }).strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), outline: z.string() }).strict(),
          input,
          async (parsed): Promise<void> => client.postStoryOutline(parsed.id, parsed.outline)
        ),
    },
    {
      name: "story_id_public",
      description: "Return the public reveal.js document of a public story (GET /{id}/public/).",
      method: "GET",
      path: "/{id}/public/",
      operationId: "story_id_public",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<string> =>
          client.getPublicStory(parsed.id)
        ),
    },
    {
      name: "story_id_reveal",
      description: "Return the story as a reveal.js html document (GET /{id}/reveal).",
      method: "GET",
      path: "/{id}/reveal",
      operationId: "story_id_reveal",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<string> =>
          client.getStoryReveal(parsed.id)
        ),
    },
    {
      name: "story_id_sessions_get",
      description: "List sessions associated with this story (GET /{id}/sessions).",
      method: "GET",
      path: "/{id}/sessions",
      operationId: "story_id_sessions_get",
      inputSchema: z.object({ id: idField, include_relationships: bool("Include child relationships") }).strict(),
      handler: (input) =>
        runTool(
          z.object({ id: z.string().min(1), include_relationships: z.boolean().optional() }).strict(),
          input,
          async (parsed): Promise<Session[]> =>
            client.getStorySessions(parsed.id, { include_relationships: parsed.include_relationships })
        ),
    },
    {
      name: "story_id_session_post",
      description: "Create a new viewing session for a story (POST /{id}/sessions).",
      method: "POST",
      path: "/{id}/sessions",
      operationId: "story_id_session_post",
      inputSchema: z
        .object({
          id: idField,
          collaboratorUserId: z.string().min(1).optional().describe("Collaborator user id (uuid)"),
          host: z.string().optional().describe("Host name of the viewer"),
        })
        .strict(),
      handler: (input) =>
        runTool(
          z
            .object({ id: z.string().min(1), collaboratorUserId: z.string().optional(), host: z.string().optional() })
            .strict(),
          input,
          async (parsed): Promise<Session> =>
            client.createStorySession(parsed.id, { collaboratorUserId: parsed.collaboratorUserId, host: parsed.host })
        ),
    },
    {
      name: "story_id_status_get",
      description: "Get background processing status of a story (GET /{id}/status).",
      method: "GET",
      path: "/{id}/status",
      operationId: "story_id_status_get",
      inputSchema: z.object({ id: idField }).strict(),
      handler: (input) =>
        runTool(z.object({ id: z.string().min(1) }).strict(), input, async (parsed): Promise<Status | undefined> =>
          client.getStoryStatus(parsed.id)
        ),
    },
  ];
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
