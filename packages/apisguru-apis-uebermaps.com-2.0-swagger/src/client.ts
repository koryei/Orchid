/**
 * Zero-dependency TypeScript SDK for the uebermaps API v2
 * (`apisguru-apis-uebermaps.com-2.0-swagger`).
 *
 * {@link OPS} is the single source of truth. `SDK_ENDPOINTS` is derived from it
 * and every client method is installed on the prototype at load time, so 100%
 * OpenAPI endpoint parity is kept without per-endpoint transport boilerplate.
 * The typed method surface is declared as an interface, which is erased from
 * the emitted bundle.
 */
import { HttpClient } from "./http";
import type {
  Attachment,
  Call,
  ClientOptions,
  Collaborator,
  CollaboratorEditable,
  CollaboratorInvitation,
  CollaboratorInvitationCreate,
  Comment,
  CommentEditable,
  EndpointSpec,
  Event,
  EventEditable,
  EventFilters,
  GeoSearch,
  MapEditable,
  MapResource,
  MapWithAuthToken,
  MapWithRelation,
  Query,
  QueryValue,
  Respot,
  Spot,
  SpotEditable,
  SpotFilters,
  Subscription,
  SubscriptionFilters,
  User,
  UserAuthentication,
  UserEditable,
  UserFullProfile,
} from "./types";

export { ApiError, fillPath } from "./http";
export * from "./types";

/**
 * Route table: `[operationId, "METHOD /path [argument code]"]`.
 *
 * Argument code tokens (comma separated, optional):
 * - `q` spreads the trailing argument into the query string,
 * - `q.order` takes `argument.order` as query parameter `order`,
 * - `q=q` sends the trailing argument as query parameter `q`,
 * - `b` sends the trailing argument as the request body,
 * - `b.map` wraps the trailing argument as `{ map: argument }`.
 *
 * Path placeholders are filled from the leading positional arguments, in the
 * order they appear in the path.
 */
const OPS: readonly (readonly [string, string])[] = [
  ["updateAccount", "PATCH /account b.user"],
  ["deleteAttachment", "DELETE /attachments/{id}"],
  ["signIn", "POST /authentication b.user"],
  ["listCollaboratorInvitations", "GET /collaborator_invitations"],
  ["inviteCollaborator", "POST /collaborator_invitations b"],
  ["deleteCollaboratorInvitation", "DELETE /collaborator_invitations/{id}"],
  ["getCollaboratorInvitation", "GET /collaborator_invitations/{id}"],
  ["acceptCollaboratorInvitation", "PATCH /collaborator_invitations/{id}"],
  ["deleteComment", "DELETE /comments/{id}"],
  ["updateComment", "PATCH /comments/{id} b.comment"],
  ["listMyEvents", "GET /events q"],
  ["deleteEvent", "DELETE /events/{id}"],
  ["getEvent", "GET /events/{id}"],
  ["updateEvent", "PATCH /events/{id} b.event"],
  ["listMyMaps", "GET /maps"],
  ["createMap", "POST /maps b.map"],
  ["searchMaps", "GET /maps/search q"],
  ["deleteMap", "DELETE /maps/{id}"],
  ["getMap", "GET /maps/{id}"],
  ["updateMap", "PATCH /maps/{id} b.map"],
  ["listMapAttachments", "GET /maps/{id}/attachments"],
  ["uploadMapAttachment", "POST /maps/{id}/attachments b.attachment"],
  ["listMapCollaborators", "GET /maps/{id}/collaborators/"],
  ["deleteMapCollaborator", "DELETE /maps/{id}/collaborators/{user_id}"],
  ["updateMapCollaborator", "PATCH /maps/{id}/collaborators/{user_id} b.collaborator"],
  ["listMapComments", "GET /maps/{id}/comments"],
  ["createMapComment", "POST /maps/{id}/comments b.comment"],
  ["listMapRespots", "GET /maps/{id}/respots"],
  ["listMapSpots", "GET /maps/{id}/spots q.order"],
  ["createMapSpot", "POST /maps/{id}/spots b.spot"],
  ["unsubscribeFromMap", "DELETE /maps/{id}/subscriptions"],
  ["listMapSubscriptions", "GET /maps/{id}/subscriptions"],
  ["getSpot", "GET /maps/{map_id}/spots/{id}"],
  ["deleteRespotFromMap", "DELETE /maps/{map_id}/spots/{spot_id}/respot"],
  ["listRespotMaps", "GET /respot_maps"],
  ["deleteRespot", "DELETE /respots/{id}"],
  ["getRespot", "GET /respots/{id}"],
  ["getMapShareToken", "GET /share/map/{id}"],
  ["listMySpots", "GET /spots q.order"],
  ["searchSpots", "GET /spots/search q"],
  ["deleteSpot", "DELETE /spots/{id}"],
  ["updateSpot", "PATCH /spots/{id} b.spot"],
  ["listSpotAttachments", "GET /spots/{id}/attachments"],
  ["uploadSpotAttachment", "POST /spots/{id}/attachments b.attachment"],
  ["listSpotComments", "GET /spots/{id}/comments"],
  ["createSpotComment", "POST /spots/{id}/comments b.comment"],
  ["listSpotEvents", "GET /spots/{id}/events q"],
  ["createSpotEvent", "POST /spots/{id}/events b.event"],
  ["respotSpot", "POST /spots/{id}/respots b"],
  ["listSubscriptions", "GET /subscriptions q"],
  ["createSubscription", "POST /subscriptions b"],
  ["listLatestMaps", "GET /trends/latest"],
  ["listRecommendedMaps", "GET /trends/recommended"],
  ["searchUsers", "GET /users/search q=q"],
  ["getUser", "GET /users/{id}"],
  ["listUserMaps", "GET /users/{user_id}/maps"],
];

/** Split one route table entry into its transport parts. */
function split(route: string): { method: string; path: string; code: string } {
  const space = route.indexOf(" ");
  const tail = route.slice(space + 1);
  const next = tail.indexOf(" ");
  return {
    method: route.slice(0, space),
    path: next < 0 ? tail : tail.slice(0, next),
    code: next < 0 ? "" : tail.slice(next + 1),
  };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([operationId, route]) => {
  const parts = split(route);
  return { method: parts.method, path: parts.path, operationId };
});

/** Typed client for the uebermaps API v2. */
export class UebermapsClient extends HttpClient {
  constructor(options: ClientOptions = {}) {
    super(options);
  }
}

/** Typed method surface, installed on the prototype from {@link OPS}. */
export interface UebermapsClient {
  /** Update account. */
  updateAccount(attributes: UserEditable): Promise<User>;
  /** Delete attachment. */
  deleteAttachment(id: number): Promise<Attachment>;
  /** Sign in user. */
  signIn(credentials: UserAuthentication): Promise<UserFullProfile>;
  /** List your collaborator invitations. */
  listCollaboratorInvitations(): Promise<CollaboratorInvitation[]>;
  /** Invite user to collaborate on map. */
  inviteCollaborator(payload: CollaboratorInvitationCreate): Promise<CollaboratorInvitation>;
  /** Delete collaborator invitation. */
  deleteCollaboratorInvitation(id: number): Promise<CollaboratorInvitation>;
  /** Show collaborator invitation. */
  getCollaboratorInvitation(id: number): Promise<CollaboratorInvitation>;
  /** Accept collaborator invitation. */
  acceptCollaboratorInvitation(id: number): Promise<CollaboratorInvitation>;
  /** Delete comment. */
  deleteComment(id: number): Promise<Comment>;
  /** Update comment. */
  updateComment(id: number, attributes: CommentEditable): Promise<Comment>;
  /** List your own events. */
  listMyEvents(filters?: EventFilters): Promise<Event[]>;
  /** Delete event. */
  deleteEvent(id: number): Promise<Event>;
  /** Get event. */
  getEvent(id: number): Promise<Event>;
  /** Update event. */
  updateEvent(id: number, attributes: EventEditable): Promise<MapResource>;
  /** List your own maps. */
  listMyMaps(): Promise<MapResource[]>;
  /** Create map. */
  createMap(attributes: MapEditable): Promise<MapResource>;
  /** Search maps. */
  searchMaps(filters?: GeoSearch): Promise<MapResource>;
  /** Delete map. */
  deleteMap(id: number): Promise<MapResource>;
  /** Get map. */
  getMap(id: number): Promise<MapWithRelation>;
  /** Update map. */
  updateMap(id: number, attributes: MapEditable): Promise<MapResource>;
  /** List attachments for a given map. */
  listMapAttachments(id: number): Promise<Attachment[]>;
  /** Upload map attachment (base64 encoded image). */
  uploadMapAttachment(id: number, image: string): Promise<Attachment>;
  /** List collaborators of a map. */
  listMapCollaborators(id: number): Promise<Collaborator[]>;
  /** Delete collaboration. */
  deleteMapCollaborator(id: number, userId: number): Promise<Collaborator>;
  /** Update collaborator. */
  updateMapCollaborator(
    id: number,
    userId: number,
    attributes: CollaboratorEditable
  ): Promise<Collaborator>;
  /** List comments for a given map. */
  listMapComments(id: number): Promise<Comment[]>;
  /** Create map comment. */
  createMapComment(id: number, attributes: CommentEditable): Promise<Comment>;
  /** List respots of a map. */
  listMapRespots(id: number): Promise<Respot[]>;
  /** List spots for a given map. */
  listMapSpots(id: number, filters?: SpotFilters): Promise<Spot[]>;
  /** Create spot. */
  createMapSpot(id: number, attributes: SpotEditable): Promise<Spot>;
  /** Unsubscribe from map. */
  unsubscribeFromMap(id: number): Promise<Subscription>;
  /** List subscriptions for a given map. */
  listMapSubscriptions(id: number): Promise<Subscription[]>;
  /** Get spot. */
  getSpot(mapId: number, id: number): Promise<Spot>;
  /** Delete respot from map by spot id. */
  deleteRespotFromMap(mapId: number, spotId: number): Promise<Respot>;
  /** List maps that user can respot to. */
  listRespotMaps(): Promise<MapResource[]>;
  /** Delete respot. */
  deleteRespot(id: number): Promise<Respot>;
  /** Get respot. */
  getRespot(id: number): Promise<Respot>;
  /** Get secret access token to share map. */
  getMapShareToken(id: number): Promise<MapWithAuthToken>;
  /** List your own spots. */
  listMySpots(filters?: SpotFilters): Promise<Spot[]>;
  /** Search spots. */
  searchSpots(filters?: GeoSearch): Promise<Spot>;
  /** Delete spot. */
  deleteSpot(id: number): Promise<Spot>;
  /** Update spot. */
  updateSpot(id: number, attributes: SpotEditable): Promise<Spot>;
  /** List attachments for a given spot. */
  listSpotAttachments(id: number): Promise<Attachment[]>;
  /** Upload spot attachment (base64 encoded image). */
  uploadSpotAttachment(id: number, image: string): Promise<Attachment>;
  /** List comments for a given spot. */
  listSpotComments(id: number): Promise<Comment[]>;
  /** Create spot comment. */
  createSpotComment(id: number, attributes: CommentEditable): Promise<Comment>;
  /** List events for a given spot. */
  listSpotEvents(id: number, filters?: EventFilters): Promise<Event[]>;
  /** Create event. */
  createSpotEvent(id: number, attributes: EventEditable): Promise<Event>;
  /** Respot a spot onto a map. */
  respotSpot(id: number, mapId: number): Promise<Respot>;
  /** List subscriptions. */
  listSubscriptions(filters?: SubscriptionFilters): Promise<Subscription[]>;
  /** Create map subscription. */
  createSubscription(mapId: number): Promise<Subscription>;
  /** List latest maps. */
  listLatestMaps(): Promise<MapResource[]>;
  /** List recommended maps. */
  listRecommendedMaps(): Promise<MapResource[]>;
  /** Search users. */
  searchUsers(q?: string): Promise<User>;
  /** Get user profile. */
  getUser(id: number): Promise<User>;
  /** List maps for a given user. */
  listUserMaps(userId: number): Promise<MapResource[]>;
}

type Caller = (this: UebermapsClient, ...args: unknown[]) => Promise<unknown>;
type Bag = Record<string, QueryValue>;

/** Translate positional arguments into one transport call and dispatch it. */
function dispatch(
  client: UebermapsClient,
  route: string,
  args: readonly unknown[]
): Promise<unknown> {
  const parts = split(route);
  const names = parts.path.match(/\{\w+\}/g) ?? [];
  const path: Record<string, string | number> = {};
  names.forEach((name, index) => {
    path[name.slice(1, -1)] = args[index] as string | number;
  });
  const call: { path: Record<string, string | number>; query?: Query; body?: unknown } = { path };
  const rest = args[names.length];
  const tokens = parts.code === "" ? [] : parts.code.split(",");
  for (const token of tokens) {
    const sep = token.length > 1 ? token.slice(1, 2) : "";
    const key = token.slice(2);
    const bag = rest as Bag | undefined;
    if (token.startsWith("q")) {
      if (sep === "") {
        call.query = { ...bag };
      } else if (sep === ".") {
        call.query = { [key]: bag?.[key] };
      } else {
        call.query = { [key]: rest as QueryValue };
      }
    } else if (sep === "") {
      call.body = rest;
    } else {
      call.body = { [key]: rest };
    }
  }
  return client.request<unknown>(parts.method, parts.path, call as Call);
}

const prototype = UebermapsClient.prototype as unknown as Record<string, Caller>;
for (const [name, route] of OPS) {
  prototype[name] = function (this: UebermapsClient, ...args: unknown[]): Promise<unknown> {
    return dispatch(this, route, args);
  };
}

/** Convenience factory mirroring `new UebermapsClient(options)`. */
export function createClient(options: ClientOptions = {}): UebermapsClient {
  return new UebermapsClient(options);
}
