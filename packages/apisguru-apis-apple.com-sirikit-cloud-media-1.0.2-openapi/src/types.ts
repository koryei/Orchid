/**
 * Types mirroring the SiriKit Cloud Media OpenAPI 1.0.2 document.
 *
 * The document is heavily recursive (intents, resolution results, queues), so
 * leaf structures are modelled precisely and discriminated unions are kept
 * open with index signatures where the spec allows arbitrary extensions.
 */

/** Free-form JSON object as allowed by the spec's `type: object` schemas. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** JSON value accepted by request bodies of this API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

// ---- configuration --------------------------------------------------------

/** Endpoint configuration for a single extension capability. */
export interface ExtensionEndpointConfig {
  readonly hdr?: JsonObject;
  readonly url?: string;
}

/** Per-intent endpoint configuration advertised by the extension. */
export interface ExtensionIntentConfig {
  readonly addMedia?: ExtensionEndpointConfig & { readonly opt?: ReadonlyArray<"resolveMediaDestination" | "confirm"> };
  readonly hdr?: JsonObject;
  readonly playMedia: ExtensionEndpointConfig & {
    readonly opt?: ReadonlyArray<
      "resolvePlayShuffled" | "resolvePlaybackRepeatMode" | "resolvePlaybackQueueLocation" | "resolveResumePlayback"
    >;
  };
  readonly updateMediaAffinity?: ExtensionEndpointConfig & { readonly opt?: ReadonlyArray<"resolveAffinityType"> };
}

/** Media service endpoint configuration. */
export interface ExtensionMediaConfig {
  readonly queues?: {
    readonly hdr?: JsonObject;
    readonly playMedia?: { readonly hdr?: JsonObject; readonly url?: string };
    readonly updateActivity?: { readonly hdr?: JsonObject; readonly url?: string };
  };
}

/** Payload of `GET /configuration`. */
export interface ExtensionConfig {
  readonly hdr?: JsonObject;
  readonly intent: ExtensionIntentConfig;
  readonly media: ExtensionMediaConfig;
  readonly url?: string;
  readonly version: string;
}

/** Opaque entity tag used for conditional configuration requests. */
export type ExtensionConfigTag = string;

// ---- shared media primitives ---------------------------------------------

/** Identifier of a playable content item. */
export type ContentIdentifier = string;

/** Identifier of a playback queue. */
export type QueueIdentifier = string;

/** Attributes describing a playable content item. */
export interface ContentAttributes {
  readonly albumName?: string;
  readonly artistName?: string;
  readonly artwork?: { readonly url?: string };
  readonly composerName?: string;
  readonly durationInMillis?: number;
  readonly genreNames?: readonly string[];
  readonly name?: string;
  readonly trackNumber?: number;
}

/** A single item inside a playback queue. */
export interface Content {
  readonly attributes?: ContentAttributes;
  readonly control?: string;
  readonly identifier: ContentIdentifier;
  readonly isLive?: boolean;
  readonly playIndex?: number;
  readonly url?: string;
}

/** Media item kinds understood by Siri. */
export type MediaItemType =
  | "unknown"
  | "song"
  | "album"
  | "artist"
  | "genre"
  | "playlist"
  | "podcastShow"
  | "podcastEpisode"
  | "podcastPlaylist"
  | "musicStation"
  | "audioBook"
  | "movie"
  | "tvShow"
  | "tvShowEpisode"
  | "musicVideo"
  | "podcastStation"
  | "radioStation"
  | "station"
  | "music"
  | "algorithmicRadioStation"
  | "news";

/** A media item referenced by an intent. */
export interface MediaItem {
  readonly artist?: string;
  readonly identifier: string;
  readonly title?: string;
  readonly type: MediaItemType;
}

/** Reference to a well-known media collection. */
export type MediaReference = "unknown" | "currentlyPlaying" | "my";

/** Sort order applied to a media search. */
export type MediaSortOrder =
  | "unknown"
  | "newest"
  | "oldest"
  | "best"
  | "worst"
  | "popular"
  | "unpopular"
  | "trending"
  | "recommended";

/** Explicit date components. */
export interface ExplicitDateComponents {
  readonly calendarIdentifier?: string;
  readonly day?: number;
  readonly era?: number;
  readonly hour?: number;
  readonly minute?: number;
  readonly month?: number;
  readonly nanosecond?: number;
  readonly second?: number;
  readonly timeZone?: string;
  readonly year?: number;
}

/** Date expressed as a string pattern or explicit components. */
export type DateComponents = string | ExplicitDateComponents;

/** Inclusive date range used when searching by release date. */
export interface DateComponentsRange {
  readonly endDateComponents?: DateComponents;
  readonly startDateComponents?: DateComponents;
}

/** Structured media query carried by intents. */
export interface MediaSearch {
  readonly albumName?: string;
  readonly artistName?: string;
  readonly genreNames?: readonly string[];
  readonly mediaIdentifier?: string;
  readonly mediaName?: string;
  readonly mediaType?: MediaItemType;
  readonly moodNames?: readonly string[];
  readonly reference?: MediaReference;
  readonly releaseDate?: DateComponentsRange;
  readonly sortOrder?: MediaSortOrder;
}

/** Destination of an add-media intent. */
export interface MediaDestination {
  readonly mediaDestinationType: "library" | "playlist";
  readonly playlistName?: string;
}

/** Playback queue placement. */
export type PlaybackQueueLocation = "unknown" | "now" | "next" | "later";

/** Repeat mode for playback. */
export type PlaybackRepeatMode = "unknown" | "none" | "all" | "one";

/** Affinity the user expressed for a media item. */
export type MediaAffinityType = "unknown" | "like" | "dislike";

// ---- session --------------------------------------------------------------

/** Tunable limits for a session. */
export interface Constraints {
  readonly allowExplicitContent?: boolean;
  readonly maximumQueueSegmentItemCount?: number;
  readonly updateUserTasteProfile?: boolean;
}

/** User activity forwarded by Siri. */
export interface UserActivity {
  readonly activityType: string;
  readonly persistentIdentifier?: string;
  readonly title?: string;
  readonly userInfo?: JsonObject;
  readonly version: string;
}

/** Current player state. */
export interface PlayerContext {
  readonly activityIdentifier?: string;
  readonly contentIdentifier?: ContentIdentifier;
  readonly offsetInMillis?: number;
  readonly playbackSpeed?: number;
  readonly queueIdentifier?: QueueIdentifier;
}

/** Per-invocation session metadata. */
export interface Session {
  readonly constraints: Constraints;
  readonly deadline: string;
  readonly identifier: string;
  readonly playerContext?: PlayerContext;
  readonly requested: string;
  readonly version: string;
}

/** Timing metrics attached to an invocation response. */
export interface ExecutionMetrics {
  readonly completed?: string;
  readonly duration?: number;
  readonly received?: string;
}

/** Reference to a debugging service for an invocation. */
export type ServiceDebugReference = string;

// ---- intents --------------------------------------------------------------

/** Base intent shape; concrete intents narrow `class`. */
export interface Intent {
  readonly class: string;
  readonly identifier: string;
}

/** `AddMediaIntent` payload. */
export interface AddMediaIntent extends Intent {
  readonly class: "AddMediaIntent";
  readonly mediaDestination?: MediaDestination;
  readonly mediaItems?: readonly MediaItem[];
  readonly mediaSearch?: MediaSearch;
}

/** `PlayMediaIntent` payload. */
export interface PlayMediaIntent extends Intent {
  readonly class: "PlayMediaIntent";
  readonly mediaItems?: readonly MediaItem[];
  readonly mediaSearch?: MediaSearch;
  readonly playShuffled?: boolean;
  readonly playbackQueueLocation?: PlaybackQueueLocation;
  readonly playbackRepeatMode?: PlaybackRepeatMode;
  readonly playbackSpeed?: number;
  readonly resumePlayback?: boolean;
}

/** `UpdateMediaAffinityIntent` payload. */
export interface UpdateMediaAffinityIntent extends Intent {
  readonly class: "UpdateMediaAffinityIntent";
  readonly affinityType?: MediaAffinityType;
  readonly mediaItems?: readonly MediaItem[];
  readonly mediaSearch?: MediaSearch;
}

/** Response codes for `AddMediaIntent`. */
export type AddMediaIntentResponseCode =
  | "unspecified"
  | "ready"
  | "inProgress"
  | "success"
  | "failure"
  | "failureRequiringAppLaunch";

/** Response codes for `PlayMediaIntent`. */
export type PlayMediaIntentResponseCode =
  | "unspecified"
  | "success"
  | "failure"
  | "failureRequiringAppLaunch"
  | "failureUnknownMediaType"
  | "failureNoUnplayedContent"
  | "failureRestrictedContent";

/** Response codes for `UpdateMediaAffinityIntent`. */
export type UpdateMediaAffinityIntentResponseCode =
  | "unspecified"
  | "inProgress"
  | "success"
  | "failure"
  | "failureRequiringAppLaunch";

/** Base intent response shape. */
export interface IntentResponse {
  readonly class: string;
  readonly userActivity: UserActivity;
}

/** `AddMediaIntent` resolution outcome. */
export interface AddMediaIntentResponse extends IntentResponse {
  readonly class: "AddMediaIntentResponse";
  readonly code: AddMediaIntentResponseCode;
}

/** `PlayMediaIntent` resolution outcome. */
export interface PlayMediaIntentResponse extends IntentResponse {
  readonly class: "PlayMediaIntentResponse";
  readonly code: PlayMediaIntentResponseCode;
}

/** `UpdateMediaAffinityIntent` resolution outcome. */
export interface UpdateMediaAffinityIntentResponse extends IntentResponse {
  readonly class: "UpdateMediaAffinityIntentResponse";
  readonly code: UpdateMediaAffinityIntentResponseCode;
}

/** Base resolution result shape. */
export interface IntentResolutionResult {
  readonly class: string;
  readonly needsValue?: JsonObject;
  readonly notRequired?: JsonObject;
  readonly unsupported?: JsonObject;
}

/** Resolution result for a boolean parameter. */
export interface BooleanResolutionResult extends IntentResolutionResult {
  readonly class: "BooleanResolutionResult";
  readonly confirmationRequired?: { readonly valueToConfirm: boolean };
  readonly success?: { readonly resolvedValue: boolean };
}

/** Resolution result for a media destination. */
export interface AddMediaMediaDestinationResolutionResult extends IntentResolutionResult {
  readonly class: "AddMediaMediaDestinationResolutionResult";
  readonly confirmationRequired?: { readonly mediaDestinationToConfirm: MediaDestination };
  readonly disambiguation?: { readonly mediaDestinationsToDisambiguate: readonly MediaDestination[] };
  readonly success?: { readonly resolvedMediaDestination: MediaDestination };
  readonly unsupported?: { readonly reason?: "playlistNameNotFound" | "playlistNotEditable" };
}

/** Reasons a media item cannot be handled. */
export type AddMediaMediaItemUnsupportedReason =
  | "loginRequired"
  | "subscriptionRequired"
  | "unsupportedMediaType"
  | "explicitContentSettings"
  | "restrictedContent"
  | "regionRestriction";

/** Reasons an update-affinity media item cannot be handled. */
export type UpdateMediaAffinityMediaItemUnsupportedReason =
  | "loginRequired"
  | "subscriptionRequired"
  | "unsupportedMediaType"
  | "explicitContentSettings";

/** Resolution result for a media item of an add-media intent. */
export interface AddMediaMediaItemResolutionResult extends IntentResolutionResult {
  readonly class: "AddMediaMediaItemResolutionResult";
  readonly confirmationRequired?: { readonly mediaItemToConfirm: MediaItem };
  readonly disambiguation?: { readonly mediaItemsToDisambiguate: readonly MediaItem[] };
  readonly success?: { readonly resolvedMediaItem: MediaItem };
  readonly unsupported?: { readonly reason?: AddMediaMediaItemUnsupportedReason };
}

/** Resolution result for a media item of a play-media intent. */
export interface PlayMediaMediaItemResolutionResult extends IntentResolutionResult {
  readonly class: "PlayMediaMediaItemResolutionResult";
  readonly confirmationRequired?: { readonly mediaItemToConfirm: MediaItem };
  readonly disambiguation?: { readonly mediaItemsToDisambiguate: readonly MediaItem[] };
  readonly success?: { readonly resolvedMediaItem: MediaItem };
  readonly unsupported?: { readonly reason?: AddMediaMediaItemUnsupportedReason };
}

/** Resolution result for a media item of an update-affinity intent. */
export interface UpdateMediaAffinityMediaItemResolutionResult extends IntentResolutionResult {
  readonly class: "UpdateMediaAffinityMediaItemResolutionResult";
  readonly confirmationRequired?: { readonly mediaItemToConfirm: MediaItem };
  readonly disambiguation?: { readonly mediaItemsToDisambiguate: readonly MediaItem[] };
  readonly success?: { readonly resolvedMediaItem: MediaItem };
  readonly unsupported?: { readonly reason?: UpdateMediaAffinityMediaItemUnsupportedReason };
}

/** Resolution result for a media affinity type. */
export interface MediaAffinityTypeResolutionResult extends IntentResolutionResult {
  readonly class: "MediaAffinityTypeResolutionResult";
  readonly confirmationRequired?: { readonly mediaAffinityTypeToConfirm: MediaAffinityType };
  readonly success?: { readonly resolvedMediaAffinityType: MediaAffinityType };
}

/** Resolution result for a playback queue location. */
export interface PlaybackQueueLocationResolutionResult extends IntentResolutionResult {
  readonly class: "PlaybackQueueLocationResolutionResult";
  readonly confirmationRequired?: { readonly playbackQueueLocationToConfirm: PlaybackQueueLocation };
  readonly success?: { readonly resolvedPlaybackQueueLocation: PlaybackQueueLocation };
}

/** Resolution result for a playback repeat mode. */
export interface PlaybackRepeatModeResolutionResult extends IntentResolutionResult {
  readonly class: "PlaybackRepeatModeResolutionResult";
  readonly confirmationRequired?: { readonly playbackRepeatModeToConfirm: PlaybackRepeatMode };
  readonly success?: { readonly resolvedPlaybackRepeatMode: PlaybackRepeatMode };
}

// ---- invocations ----------------------------------------------------------

/** Base invocation envelope sent by Siri. */
export interface Invocation {
  readonly method: string;
  readonly params: JsonObject | null;
  readonly session?: Session;
}

/** `AddMediaIntentHandling` invocation. */
export interface AddMediaIntentHandlingInvocation extends Invocation {
  readonly method:
    | "AddMediaIntentHandling.resolveMediaItems"
    | "AddMediaIntentHandling.resolveMediaDestination"
    | "AddMediaIntentHandling.confirm"
    | "AddMediaIntentHandling.handle";
  readonly params: { readonly intent: AddMediaIntent };
}

/** `PlayMediaIntentHandling` invocation. */
export interface PlayMediaIntentHandlingInvocation extends Invocation {
  readonly method:
    | "PlayMediaIntentHandling.resolveMediaItems"
    | "PlayMediaIntentHandling.resolvePlayShuffled"
    | "PlayMediaIntentHandling.resolvePlaybackQueueLocation"
    | "PlayMediaIntentHandling.resolvePlaybackRepeatMode"
    | "PlayMediaIntentHandling.resolveResumePlayback"
    | "PlayMediaIntentHandling.handle";
  readonly params: { readonly intent: PlayMediaIntent };
}

/** `UpdateMediaAffinityIntentHandling` invocation. */
export interface UpdateMediaAffinityIntentHandlingInvocation extends Invocation {
  readonly method:
    | "UpdateMediaAffinityIntentHandling.resolveMediaItems"
    | "UpdateMediaAffinityIntentHandling.resolveAffinityType"
    | "UpdateMediaAffinityIntentHandling.handle";
  readonly params: { readonly intent: UpdateMediaAffinityIntent };
}

/** Reasons a protocol exception is raised. */
export type ProtocolExceptionReason =
  | "unsupported"
  | "unauthorized"
  | "unexpected"
  | "invalid"
  | "unparseable"
  | "deprecated"
  | "internal"
  | "complex"
  | "busy";

/** Out-of-band error reported inside an invocation response array. */
export interface ProtocolException {
  readonly code?: number;
  readonly methodIndex?: number;
  readonly methodName?: string;
  readonly reason: ProtocolExceptionReason;
  readonly retryWithDelay?: number;
  readonly trace?: readonly string[];
}

/** Base invocation response envelope. */
export interface InvocationResponse {
  readonly debug?: ServiceDebugReference;
  readonly method: string;
  readonly metrics?: ExecutionMetrics;
  readonly result: JsonObject | null;
}

/** Response to a protocol-level failure. */
export interface ProtocolExceptionInvocationResponse extends InvocationResponse {
  readonly method: "ProtocolException";
  readonly exception: ProtocolException;
}

/** Response to `AddMediaIntentHandling.confirm`. */
export interface AddMediaIntentHandlingConfirmInvocationResponse extends InvocationResponse {
  readonly method: "AddMediaIntentHandling.confirm";
  readonly result: { readonly response: AddMediaIntentResponse };
}

/** Response to `AddMediaIntentHandling.handle`. */
export interface AddMediaIntentHandlingHandleInvocationResponse extends InvocationResponse {
  readonly method: "AddMediaIntentHandling.handle";
  readonly result: { readonly response: AddMediaIntentResponse };
}

/** Response to `AddMediaIntentHandling.resolveMediaDestination`. */
export interface AddMediaIntentHandlingResolveMediaDestinationInvocationResponse extends InvocationResponse {
  readonly method: "AddMediaIntentHandling.resolveMediaDestination";
  readonly result: { readonly resolutionResult: AddMediaMediaDestinationResolutionResult };
}

/** Response to `AddMediaIntentHandling.resolveMediaItems`. */
export interface AddMediaIntentHandlingResolveMediaItemsInvocationResponse extends InvocationResponse {
  readonly method: "AddMediaIntentHandling.resolveMediaItems";
  readonly result: { readonly resolutionResult: readonly AddMediaMediaItemResolutionResult[] };
}

/** Response to `PlayMediaIntentHandling.handle`. */
export interface PlayMediaIntentHandlingHandleInvocationResponse extends InvocationResponse {
  readonly method: "PlayMediaIntentHandling.handle";
  readonly result: { readonly response: PlayMediaIntentResponse };
}

/** Response to `PlayMediaIntentHandling.resolveMediaItems`. */
export interface PlayMediaIntentHandlingResolveMediaItemsInvocationResponse extends InvocationResponse {
  readonly method: "PlayMediaIntentHandling.resolveMediaItems";
  readonly result: { readonly resolutionResult: readonly PlayMediaMediaItemResolutionResult[] };
}

/** Response to `PlayMediaIntentHandling.resolvePlayShuffled`. */
export interface PlayMediaIntentHandlingResolvePlayShuffledInvocationResponse extends InvocationResponse {
  readonly method: "PlayMediaIntentHandling.resolvePlayShuffled";
  readonly result: { readonly resolutionResult: BooleanResolutionResult };
}

/** Response to `PlayMediaIntentHandling.resolvePlaybackQueueLocation`. */
export interface PlayMediaIntentHandlingResolvePlaybackQueueLocationInvocationResponse extends InvocationResponse {
  readonly method: "PlayMediaIntentHandling.resolvePlaybackQueueLocation";
  readonly result: { readonly resolutionResult: PlaybackQueueLocationResolutionResult };
}

/** Response to `PlayMediaIntentHandling.resolvePlaybackRepeatMode`. */
export interface PlayMediaIntentHandlingResolvePlaybackRepeatModeInvocationResponse extends InvocationResponse {
  readonly method: "PlayMediaIntentHandling.resolvePlaybackRepeatMode";
  readonly result: { readonly resolutionResult: PlaybackRepeatModeResolutionResult };
}

/** Response to `PlayMediaIntentHandling.resolveResumePlayback`. */
export interface PlayMediaIntentHandlingResolveResumePlaybackInvocationResponse extends InvocationResponse {
  readonly method: "PlayMediaIntentHandling.resolveResumePlayback";
  readonly result: { readonly resolutionResult: BooleanResolutionResult };
}

/** Response to `UpdateMediaAffinityIntentHandling.handle`. */
export interface UpdateMediaAffinityIntentHandlingHandleInvocationResponse extends InvocationResponse {
  readonly method: "UpdateMediaAffinityIntentHandling.handle";
  readonly result: { readonly response: UpdateMediaAffinityIntentResponse };
}

/** Response to `UpdateMediaAffinityIntentHandling.resolveAffinityType`. */
export interface UpdateMediaAffinityIntentHandlingResolveAffinityTypeInvocationResponse extends InvocationResponse {
  readonly method: "UpdateMediaAffinityIntentHandling.resolveAffinityType";
  readonly result: { readonly resolutionResult: MediaAffinityTypeResolutionResult };
}

/** Response to `UpdateMediaAffinityIntentHandling.resolveMediaItems`. */
export interface UpdateMediaAffinityIntentHandlingResolveMediaItemsInvocationResponse extends InvocationResponse {
  readonly method: "UpdateMediaAffinityIntentHandling.resolveMediaItems";
  readonly result: { readonly resolutionResult: readonly UpdateMediaAffinityMediaItemResolutionResult[] };
}

/** Any invocation response returned by `POST /intent/addMedia`. */
export type AddMediaIntentHandlingInvocationResponse =
  | AddMediaIntentHandlingResolveMediaItemsInvocationResponse
  | AddMediaIntentHandlingResolveMediaDestinationInvocationResponse
  | AddMediaIntentHandlingConfirmInvocationResponse
  | AddMediaIntentHandlingHandleInvocationResponse
  | ProtocolExceptionInvocationResponse;

/** Any invocation response returned by `POST /intent/playMedia`. */
export type PlayMediaIntentHandlingInvocationResponse =
  | PlayMediaIntentHandlingResolveMediaItemsInvocationResponse
  | PlayMediaIntentHandlingResolvePlayShuffledInvocationResponse
  | PlayMediaIntentHandlingResolvePlaybackQueueLocationInvocationResponse
  | PlayMediaIntentHandlingResolvePlaybackRepeatModeInvocationResponse
  | PlayMediaIntentHandlingResolveResumePlaybackInvocationResponse
  | PlayMediaIntentHandlingHandleInvocationResponse
  | ProtocolExceptionInvocationResponse;

/** Any invocation response returned by `POST /intent/updateMediaAffinity`. */
export type UpdateMediaAffinityIntentHandlingInvocationResponse =
  | UpdateMediaAffinityIntentHandlingResolveMediaItemsInvocationResponse
  | UpdateMediaAffinityIntentHandlingResolveAffinityTypeInvocationResponse
  | UpdateMediaAffinityIntentHandlingHandleInvocationResponse
  | ProtocolExceptionInvocationResponse;

// ---- queues ---------------------------------------------------------------

/** Control scheme describing how a queue is driven. */
export type PlayMediaControlScheme =
  | "custom"
  | "onDemand"
  | "internetRadio"
  | "liveStreaming"
  | "audioBook"
  | "podcast"
  | "advertisement";

/** Activity reporting cadence for a control scheme. */
export interface PlayMediaControlActivity {
  readonly playElapsed?: number;
  readonly playElapsedInterval?: number;
  readonly playPaused?: number;
}

/** Commands a control scheme supports. */
export interface PlayMediaControlCommandSet {
  readonly bookmarkTrack?: boolean;
  readonly dislikeTrack?: boolean;
  readonly likeTrack?: boolean;
  readonly nextTrack?: boolean;
  readonly preferSkipBackward?: boolean;
  readonly preferSkipForward?: boolean;
  readonly previousTrack?: boolean;
  readonly seekToPlaybackPosition?: boolean;
  readonly skipBackward?: boolean;
  readonly skipForward?: boolean;
}

/** Control description for a queue segment. */
export interface PlayMediaControl {
  readonly activity?: PlayMediaControlActivity;
  readonly commands?: PlayMediaControlCommandSet;
  readonly scheme: PlayMediaControlScheme;
}

/** Mapping of queue control names (including `default`) to controls. */
export interface QueueControlMapping {
  readonly default: PlayMediaControl;
  readonly [control: string]: PlayMediaControl;
}

/** Insertion pointer into a queue. */
export interface QueueInsertPointer {
  readonly afterIdentifier?: ContentIdentifier;
  readonly replace?: boolean;
}

/** Playback pointer into a queue. */
export interface QueuePlayPointer {
  readonly contentIdentifier?: ContentIdentifier;
  readonly offsetInMillis?: number;
}

/** A playback queue returned by the media service. */
export interface Queue {
  readonly content: readonly Content[];
  readonly contentItemsCount?: number | null;
  readonly controls?: QueueControlMapping;
  readonly identifier: QueueIdentifier;
  readonly insertPointer?: QueueInsertPointer;
  readonly nextContentUrl?: string | null;
  readonly playPointer?: QueuePlayPointer;
  readonly prerollSeconds?: number;
  readonly previousContentUrl?: string | null;
  readonly skipsRemaining?: number | null;
  readonly version: string;
}

/** Request body of `POST /queues/playMedia`. */
export interface PlayMediaRequest {
  readonly constraints: Constraints;
  readonly userActivity: UserActivity;
  readonly version: string;
}

/** Events reported back to the media service. */
export type QueueActivityReportEvent =
  | "local.playing.elapsed"
  | "local.playing.paused"
  | "local.playing.continued"
  | "local.playing.scrub"
  | "local.playing.fastForward"
  | "local.playing.fastRewind"
  | "local.playing.transitioned.naturally"
  | "local.playing.transitioned.skip_next"
  | "local.playing.transitioned.skip_previous"
  | "local.playing.transitioned.queue_replaced"
  | "local.stopped.naturally"
  | "local.stopped.skip_past_end"
  | "local.command.like"
  | "local.command.dislike"
  | "local.command.bookmark";

/** Request body of `POST /queues/updateActivity`. */
export interface UpdateActivityRequest {
  readonly constraints: Constraints;
  readonly nowPlaying?: PlayerContext;
  readonly previouslyPlaying?: PlayerContext;
  readonly report: QueueActivityReportEvent;
  readonly timestamp: string;
  readonly userActivity: UserActivity;
  readonly version: string;
}

/** Response body of `POST /queues/updateActivity`. */
export interface UpdateActivityResponse {
  readonly queue?: Queue;
  readonly userActivity?: UserActivity;
}
