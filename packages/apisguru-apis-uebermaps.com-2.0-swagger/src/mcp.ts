import { z } from "zod";
import { ApiError, UebermapsClient } from "./client";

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

/** Semantic MCP server exposing every operation of the uebermaps API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-uebermaps.com-2.0-swagger";
const SERVER_VERSION = "2.0.0";
const MAX_INPUT_CHARS = 8 * 1024 * 1024;
const MAX_DEPTH = 32;
const SHORT_TEXT = 256;
const MEDIUM_TEXT = 2048;
const MAX_IMAGE_CHARS = 1024 * 1024;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Strip credential material from anything that may reach a tool result. */
function redact(message: string): string {
  return message
    .replace(/Token\s+token=[^\s,;]+/gi, "Token token=[REDACTED]")
    .replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
    .replace(/("?(?:auth_token|token|password|secret|api_key)"?\s*[:=]\s*)"[^"]*"/gi, '$1"[REDACTED]"')
    .replace(/("?(?:auth_token|token|password|secret|api_key)"?\s*[:=]\s*)[^\s,;}]+/gi, "$1[REDACTED]");
}

/**
 * Bound untrusted tool input: reject prototype-pollution keys, pathological
 * nesting and oversized payloads before any schema or handler work happens.
 */
function assertBoundedInput(input: unknown): string | null {
  if (input !== null && typeof input === "object") {
    const stack: [unknown, number][] = [[input, 0]];
    while (stack.length > 0) {
      const entry = stack.pop();
      if (entry === undefined) {
        break;
      }
      const [value, depth] = entry;
      if (depth > MAX_DEPTH) {
        return "Input nesting too deep";
      }
      if (value === null || typeof value !== "object") {
        continue;
      }
      for (const key of Object.keys(value)) {
        if (UNSAFE_KEYS.has(key)) {
          return `Unsafe input key: ${key}`;
        }
        stack.push([(value as Record<string, unknown>)[key], depth + 1]);
      }
    }
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input) ?? "";
  } catch {
    return "Input is not serializable";
  }
  if (serialized.length > MAX_INPUT_CHARS) {
    return "Input payload too large";
  }
  return null;
}

/** Bounded string schema (length-capped, no backtracking-prone patterns). */
function boundedText(max: number): z.ZodString {
  return z.string().max(max);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/**
 * Turn a failure into a redacted MCP result. The API error detail (already
 * redacted) is appended after the status so callers can see the upstream cause.
 */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const detail = error instanceof ApiError ? ` ${JSON.stringify(error.body)}` : "";
  const safe = redact(`${message}${detail}`);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

interface ToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly exec: (client: UebermapsClient, input: z.infer<Schema>) => Promise<unknown>;
}

function buildTool<Schema extends z.ZodTypeAny>(
  client: UebermapsClient,
  def: ToolDef<Schema>
): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: async (input: unknown) => {
      const bounded = assertBoundedInput(input);
      if (bounded !== null) {
        return errorResult(new Error(bounded));
      }
      const parsed = def.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await def.exec(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const id = z.number().int().min(1).describe("Numeric resource id");
const userId = z.number().int().min(1).describe("Numeric user id");
const mapId = z.number().int().min(1).describe("Numeric map id");
const spotId = z.number().int().min(1).describe("Numeric spot id");
const image = boundedText(MAX_IMAGE_CHARS).min(1).describe("Base64 encoded image");

const eventFilters = {
  timeframe_start: boundedText(SHORT_TEXT)
    .optional()
    .describe("Begin of the time range (ISO 8601 date)."),
  timeframe_end: boundedText(SHORT_TEXT)
    .optional()
    .describe("End of the time range (ISO 8601 date)."),
  bounds: boundedText(MEDIUM_TEXT)
    .optional()
    .describe("Geographical bounding box, e.g. bounds[sw_lat]=53.54&bounds[ne_lon]=9.97."),
};

const geoSearch = {
  q: boundedText(MEDIUM_TEXT).optional().describe("Free text query."),
  d: z.number().int().optional().describe("Diameter of the search radius in meters."),
  lat: z.number().optional().describe("Latitude of the search center."),
  lon: z.number().optional().describe("Longitude of the search center."),
};

const spotOrder = z
  .enum(["created_at_asc", "created_at_desc", "updated_at_asc", "updated_at_desc", "title_asc", "title_desc"])
  .optional()
  .describe("Order of the returned spots.");

const visibility = z.enum(["public", "link", "private"]).optional().describe("Map visibility.");
const group = z.enum(["admin", "editor"]).optional().describe("Collaborator permission group.");

const mapSettings = z
  .object({
    editor_access: boundedText(SHORT_TEXT)
      .optional()
      .describe("Comma separated editor capabilities."),
    respotting_to_this_map: z.boolean().optional().describe("Allow respotting onto this map."),
    visitor_access: boundedText(SHORT_TEXT)
      .optional()
      .describe("Comma separated visitor capabilities."),
  })
  .strict();

const userEditable = z
  .object({
    about: boundedText(MEDIUM_TEXT).optional(),
    header: image.optional().describe("Base64 encoded header picture."),
    language: boundedText(SHORT_TEXT).optional(),
    location: boundedText(SHORT_TEXT).optional(),
    name: boundedText(SHORT_TEXT).optional(),
    picture: image.optional().describe("Base64 encoded profile picture."),
    screen_name: boundedText(SHORT_TEXT).optional(),
    time_zone: boundedText(SHORT_TEXT).optional(),
    url: boundedText(MEDIUM_TEXT).optional(),
  })
  .strict();

const mapEditable = z
  .object({
    description: boundedText(MEDIUM_TEXT).optional(),
    map_settings: mapSettings.optional(),
    picture: image.optional().describe("Base64 encoded map header picture."),
    title: boundedText(SHORT_TEXT).optional(),
    visibility,
  })
  .strict();

const spotEditable = z
  .object({
    description: boundedText(MEDIUM_TEXT).optional(),
    lat: z.number().optional(),
    lon: z.number().optional(),
    picture: image.optional().describe("Base64 encoded spot picture."),
    time_zone: boundedText(SHORT_TEXT).optional(),
    title: boundedText(SHORT_TEXT).optional(),
  })
  .strict();

const commentEditable = z.object({ body: boundedText(MEDIUM_TEXT).optional() }).strict();

const collaboratorEditable = z.object({ group }).strict();

const eventEditable = z
  .object({
    description: boundedText(MEDIUM_TEXT).optional(),
    ends_at: boundedText(SHORT_TEXT).optional().describe("ISO 8601 end timestamp."),
    lat: z.number().optional(),
    lon: z.number().optional(),
    picture: image.optional().describe("Base64 encoded event picture."),
    starts_at: boundedText(SHORT_TEXT).optional().describe("ISO 8601 start timestamp."),
    time_zone: boundedText(SHORT_TEXT).optional(),
    title: boundedText(SHORT_TEXT).optional(),
    user_id: z.number().int().optional(),
  })
  .strict();

const collaboratorInvitationCreate = z
  .object({
    emails: boundedText(MEDIUM_TEXT)
      .optional()
      .describe("Comma separated list of e-mail addresses."),
    is_admin: z.boolean().optional().describe("Grant admin privileges to the invitees."),
    map_id: z.number().int().optional(),
    user_ids: boundedText(MEDIUM_TEXT)
      .optional()
      .describe("Comma separated list of user ids."),
  })
  .strict();

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 * Every operation of the OpenAPI document is represented exactly once.
 */
export function createMcpTools(client: UebermapsClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  const add = <Schema extends z.ZodTypeAny>(def: ToolDef<Schema>): void => {
    tools.push(buildTool(client, def));
  };

  add({
    name: "update_account",
    description: "Update the authenticated account. Parameters are wrapped in [user].",
    method: "PATCH",
    path: "/account",
    operationId: "updateAccount",
    schema: z.object({ user: userEditable }).strict(),
    exec: (c, p) => c.updateAccount(p.user),
  });

  add({
    name: "delete_attachment",
    description: "Delete an attachment by id.",
    method: "DELETE",
    path: "/attachments/{id}",
    operationId: "deleteAttachment",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteAttachment(p.id),
  });

  add({
    name: "sign_in",
    description: "Sign in a user and receive the authentication token. Wrapped in [user].",
    method: "POST",
    path: "/authentication",
    operationId: "signIn",
    schema: z
      .object({
        user: z
          .object({
            email: boundedText(MEDIUM_TEXT),
            password: boundedText(MEDIUM_TEXT),
          })
          .strict(),
      })
      .strict(),
    exec: (c, p) => c.signIn(p.user),
  });

  add({
    name: "list_collaborator_invitations",
    description: "List the collaborator invitations of the authenticated user.",
    method: "GET",
    path: "/collaborator_invitations",
    operationId: "listCollaboratorInvitations",
    schema: z.object({}).strict(),
    exec: (c) => c.listCollaboratorInvitations(),
  });

  add({
    name: "invite_collaborator",
    description: "Invite users to collaborate on a map by user ids and/or e-mail addresses.",
    method: "POST",
    path: "/collaborator_invitations",
    operationId: "inviteCollaborator",
    schema: z.object({ invitation: collaboratorInvitationCreate }).strict(),
    exec: (c, p) => c.inviteCollaborator(p.invitation),
  });

  add({
    name: "delete_collaborator_invitation",
    description: "Delete a collaborator invitation.",
    method: "DELETE",
    path: "/collaborator_invitations/{id}",
    operationId: "deleteCollaboratorInvitation",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteCollaboratorInvitation(p.id),
  });

  add({
    name: "get_collaborator_invitation",
    description: "Show a collaborator invitation.",
    method: "GET",
    path: "/collaborator_invitations/{id}",
    operationId: "getCollaboratorInvitation",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getCollaboratorInvitation(p.id),
  });

  add({
    name: "accept_collaborator_invitation",
    description: "Accept a collaborator invitation.",
    method: "PATCH",
    path: "/collaborator_invitations/{id}",
    operationId: "acceptCollaboratorInvitation",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.acceptCollaboratorInvitation(p.id),
  });

  add({
    name: "delete_comment",
    description: "Delete a comment.",
    method: "DELETE",
    path: "/comments/{id}",
    operationId: "deleteComment",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteComment(p.id),
  });

  add({
    name: "update_comment",
    description: "Update a comment. Parameters are wrapped in [comment].",
    method: "PATCH",
    path: "/comments/{id}",
    operationId: "updateComment",
    schema: z.object({ id, comment: commentEditable }).strict(),
    exec: (c, p) => c.updateComment(p.id, p.comment),
  });

  add({
    name: "list_my_events",
    description: "List the events of the authenticated user, optionally filtered by time and bounds.",
    method: "GET",
    path: "/events",
    operationId: "listMyEvents",
    schema: z.object(eventFilters).strict(),
    exec: (c, p) => c.listMyEvents(p),
  });

  add({
    name: "delete_event",
    description: "Delete an event.",
    method: "DELETE",
    path: "/events/{id}",
    operationId: "deleteEvent",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteEvent(p.id),
  });

  add({
    name: "get_event",
    description: "Get basic information about an event.",
    method: "GET",
    path: "/events/{id}",
    operationId: "getEvent",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getEvent(p.id),
  });

  add({
    name: "update_event",
    description: "Update an event. Parameters are wrapped in [event].",
    method: "PATCH",
    path: "/events/{id}",
    operationId: "updateEvent",
    schema: z.object({ id, event: eventEditable }).strict(),
    exec: (c, p) => c.updateEvent(p.id, p.event),
  });

  add({
    name: "list_my_maps",
    description: "List the maps of the authenticated user.",
    method: "GET",
    path: "/maps",
    operationId: "listMyMaps",
    schema: z.object({}).strict(),
    exec: (c) => c.listMyMaps(),
  });

  add({
    name: "create_map",
    description: "Create a map. Parameters are wrapped in [map].",
    method: "POST",
    path: "/maps",
    operationId: "createMap",
    schema: z.object({ map: mapEditable }).strict(),
    exec: (c, p) => c.createMap(p.map),
  });

  add({
    name: "search_maps",
    description: "Search maps by query and/or geographical radius.",
    method: "GET",
    path: "/maps/search",
    operationId: "searchMaps",
    schema: z.object(geoSearch).strict(),
    exec: (c, p) => c.searchMaps(p),
  });

  add({
    name: "delete_map",
    description: "Delete a map.",
    method: "DELETE",
    path: "/maps/{id}",
    operationId: "deleteMap",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteMap(p.id),
  });

  add({
    name: "get_map",
    description: "Get basic information about a map together with the relation of the caller.",
    method: "GET",
    path: "/maps/{id}",
    operationId: "getMap",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getMap(p.id),
  });

  add({
    name: "update_map",
    description: "Update a map. Parameters are wrapped in [map].",
    method: "PATCH",
    path: "/maps/{id}",
    operationId: "updateMap",
    schema: z.object({ id, map: mapEditable }).strict(),
    exec: (c, p) => c.updateMap(p.id, p.map),
  });

  add({
    name: "list_map_attachments",
    description: "List the attachments of a map.",
    method: "GET",
    path: "/maps/{id}/attachments",
    operationId: "listMapAttachments",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listMapAttachments(p.id),
  });

  add({
    name: "upload_map_attachment",
    description: "Upload an attachment for a map. Wrapped in [attachment].",
    method: "POST",
    path: "/maps/{id}/attachments",
    operationId: "uploadMapAttachment",
    schema: z.object({ id, image }).strict(),
    exec: (c, p) => c.uploadMapAttachment(p.id, p.image),
  });

  add({
    name: "list_map_collaborators",
    description: "List the collaborators of a map.",
    method: "GET",
    path: "/maps/{id}/collaborators/",
    operationId: "listMapCollaborators",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listMapCollaborators(p.id),
  });

  add({
    name: "delete_map_collaborator",
    description: "Delete a collaboration between a user and a map.",
    method: "DELETE",
    path: "/maps/{id}/collaborators/{user_id}",
    operationId: "deleteMapCollaborator",
    schema: z.object({ id, user_id: userId }).strict(),
    exec: (c, p) => c.deleteMapCollaborator(p.id, p.user_id),
  });

  add({
    name: "update_map_collaborator",
    description: "Update a collaborator. Parameters are wrapped in [collaborator].",
    method: "PATCH",
    path: "/maps/{id}/collaborators/{user_id}",
    operationId: "updateMapCollaborator",
    schema: z.object({ id, user_id: userId, collaborator: collaboratorEditable }).strict(),
    exec: (c, p) => c.updateMapCollaborator(p.id, p.user_id, p.collaborator),
  });

  add({
    name: "list_map_comments",
    description: "List the comments of a map.",
    method: "GET",
    path: "/maps/{id}/comments",
    operationId: "listMapComments",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listMapComments(p.id),
  });

  add({
    name: "create_map_comment",
    description: "Create a comment for a map. Wrapped in [comment].",
    method: "POST",
    path: "/maps/{id}/comments",
    operationId: "createMapComment",
    schema: z.object({ id, comment: commentEditable }).strict(),
    exec: (c, p) => c.createMapComment(p.id, p.comment),
  });

  add({
    name: "list_map_respots",
    description: "List the respots of a map.",
    method: "GET",
    path: "/maps/{id}/respots",
    operationId: "listMapRespots",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listMapRespots(p.id),
  });

  add({
    name: "list_map_spots",
    description: "List the spots of a map, optionally ordered.",
    method: "GET",
    path: "/maps/{id}/spots",
    operationId: "listMapSpots",
    schema: z.object({ id, order: spotOrder }).strict(),
    exec: (c, p) => c.listMapSpots(p.id, { order: p.order }),
  });

  add({
    name: "create_map_spot",
    description: "Create a spot on a map. Parameters are wrapped in [spot].",
    method: "POST",
    path: "/maps/{id}/spots",
    operationId: "createMapSpot",
    schema: z.object({ id, spot: spotEditable }).strict(),
    exec: (c, p) => c.createMapSpot(p.id, p.spot),
  });

  add({
    name: "unsubscribe_from_map",
    description: "Unsubscribe the authenticated user from a map.",
    method: "DELETE",
    path: "/maps/{id}/subscriptions",
    operationId: "unsubscribeFromMap",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.unsubscribeFromMap(p.id),
  });

  add({
    name: "list_map_subscriptions",
    description: "List the subscriptions of a map.",
    method: "GET",
    path: "/maps/{id}/subscriptions",
    operationId: "listMapSubscriptions",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listMapSubscriptions(p.id),
  });

  add({
    name: "get_spot",
    description: "Get basic information about a spot of a map.",
    method: "GET",
    path: "/maps/{map_id}/spots/{id}",
    operationId: "getSpot",
    schema: z.object({ map_id: mapId, id: spotId }).strict(),
    exec: (c, p) => c.getSpot(p.map_id, p.id),
  });

  add({
    name: "delete_respot_from_map",
    description: "Delete a respot from a map by spot id.",
    method: "DELETE",
    path: "/maps/{map_id}/spots/{spot_id}/respot",
    operationId: "deleteRespotFromMap",
    schema: z.object({ map_id: mapId, spot_id: spotId }).strict(),
    exec: (c, p) => c.deleteRespotFromMap(p.map_id, p.spot_id),
  });

  add({
    name: "list_respot_maps",
    description: "List the maps the authenticated user can respot to.",
    method: "GET",
    path: "/respot_maps",
    operationId: "listRespotMaps",
    schema: z.object({}).strict(),
    exec: (c) => c.listRespotMaps(),
  });

  add({
    name: "delete_respot",
    description: "Delete a respot.",
    method: "DELETE",
    path: "/respots/{id}",
    operationId: "deleteRespot",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteRespot(p.id),
  });

  add({
    name: "get_respot",
    description: "Get basic information about a respot.",
    method: "GET",
    path: "/respots/{id}",
    operationId: "getRespot",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getRespot(p.id),
  });

  add({
    name: "get_map_share_token",
    description: "Get the secret access token of a map with visibility 'Secret link'.",
    method: "GET",
    path: "/share/map/{id}",
    operationId: "getMapShareToken",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.getMapShareToken(p.id),
  });

  add({
    name: "list_my_spots",
    description: "List the spots of the authenticated user, optionally ordered.",
    method: "GET",
    path: "/spots",
    operationId: "listMySpots",
    schema: z.object({ order: spotOrder }).strict(),
    exec: (c, p) => c.listMySpots({ order: p.order }),
  });

  add({
    name: "search_spots",
    description: "Search spots by query and/or geographical radius.",
    method: "GET",
    path: "/spots/search",
    operationId: "searchSpots",
    schema: z.object(geoSearch).strict(),
    exec: (c, p) => c.searchSpots(p),
  });

  add({
    name: "delete_spot",
    description: "Delete a spot.",
    method: "DELETE",
    path: "/spots/{id}",
    operationId: "deleteSpot",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.deleteSpot(p.id),
  });

  add({
    name: "update_spot",
    description: "Update a spot. Parameters are wrapped in [spot].",
    method: "PATCH",
    path: "/spots/{id}",
    operationId: "updateSpot",
    schema: z.object({ id, spot: spotEditable }).strict(),
    exec: (c, p) => c.updateSpot(p.id, p.spot),
  });

  add({
    name: "list_spot_attachments",
    description: "List the attachments of a spot.",
    method: "GET",
    path: "/spots/{id}/attachments",
    operationId: "listSpotAttachments",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listSpotAttachments(p.id),
  });

  add({
    name: "upload_spot_attachment",
    description: "Upload an attachment for a spot. Wrapped in [attachment].",
    method: "POST",
    path: "/spots/{id}/attachments",
    operationId: "uploadSpotAttachment",
    schema: z.object({ id, image }).strict(),
    exec: (c, p) => c.uploadSpotAttachment(p.id, p.image),
  });

  add({
    name: "list_spot_comments",
    description: "List the comments of a spot.",
    method: "GET",
    path: "/spots/{id}/comments",
    operationId: "listSpotComments",
    schema: z.object({ id }).strict(),
    exec: (c, p) => c.listSpotComments(p.id),
  });

  add({
    name: "create_spot_comment",
    description: "Create a comment for a spot. Wrapped in [comment].",
    method: "POST",
    path: "/spots/{id}/comments",
    operationId: "createSpotComment",
    schema: z.object({ id, comment: commentEditable }).strict(),
    exec: (c, p) => c.createSpotComment(p.id, p.comment),
  });

  add({
    name: "list_spot_events",
    description: "List the events of a spot, optionally filtered by time and bounds.",
    method: "GET",
    path: "/spots/{id}/events",
    operationId: "listSpotEvents",
    schema: z.object({ id, ...eventFilters }).strict(),
    exec: (c, p) =>
      c.listSpotEvents(p.id, {
        timeframe_start: p.timeframe_start,
        timeframe_end: p.timeframe_end,
        bounds: p.bounds,
      }),
  });

  add({
    name: "create_spot_event",
    description: "Create an event for a spot. Parameters are wrapped in [event].",
    method: "POST",
    path: "/spots/{id}/events",
    operationId: "createSpotEvent",
    schema: z.object({ id, event: eventEditable }).strict(),
    exec: (c, p) => c.createSpotEvent(p.id, p.event),
  });

  add({
    name: "respot_spot",
    description: "Respot a spot onto a map. The request body is the map id.",
    method: "POST",
    path: "/spots/{id}/respots",
    operationId: "respotSpot",
    schema: z.object({ id: spotId, map_id: mapId }).strict(),
    exec: (c, p) => c.respotSpot(p.id, p.map_id),
  });

  add({
    name: "list_subscriptions",
    description: "List subscriptions, optionally filtered by user or map. No filter lists own ones.",
    method: "GET",
    path: "/subscriptions",
    operationId: "listSubscriptions",
    schema: z.object({ user_id: userId.optional(), map_id: mapId.optional() }).strict(),
    exec: (c, p) => c.listSubscriptions({ user_id: p.user_id, map_id: p.map_id }),
  });

  add({
    name: "create_subscription",
    description: "Create a subscription for a map. The request body is the map id.",
    method: "POST",
    path: "/subscriptions",
    operationId: "createSubscription",
    schema: z.object({ map_id: mapId }).strict(),
    exec: (c, p) => c.createSubscription(p.map_id),
  });

  add({
    name: "list_latest_maps",
    description: "List the latest maps.",
    method: "GET",
    path: "/trends/latest",
    operationId: "listLatestMaps",
    schema: z.object({}).strict(),
    exec: (c) => c.listLatestMaps(),
  });

  add({
    name: "list_recommended_maps",
    description: "List recommended maps.",
    method: "GET",
    path: "/trends/recommended",
    operationId: "listRecommendedMaps",
    schema: z.object({}).strict(),
    exec: (c) => c.listRecommendedMaps(),
  });

  add({
    name: "search_users",
    description: "Search users by query.",
    method: "GET",
    path: "/users/search",
    operationId: "searchUsers",
    schema: z.object({ q: boundedText(MEDIUM_TEXT).optional().describe("Query.") }).strict(),
    exec: (c, p) => c.searchUsers(p.q),
  });

  add({
    name: "get_user",
    description: "Get the profile of a user.",
    method: "GET",
    path: "/users/{id}",
    operationId: "getUser",
    schema: z.object({ id: userId }).strict(),
    exec: (c, p) => c.getUser(p.id),
  });

  add({
    name: "list_user_maps",
    description: "List the maps of a given user.",
    method: "GET",
    path: "/users/{user_id}/maps",
    operationId: "listUserMaps",
    schema: z.object({ user_id: userId }).strict(),
    exec: (c, p) => c.listUserMaps(p.user_id),
  });

  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: UebermapsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new UebermapsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new UebermapsClient());
