/**
 * OpenAPI operation table, part 2 of 2.
 *
 * Each row is `[METHOD, path, operationId]`. The SDK and the MCP server are
 * both generated from this table, so a row is the single source of truth for
 * one operation of the Radio & Music Services API.
 */
export const ENDPOINTS_PART_2 = [
  ["POST", "/my/music/preferences/export", "postMusicPreferencesExport"],
  ["DELETE", "/my/music/preferences/export/{vendor}", "deleteMusicPreferencesExportVendor"],
  ["GET", "/my/music/preferences/export/{vendor}", "getMusicPreferencesExportVendor"],
  ["POST", "/my/music/preferences/export/{vendor}", "postMusicPreferencesExportVendor"],
  ["PUT", "/my/music/preferences/export/{vendor}", "putMusicPreferencesExportVendor"],
  ["DELETE", "/my/networks/follows", "deleteMyNetworksFollows"],
  ["GET", "/my/networks/follows", "getMyNetworksFollows"],
  ["POST", "/my/networks/follows", "postMyNetworksFollows"],
  ["POST", "/my/plays", "postMyPlays"],
  ["GET", "/my/playspace/containers/suggested", "suggestContainer"],
  ["GET", "/my/playspace/containers/{id}", "getContainer"],
  ["GET", "/my/programmes/recommendations", "getRecommendations"],
  ["GET", "/my/radio/favourites", "getPersonalisedRadioFavourites"],
  ["POST", "/my/radio/favourites", "postPersonalisedRadioBatch"],
  ["PUT", "/my/radio/favourites", "putPersonalisedRadioBatch"],
  ["GET", "/my/radio/favourites/{type}", "getPersonalisedRadioFavouritesByType"],
  ["DELETE", "/my/radio/favourites/{type}/{pid}", "deletePersonalisedRadioByActivityTypeById"],
  ["GET", "/my/radio/favourites/{type}/{pid}", "getPersonalisedRadioByActivityTypeById"],
  ["POST", "/my/radio/favourites/{type}/{pid}", "postPersonalisedRadioByActivityTypeById"],
  ["PUT", "/my/radio/favourites/{type}/{pid}", "putPersonalisedRadioByActivityTypeById"],
  ["GET", "/my/radio/follows", "getPersonalisedRadioFollows"],
  ["POST", "/my/radio/follows", "postPersonalisedRadioFollowsBatch"],
  ["PUT", "/my/radio/follows", "putPersonalisedRadioFollowsBatch"],
  ["GET", "/my/radio/follows/{type}", "getPersonalisedRadioFollowsByType"],
  ["DELETE", "/my/radio/follows/{type}/{pid}", "deletePersonalisedRadioFollowsByTypeById"],
  ["GET", "/my/radio/follows/{type}/{pid}", "getPersonalisedRadioFollowsByTypeById"],
  ["POST", "/my/radio/follows/{type}/{pid}", "postPersonalisedRadioFollowsByTypeById"],
  ["PUT", "/my/radio/follows/{type}/{pid}", "putPersonalisedRadioFollowsByTypeById"],
  ["GET", "/my/radio/plays", "getPersonalisedRadioPlays"],
  ["GET", "/podcasts", "getPodcasts"],
  ["GET", "/podcasts/featured", "getPodcastsFeatured"],
  ["GET", "/podcasts/{pid}", "getPodcastByPid"],
  ["GET", "/podcasts/{pid}/episodes", "getPodcastEpisodes"],
  ["GET", "/radio/networks.json", "getRadioNetworks"],
  ["GET", "/radio/popular", "getPopularEpisodesClips"],
  ["GET", "/radio/programmes", "getRadioProgrammes"],
  ["GET", "/radio/programmes/{pid}", "getRadioProgrammesByPid"],
] as const;
