/**
 * Machine-readable manifest of every operation defined by the Spotify Web API
 * OpenAPI 3.0.3 document shipped in `specs/valid/apisguru-apis-spotify.com-1.0.0-openapi.json`.
 *
 * The table is the single source of truth shared by the SDK manifest
 * (`SDK_ENDPOINTS`), the semantic MCP server (`MCP_TOOLS`) and the test suite.
 */

/** HTTP verbs used by the Spotify Web API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** One OpenAPI operation: verb, templated path and stable operation id. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations in the OpenAPI document (88 operations). */
export const ENDPOINT_TABLE: readonly EndpointSpec[] = [
  { method: "GET", path: "/albums", operationId: "get-multiple-albums" },
  { method: "GET", path: "/albums/{id}", operationId: "get-an-album" },
  { method: "GET", path: "/albums/{id}/tracks", operationId: "get-an-albums-tracks" },
  { method: "GET", path: "/artists", operationId: "get-multiple-artists" },
  { method: "GET", path: "/artists/{id}", operationId: "get-an-artist" },
  { method: "GET", path: "/artists/{id}/albums", operationId: "get-an-artists-albums" },
  { method: "GET", path: "/artists/{id}/related-artists", operationId: "get-an-artists-related-artists" },
  { method: "GET", path: "/artists/{id}/top-tracks", operationId: "get-an-artists-top-tracks" },
  { method: "GET", path: "/audio-analysis/{id}", operationId: "get-audio-analysis" },
  { method: "GET", path: "/audio-features", operationId: "get-several-audio-features" },
  { method: "GET", path: "/audio-features/{id}", operationId: "get-audio-features" },
  { method: "GET", path: "/audiobooks", operationId: "get-multiple-audiobooks" },
  { method: "GET", path: "/audiobooks/{id}", operationId: "get-an-audiobook" },
  { method: "GET", path: "/audiobooks/{id}/chapters", operationId: "get-audiobook-chapters" },
  { method: "GET", path: "/browse/categories", operationId: "get-categories" },
  { method: "GET", path: "/browse/categories/{category_id}", operationId: "get-a-category" },
  { method: "GET", path: "/browse/categories/{category_id}/playlists", operationId: "get-a-categories-playlists" },
  { method: "GET", path: "/browse/featured-playlists", operationId: "get-featured-playlists" },
  { method: "GET", path: "/browse/new-releases", operationId: "get-new-releases" },
  { method: "GET", path: "/chapters", operationId: "get-several-chapters" },
  { method: "GET", path: "/chapters/{id}", operationId: "get-a-chapter" },
  { method: "GET", path: "/episodes", operationId: "get-multiple-episodes" },
  { method: "GET", path: "/episodes/{id}", operationId: "get-an-episode" },
  { method: "GET", path: "/markets", operationId: "get-available-markets" },
  { method: "GET", path: "/me", operationId: "get-current-users-profile" },
  { method: "DELETE", path: "/me/albums", operationId: "remove-albums-user" },
  { method: "GET", path: "/me/albums", operationId: "get-users-saved-albums" },
  { method: "PUT", path: "/me/albums", operationId: "save-albums-user" },
  { method: "GET", path: "/me/albums/contains", operationId: "check-users-saved-albums" },
  { method: "DELETE", path: "/me/audiobooks", operationId: "remove-audiobooks-user" },
  { method: "GET", path: "/me/audiobooks", operationId: "get-users-saved-audiobooks" },
  { method: "PUT", path: "/me/audiobooks", operationId: "save-audiobooks-user" },
  { method: "GET", path: "/me/audiobooks/contains", operationId: "check-users-saved-audiobooks" },
  { method: "DELETE", path: "/me/episodes", operationId: "remove-episodes-user" },
  { method: "GET", path: "/me/episodes", operationId: "get-users-saved-episodes" },
  { method: "PUT", path: "/me/episodes", operationId: "save-episodes-user" },
  { method: "GET", path: "/me/episodes/contains", operationId: "check-users-saved-episodes" },
  { method: "DELETE", path: "/me/following", operationId: "unfollow-artists-users" },
  { method: "GET", path: "/me/following", operationId: "get-followed" },
  { method: "PUT", path: "/me/following", operationId: "follow-artists-users" },
  { method: "GET", path: "/me/following/contains", operationId: "check-current-user-follows" },
  { method: "GET", path: "/me/player", operationId: "get-information-about-the-users-current-playback" },
  { method: "PUT", path: "/me/player", operationId: "transfer-a-users-playback" },
  { method: "GET", path: "/me/player/currently-playing", operationId: "get-the-users-currently-playing-track" },
  { method: "GET", path: "/me/player/devices", operationId: "get-a-users-available-devices" },
  { method: "POST", path: "/me/player/next", operationId: "skip-users-playback-to-next-track" },
  { method: "PUT", path: "/me/player/pause", operationId: "pause-a-users-playback" },
  { method: "PUT", path: "/me/player/play", operationId: "start-a-users-playback" },
  { method: "POST", path: "/me/player/previous", operationId: "skip-users-playback-to-previous-track" },
  { method: "GET", path: "/me/player/queue", operationId: "get-queue" },
  { method: "POST", path: "/me/player/queue", operationId: "add-to-queue" },
  { method: "GET", path: "/me/player/recently-played", operationId: "get-recently-played" },
  { method: "PUT", path: "/me/player/repeat", operationId: "set-repeat-mode-on-users-playback" },
  { method: "PUT", path: "/me/player/seek", operationId: "seek-to-position-in-currently-playing-track" },
  { method: "PUT", path: "/me/player/shuffle", operationId: "toggle-shuffle-for-users-playback" },
  { method: "PUT", path: "/me/player/volume", operationId: "set-volume-for-users-playback" },
  { method: "GET", path: "/me/playlists", operationId: "get-a-list-of-current-users-playlists" },
  { method: "DELETE", path: "/me/shows", operationId: "remove-shows-user" },
  { method: "GET", path: "/me/shows", operationId: "get-users-saved-shows" },
  { method: "PUT", path: "/me/shows", operationId: "save-shows-user" },
  { method: "GET", path: "/me/shows/contains", operationId: "check-users-saved-shows" },
  { method: "GET", path: "/me/top/{type}", operationId: "get-users-top-artists-and-tracks" },
  { method: "DELETE", path: "/me/tracks", operationId: "remove-tracks-user" },
  { method: "GET", path: "/me/tracks", operationId: "get-users-saved-tracks" },
  { method: "PUT", path: "/me/tracks", operationId: "save-tracks-user" },
  { method: "GET", path: "/me/tracks/contains", operationId: "check-users-saved-tracks" },
  { method: "GET", path: "/playlists/{playlist_id}", operationId: "get-playlist" },
  { method: "PUT", path: "/playlists/{playlist_id}", operationId: "change-playlist-details" },
  { method: "DELETE", path: "/playlists/{playlist_id}/followers", operationId: "unfollow-playlist" },
  { method: "PUT", path: "/playlists/{playlist_id}/followers", operationId: "follow-playlist" },
  { method: "GET", path: "/playlists/{playlist_id}/followers/contains", operationId: "check-if-user-follows-playlist" },
  { method: "GET", path: "/playlists/{playlist_id}/images", operationId: "get-playlist-cover" },
  { method: "PUT", path: "/playlists/{playlist_id}/images", operationId: "upload-custom-playlist-cover" },
  { method: "DELETE", path: "/playlists/{playlist_id}/tracks", operationId: "remove-tracks-playlist" },
  { method: "GET", path: "/playlists/{playlist_id}/tracks", operationId: "get-playlists-tracks" },
  { method: "POST", path: "/playlists/{playlist_id}/tracks", operationId: "add-tracks-to-playlist" },
  { method: "PUT", path: "/playlists/{playlist_id}/tracks", operationId: "reorder-or-replace-playlists-tracks" },
  { method: "GET", path: "/recommendations", operationId: "get-recommendations" },
  { method: "GET", path: "/recommendations/available-genre-seeds", operationId: "get-recommendation-genres" },
  { method: "GET", path: "/search", operationId: "search" },
  { method: "GET", path: "/shows", operationId: "get-multiple-shows" },
  { method: "GET", path: "/shows/{id}", operationId: "get-a-show" },
  { method: "GET", path: "/shows/{id}/episodes", operationId: "get-a-shows-episodes" },
  { method: "GET", path: "/tracks", operationId: "get-several-tracks" },
  { method: "GET", path: "/tracks/{id}", operationId: "get-track" },
  { method: "GET", path: "/users/{user_id}", operationId: "get-users-profile" },
  { method: "GET", path: "/users/{user_id}/playlists", operationId: "get-list-users-playlists" },
  { method: "POST", path: "/users/{user_id}/playlists", operationId: "create-playlist" },
];
