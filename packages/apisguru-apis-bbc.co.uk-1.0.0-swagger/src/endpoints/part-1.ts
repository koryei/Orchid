/**
 * OpenAPI operation table, part 1 of 2.
 *
 * Each row is `[METHOD, path, operationId]`. The SDK and the MCP server are
 * both generated from this table, so a row is the single source of truth for
 * one operation of the Radio & Music Services API.
 */
export const ENDPOINTS_PART_1 = [
  ["GET", "/broadcasts", "getBroadcasts"],
  ["GET", "/broadcasts/latest", "getBroadcastsLatest"],
  ["GET", "/broadcasts/{pid}", "getBroadcastByPid"],
  ["GET", "/categories", "getCategories"],
  ["GET", "/categories/{id}", "getCategoryById"],
  ["GET", "/collections/{pid}/members", "getCollectionMembers"],
  ["GET", "/experience/homepage", "getExperienceHomepage"],
  ["GET", "/music/popular/artists", "getMusicPopularArtists"],
  ["GET", "/music/popular/artists/{id}", "getMusicPopularArtistById"],
  ["GET", "/music/popular/playlists", "getMusicPopularPlaylists"],
  ["GET", "/music/popular/playlists/{id}", "getMusicPopularPlaylistById"],
  ["GET", "/music/popular/tracks", "getMusicPopularTracks"],
  ["GET", "/music/popular/tracks/{id}", "getMusicPopularTrackById"],
  ["DELETE", "/my/categories/follows", "deleteMyCategoriesFollows"],
  ["GET", "/my/categories/follows", "getMyCategoriesFollows"],
  ["POST", "/my/categories/follows", "postMyCategoriesFollows"],
  ["GET", "/my/music/export", "getMusicExport"],
  ["GET", "/my/music/exports/jobs", "getMusicExportJobs"],
  ["POST", "/my/music/exports/jobs", "postMusicExportJob"],
  ["GET", "/my/music/exports/tracks", "getMusicExportTracks"],
  ["GET", "/my/music/favourites", "getPersonalisedMusicFavourites"],
  ["POST", "/my/music/favourites", "postPersonalisedMusicFavouritesBatch"],
  ["PUT", "/my/music/favourites", "putPersonalisedMusicFavouritesBatch"],
  ["GET", "/my/music/favourites/{type}", "getPersonalisedMusicFavouritesByType"],
  ["DELETE", "/my/music/favourites/{type}/{id}", "deletePersonalisedMusicFavouritesByTypeById"],
  ["GET", "/my/music/favourites/{type}/{id}", "getPersonalisedMusicFavouritesByTypeById"],
  ["POST", "/my/music/favourites/{type}/{id}", "postPersonalisedMusicFavouritesByTypeById"],
  ["PUT", "/my/music/favourites/{type}/{id}", "putPersonalisedMusicFavouritesByTypeById"],
  ["GET", "/my/music/follows", "getPersonalisedMusicFollows"],
  ["POST", "/my/music/follows", "postPersonalisedMusicFollowsBatch"],
  ["PUT", "/my/music/follows", "putPersonalisedMusicFollowsBatch"],
  ["GET", "/my/music/follows/{type}", "getPersonalisedMusicFollowsByType"],
  ["DELETE", "/my/music/follows/{type}/{id}", "deletePersonalisedMusicFollowsByTypeById"],
  ["GET", "/my/music/follows/{type}/{id}", "getPersonalisedMusicFollowsByTypeById"],
  ["POST", "/my/music/follows/{type}/{id}", "postPersonalisedMusicFollowsByTypeById"],
  ["PUT", "/my/music/follows/{type}/{id}", "putPersonalisedMusicFollowsByTypeById"],
  ["DELETE", "/my/music/preferences/export", "deleteMusicPreferencesExport"],
  ["GET", "/my/music/preferences/export", "getMusicPreferencesExport"],
] as const;
