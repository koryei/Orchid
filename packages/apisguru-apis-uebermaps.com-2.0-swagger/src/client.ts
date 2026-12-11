/**
 * Zero-dependency TypeScript SDK for the uebermaps API v2
 * (`apisguru-apis-uebermaps.com-2.0-swagger`).
 *
 * Every operation is declared once in the {@link OPS} table; {@link SDK_ENDPOINTS}
 * and the client methods are driven from it, so 100% OpenAPI endpoint parity is
 * preserved without per-endpoint transport boilerplate.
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
 * Operation table: `operationId -> [method, path]`. Its insertion order defines
 * the order of {@link SDK_ENDPOINTS}.
 */
const OPS: Record<string, readonly [string, string]> = {
  updateAccount: ["PATCH", "/account"],
  deleteAttachment: ["DELETE", "/attachments/{id}"],
  signIn: ["POST", "/authentication"],
  listCollaboratorInvitations: ["GET", "/collaborator_invitations"],
  inviteCollaborator: ["POST", "/collaborator_invitations"],
  deleteCollaboratorInvitation: ["DELETE", "/collaborator_invitations/{id}"],
  getCollaboratorInvitation: ["GET", "/collaborator_invitations/{id}"],
  acceptCollaboratorInvitation: ["PATCH", "/collaborator_invitations/{id}"],
  deleteComment: ["DELETE", "/comments/{id}"],
  updateComment: ["PATCH", "/comments/{id}"],
  listMyEvents: ["GET", "/events"],
  deleteEvent: ["DELETE", "/events/{id}"],
  getEvent: ["GET", "/events/{id}"],
  updateEvent: ["PATCH", "/events/{id}"],
  listMyMaps: ["GET", "/maps"],
  createMap: ["POST", "/maps"],
  searchMaps: ["GET", "/maps/search"],
  deleteMap: ["DELETE", "/maps/{id}"],
  getMap: ["GET", "/maps/{id}"],
  updateMap: ["PATCH", "/maps/{id}"],
  listMapAttachments: ["GET", "/maps/{id}/attachments"],
  uploadMapAttachment: ["POST", "/maps/{id}/attachments"],
  listMapCollaborators: ["GET", "/maps/{id}/collaborators/"],
  deleteMapCollaborator: ["DELETE", "/maps/{id}/collaborators/{user_id}"],
  updateMapCollaborator: ["PATCH", "/maps/{id}/collaborators/{user_id}"],
  listMapComments: ["GET", "/maps/{id}/comments"],
  createMapComment: ["POST", "/maps/{id}/comments"],
  listMapRespots: ["GET", "/maps/{id}/respots"],
  listMapSpots: ["GET", "/maps/{id}/spots"],
  createMapSpot: ["POST", "/maps/{id}/spots"],
  unsubscribeFromMap: ["DELETE", "/maps/{id}/subscriptions"],
  listMapSubscriptions: ["GET", "/maps/{id}/subscriptions"],
  getSpot: ["GET", "/maps/{map_id}/spots/{id}"],
  deleteRespotFromMap: ["DELETE", "/maps/{map_id}/spots/{spot_id}/respot"],
  listRespotMaps: ["GET", "/respot_maps"],
  deleteRespot: ["DELETE", "/respots/{id}"],
  getRespot: ["GET", "/respots/{id}"],
  getMapShareToken: ["GET", "/share/map/{id}"],
  listMySpots: ["GET", "/spots"],
  searchSpots: ["GET", "/spots/search"],
  deleteSpot: ["DELETE", "/spots/{id}"],
  updateSpot: ["PATCH", "/spots/{id}"],
  listSpotAttachments: ["GET", "/spots/{id}/attachments"],
  uploadSpotAttachment: ["POST", "/spots/{id}/attachments"],
  listSpotComments: ["GET", "/spots/{id}/comments"],
  createSpotComment: ["POST", "/spots/{id}/comments"],
  listSpotEvents: ["GET", "/spots/{id}/events"],
  createSpotEvent: ["POST", "/spots/{id}/events"],
  respotSpot: ["POST", "/spots/{id}/respots"],
  listSubscriptions: ["GET", "/subscriptions"],
  createSubscription: ["POST", "/subscriptions"],
  listLatestMaps: ["GET", "/trends/latest"],
  listRecommendedMaps: ["GET", "/trends/recommended"],
  searchUsers: ["GET", "/users/search"],
  getUser: ["GET", "/users/{id}"],
  listUserMaps: ["GET", "/users/{user_id}/maps"],
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(OPS).map(
  ([operationId, op]) => ({ method: op[0], path: op[1], operationId })
);

/** Typed client for the uebermaps API v2. */
export class UebermapsClient extends HttpClient {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  /** Dispatch one operation of the {@link OPS} table. */
  private op<T>(operationId: string, call: Call = {}): Promise<T> {
    const entry = OPS[operationId];
    if (entry === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.request<T>(entry[0], entry[1], call);
  }

  /** Update account. */
  updateAccount(attributes: UserEditable): Promise<User> {
    return this.op<User>("updateAccount", { body: { user: attributes } });
  }

  /** Delete attachment. */
  deleteAttachment(id: number): Promise<Attachment> {
    return this.op<Attachment>("deleteAttachment", { path: { id } });
  }

  /** Sign in user. */
  signIn(credentials: UserAuthentication): Promise<UserFullProfile> {
    return this.op<UserFullProfile>("signIn", { body: { user: credentials } });
  }

  /** List your collaborator invitations. */
  listCollaboratorInvitations(): Promise<CollaboratorInvitation[]> {
    return this.op<CollaboratorInvitation[]>("listCollaboratorInvitations");
  }

  /** Invite user to collaborate on map. */
  inviteCollaborator(payload: CollaboratorInvitationCreate): Promise<CollaboratorInvitation> {
    return this.op<CollaboratorInvitation>("inviteCollaborator", { body: payload });
  }

  /** Delete collaborator invitation. */
  deleteCollaboratorInvitation(id: number): Promise<CollaboratorInvitation> {
    return this.op<CollaboratorInvitation>("deleteCollaboratorInvitation", { path: { id } });
  }

  /** Show collaborator invitation. */
  getCollaboratorInvitation(id: number): Promise<CollaboratorInvitation> {
    return this.op<CollaboratorInvitation>("getCollaboratorInvitation", { path: { id } });
  }

  /** Accept collaborator invitation. */
  acceptCollaboratorInvitation(id: number): Promise<CollaboratorInvitation> {
    return this.op<CollaboratorInvitation>("acceptCollaboratorInvitation", { path: { id } });
  }

  /** Delete comment. */
  deleteComment(id: number): Promise<Comment> {
    return this.op<Comment>("deleteComment", { path: { id } });
  }

  /** Update comment. */
  updateComment(id: number, attributes: CommentEditable): Promise<Comment> {
    return this.op<Comment>("updateComment", { path: { id }, body: { comment: attributes } });
  }

  /** List your own events. */
  listMyEvents(filters: EventFilters = {}): Promise<Event[]> {
    return this.op<Event[]>("listMyEvents", { query: { ...filters } });
  }

  /** Delete event. */
  deleteEvent(id: number): Promise<Event> {
    return this.op<Event>("deleteEvent", { path: { id } });
  }

  /** Get event. */
  getEvent(id: number): Promise<Event> {
    return this.op<Event>("getEvent", { path: { id } });
  }

  /** Update event. */
  updateEvent(id: number, attributes: EventEditable): Promise<MapResource> {
    return this.op<MapResource>("updateEvent", { path: { id }, body: { event: attributes } });
  }

  /** List your own maps. */
  listMyMaps(): Promise<MapResource[]> {
    return this.op<MapResource[]>("listMyMaps");
  }

  /** Create map. */
  createMap(attributes: MapEditable): Promise<MapResource> {
    return this.op<MapResource>("createMap", { body: { map: attributes } });
  }

  /** Search maps. */
  searchMaps(filters: GeoSearch = {}): Promise<MapResource> {
    return this.op<MapResource>("searchMaps", { query: { ...filters } });
  }

  /** Delete map. */
  deleteMap(id: number): Promise<MapResource> {
    return this.op<MapResource>("deleteMap", { path: { id } });
  }

  /** Get map. */
  getMap(id: number): Promise<MapWithRelation> {
    return this.op<MapWithRelation>("getMap", { path: { id } });
  }

  /** Update map. */
  updateMap(id: number, attributes: MapEditable): Promise<MapResource> {
    return this.op<MapResource>("updateMap", { path: { id }, body: { map: attributes } });
  }

  /** List attachments for a given map. */
  listMapAttachments(id: number): Promise<Attachment[]> {
    return this.op<Attachment[]>("listMapAttachments", { path: { id } });
  }

  /** Upload map attachment (base64 encoded image). */
  uploadMapAttachment(id: number, image: string): Promise<Attachment> {
    return this.op<Attachment>("uploadMapAttachment", {
      path: { id },
      body: { attachment: image },
    });
  }

  /** List collaborators of a map. */
  listMapCollaborators(id: number): Promise<Collaborator[]> {
    return this.op<Collaborator[]>("listMapCollaborators", { path: { id } });
  }

  /** Delete collaboration. */
  deleteMapCollaborator(id: number, userId: number): Promise<Collaborator> {
    return this.op<Collaborator>("deleteMapCollaborator", { path: { id, user_id: userId } });
  }

  /** Update collaborator. */
  updateMapCollaborator(
    id: number,
    userId: number,
    attributes: CollaboratorEditable
  ): Promise<Collaborator> {
    return this.op<Collaborator>("updateMapCollaborator", {
      path: { id, user_id: userId },
      body: { collaborator: attributes },
    });
  }

  /** List comments for a given map. */
  listMapComments(id: number): Promise<Comment[]> {
    return this.op<Comment[]>("listMapComments", { path: { id } });
  }

  /** Create map comment. */
  createMapComment(id: number, attributes: CommentEditable): Promise<Comment> {
    return this.op<Comment>("createMapComment", { path: { id }, body: { comment: attributes } });
  }

  /** List respots of a map. */
  listMapRespots(id: number): Promise<Respot[]> {
    return this.op<Respot[]>("listMapRespots", { path: { id } });
  }

  /** List spots for a given map. */
  listMapSpots(id: number, filters: SpotFilters = {}): Promise<Spot[]> {
    return this.op<Spot[]>("listMapSpots", { path: { id }, query: { order: filters.order } });
  }

  /** Create spot. */
  createMapSpot(id: number, attributes: SpotEditable): Promise<Spot> {
    return this.op<Spot>("createMapSpot", { path: { id }, body: { spot: attributes } });
  }

  /** Unsubscribe from map. */
  unsubscribeFromMap(id: number): Promise<Subscription> {
    return this.op<Subscription>("unsubscribeFromMap", { path: { id } });
  }

  /** List subscriptions for a given map. */
  listMapSubscriptions(id: number): Promise<Subscription[]> {
    return this.op<Subscription[]>("listMapSubscriptions", { path: { id } });
  }

  /** Get spot. */
  getSpot(mapId: number, id: number): Promise<Spot> {
    return this.op<Spot>("getSpot", { path: { map_id: mapId, id } });
  }

  /** Delete respot from map by spot id. */
  deleteRespotFromMap(mapId: number, spotId: number): Promise<Respot> {
    return this.op<Respot>("deleteRespotFromMap", { path: { map_id: mapId, spot_id: spotId } });
  }

  /** List maps that user can respot to. */
  listRespotMaps(): Promise<MapResource[]> {
    return this.op<MapResource[]>("listRespotMaps");
  }

  /** Delete respot. */
  deleteRespot(id: number): Promise<Respot> {
    return this.op<Respot>("deleteRespot", { path: { id } });
  }

  /** Get respot. */
  getRespot(id: number): Promise<Respot> {
    return this.op<Respot>("getRespot", { path: { id } });
  }

  /** Get secret access token to share map. */
  getMapShareToken(id: number): Promise<MapWithAuthToken> {
    return this.op<MapWithAuthToken>("getMapShareToken", { path: { id } });
  }

  /** List your own spots. */
  listMySpots(filters: SpotFilters = {}): Promise<Spot[]> {
    return this.op<Spot[]>("listMySpots", { query: { order: filters.order } });
  }

  /** Search spots. */
  searchSpots(filters: GeoSearch = {}): Promise<Spot> {
    return this.op<Spot>("searchSpots", { query: { ...filters } });
  }

  /** Delete spot. */
  deleteSpot(id: number): Promise<Spot> {
    return this.op<Spot>("deleteSpot", { path: { id } });
  }

  /** Update spot. */
  updateSpot(id: number, attributes: SpotEditable): Promise<Spot> {
    return this.op<Spot>("updateSpot", { path: { id }, body: { spot: attributes } });
  }

  /** List attachments for a given spot. */
  listSpotAttachments(id: number): Promise<Attachment[]> {
    return this.op<Attachment[]>("listSpotAttachments", { path: { id } });
  }

  /** Upload spot attachment (base64 encoded image). */
  uploadSpotAttachment(id: number, image: string): Promise<Attachment> {
    return this.op<Attachment>("uploadSpotAttachment", {
      path: { id },
      body: { attachment: image },
    });
  }

  /** List comments for a given spot. */
  listSpotComments(id: number): Promise<Comment[]> {
    return this.op<Comment[]>("listSpotComments", { path: { id } });
  }

  /** Create spot comment. */
  createSpotComment(id: number, attributes: CommentEditable): Promise<Comment> {
    return this.op<Comment>("createSpotComment", { path: { id }, body: { comment: attributes } });
  }

  /** List events for a given spot. */
  listSpotEvents(id: number, filters: EventFilters = {}): Promise<Event[]> {
    return this.op<Event[]>("listSpotEvents", { path: { id }, query: { ...filters } });
  }

  /** Create event. */
  createSpotEvent(id: number, attributes: EventEditable): Promise<Event> {
    return this.op<Event>("createSpotEvent", { path: { id }, body: { event: attributes } });
  }

  /** Respot a spot onto a map. */
  respotSpot(id: number, mapId: number): Promise<Respot> {
    return this.op<Respot>("respotSpot", { path: { id }, body: mapId });
  }

  /** List subscriptions. */
  listSubscriptions(filters: SubscriptionFilters = {}): Promise<Subscription[]> {
    return this.op<Subscription[]>("listSubscriptions", { query: { ...filters } });
  }

  /** Create map subscription. */
  createSubscription(mapId: number): Promise<Subscription> {
    return this.op<Subscription>("createSubscription", { body: mapId });
  }

  /** List latest maps. */
  listLatestMaps(): Promise<MapResource[]> {
    return this.op<MapResource[]>("listLatestMaps");
  }

  /** List recommended maps. */
  listRecommendedMaps(): Promise<MapResource[]> {
    return this.op<MapResource[]>("listRecommendedMaps");
  }

  /** Search users. */
  searchUsers(q?: string): Promise<User> {
    return this.op<User>("searchUsers", { query: { q } });
  }

  /** Get user profile. */
  getUser(id: number): Promise<User> {
    return this.op<User>("getUser", { path: { id } });
  }

  /** List maps for a given user. */
  listUserMaps(userId: number): Promise<MapResource[]> {
    return this.op<MapResource[]>("listUserMaps", { path: { user_id: userId } });
  }
}

/** Convenience factory mirroring `new UebermapsClient(options)`. */
export function createClient(options: ClientOptions = {}): UebermapsClient {
  return new UebermapsClient(options);
}
