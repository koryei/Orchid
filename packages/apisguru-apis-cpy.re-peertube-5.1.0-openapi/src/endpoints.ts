/**
 * Endpoint manifest for the PeerTube API.
 *
 * Every `(METHOD, path)` pair defined by the OpenAPI document is listed here so
 * the SDK and the MCP server can be checked for 100% parity.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the PeerTube OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/api/v1/abuses", operationId: "getAbuses" },
  { method: "POST", path: "/api/v1/abuses", operationId: "post_/api/v1/abuses" },
  { method: "DELETE", path: "/api/v1/abuses/{abuseId}", operationId: "delete_/api/v1/abuses/{abuseId}" },
  { method: "PUT", path: "/api/v1/abuses/{abuseId}", operationId: "put_/api/v1/abuses/{abuseId}" },
  { method: "GET", path: "/api/v1/abuses/{abuseId}/messages", operationId: "get_/api/v1/abuses/{abuseId}/messages" },
  { method: "POST", path: "/api/v1/abuses/{abuseId}/messages", operationId: "post_/api/v1/abuses/{abuseId}/messages" },
  {
    method: "DELETE",
    path: "/api/v1/abuses/{abuseId}/messages/{abuseMessageId}",
    operationId: "delete_/api/v1/abuses/{abuseId}/messages/{abuseMessageId}",
  },
  { method: "GET", path: "/api/v1/accounts", operationId: "getAccounts" },
  { method: "GET", path: "/api/v1/accounts/{name}", operationId: "getAccount" },
  { method: "GET", path: "/api/v1/accounts/{name}/followers", operationId: "getAccountFollowers" },
  { method: "GET", path: "/api/v1/accounts/{name}/ratings", operationId: "get_/api/v1/accounts/{name}/ratings" },
  {
    method: "GET",
    path: "/api/v1/accounts/{name}/video-channel-syncs",
    operationId: "get_/api/v1/accounts/{name}/video-channel-syncs",
  },
  { method: "GET", path: "/api/v1/accounts/{name}/video-channels", operationId: "get_/api/v1/accounts/{name}/video-channels" },
  {
    method: "GET",
    path: "/api/v1/accounts/{name}/video-playlists",
    operationId: "get_/api/v1/accounts/{name}/video-playlists",
  },
  { method: "GET", path: "/api/v1/accounts/{name}/videos", operationId: "getAccountVideos" },
  { method: "GET", path: "/api/v1/blocklist/status", operationId: "get_/api/v1/blocklist/status" },
  { method: "GET", path: "/api/v1/config", operationId: "getConfig" },
  { method: "GET", path: "/api/v1/config/about", operationId: "getAbout" },
  { method: "DELETE", path: "/api/v1/config/custom", operationId: "delCustomConfig" },
  { method: "GET", path: "/api/v1/config/custom", operationId: "getCustomConfig" },
  { method: "PUT", path: "/api/v1/config/custom", operationId: "putCustomConfig" },
  { method: "GET", path: "/api/v1/custom-pages/homepage/instance", operationId: "get_/api/v1/custom-pages/homepage/instance" },
  { method: "PUT", path: "/api/v1/custom-pages/homepage/instance", operationId: "put_/api/v1/custom-pages/homepage/instance" },
  { method: "POST", path: "/api/v1/jobs/pause", operationId: "post_/api/v1/jobs/pause" },
  { method: "POST", path: "/api/v1/jobs/resume", operationId: "post_/api/v1/jobs/resume" },
  { method: "GET", path: "/api/v1/jobs/{state}", operationId: "getJobs" },
  { method: "POST", path: "/api/v1/metrics/playback", operationId: "post_/api/v1/metrics/playback" },
  { method: "GET", path: "/api/v1/oauth-clients/local", operationId: "getOAuthClient" },
  { method: "GET", path: "/api/v1/plugins", operationId: "getPlugins" },
  { method: "GET", path: "/api/v1/plugins/available", operationId: "getAvailablePlugins" },
  { method: "POST", path: "/api/v1/plugins/install", operationId: "addPlugin" },
  { method: "POST", path: "/api/v1/plugins/uninstall", operationId: "uninstallPlugin" },
  { method: "POST", path: "/api/v1/plugins/update", operationId: "updatePlugin" },
  { method: "GET", path: "/api/v1/plugins/{npmName}", operationId: "getPlugin" },
  { method: "GET", path: "/api/v1/plugins/{npmName}/public-settings", operationId: "get_/api/v1/plugins/{npmName}/public-settings" },
  {
    method: "GET",
    path: "/api/v1/plugins/{npmName}/registered-settings",
    operationId: "get_/api/v1/plugins/{npmName}/registered-settings",
  },
  { method: "PUT", path: "/api/v1/plugins/{npmName}/settings", operationId: "put_/api/v1/plugins/{npmName}/settings" },
  { method: "GET", path: "/api/v1/search/video-channels", operationId: "searchChannels" },
  { method: "GET", path: "/api/v1/search/video-playlists", operationId: "searchPlaylists" },
  { method: "GET", path: "/api/v1/search/videos", operationId: "searchVideos" },
  { method: "GET", path: "/api/v1/server/audit-logs", operationId: "getInstanceAuditLogs" },
  { method: "GET", path: "/api/v1/server/blocklist/accounts", operationId: "get_/api/v1/server/blocklist/accounts" },
  { method: "POST", path: "/api/v1/server/blocklist/accounts", operationId: "post_/api/v1/server/blocklist/accounts" },
  {
    method: "DELETE",
    path: "/api/v1/server/blocklist/accounts/{accountName}",
    operationId: "delete_/api/v1/server/blocklist/accounts/{accountName}",
  },
  { method: "GET", path: "/api/v1/server/blocklist/servers", operationId: "get_/api/v1/server/blocklist/servers" },
  { method: "POST", path: "/api/v1/server/blocklist/servers", operationId: "post_/api/v1/server/blocklist/servers" },
  {
    method: "DELETE",
    path: "/api/v1/server/blocklist/servers/{host}",
    operationId: "delete_/api/v1/server/blocklist/servers/{host}",
  },
  { method: "GET", path: "/api/v1/server/followers", operationId: "get_/api/v1/server/followers" },
  { method: "DELETE", path: "/api/v1/server/followers/{nameWithHost}", operationId: "delete_/api/v1/server/followers/{nameWithHost}" },
  {
    method: "POST",
    path: "/api/v1/server/followers/{nameWithHost}/accept",
    operationId: "post_/api/v1/server/followers/{nameWithHost}/accept",
  },
  {
    method: "POST",
    path: "/api/v1/server/followers/{nameWithHost}/reject",
    operationId: "post_/api/v1/server/followers/{nameWithHost}/reject",
  },
  { method: "GET", path: "/api/v1/server/following", operationId: "get_/api/v1/server/following" },
  { method: "POST", path: "/api/v1/server/following", operationId: "post_/api/v1/server/following" },
  { method: "DELETE", path: "/api/v1/server/following/{hostOrHandle}", operationId: "delete_/api/v1/server/following/{hostOrHandle}" },
  { method: "GET", path: "/api/v1/server/logs", operationId: "getInstanceLogs" },
  { method: "POST", path: "/api/v1/server/logs/client", operationId: "sendClientLog" },
  { method: "GET", path: "/api/v1/server/redundancy/videos", operationId: "getMirroredVideos" },
  { method: "POST", path: "/api/v1/server/redundancy/videos", operationId: "putMirroredVideo" },
  {
    method: "DELETE",
    path: "/api/v1/server/redundancy/videos/{redundancyId}",
    operationId: "delMirroredVideo",
  },
  { method: "PUT", path: "/api/v1/server/redundancy/{host}", operationId: "put_/api/v1/server/redundancy/{host}" },
  { method: "GET", path: "/api/v1/server/stats", operationId: "getInstanceStats" },
  { method: "GET", path: "/api/v1/users", operationId: "getUsers" },
  { method: "POST", path: "/api/v1/users", operationId: "addUser" },
  { method: "POST", path: "/api/v1/users/ask-send-verify-email", operationId: "resendEmailToVerifyUser" },
  { method: "GET", path: "/api/v1/users/me", operationId: "getUserInfo" },
  { method: "PUT", path: "/api/v1/users/me", operationId: "putUserInfo" },
  { method: "GET", path: "/api/v1/users/me/abuses", operationId: "getMyAbuses" },
  { method: "DELETE", path: "/api/v1/users/me/avatar", operationId: "delete_/api/v1/users/me/avatar" },
  { method: "POST", path: "/api/v1/users/me/avatar/pick", operationId: "post_/api/v1/users/me/avatar/pick" },
  { method: "GET", path: "/api/v1/users/me/history/videos", operationId: "get_/api/v1/users/me/history/videos" },
  { method: "POST", path: "/api/v1/users/me/history/videos/remove", operationId: "post_/api/v1/users/me/history/videos/remove" },
  {
    method: "DELETE",
    path: "/api/v1/users/me/history/videos/{videoId}",
    operationId: "delete_/api/v1/users/me/history/videos/{videoId}",
  },
  {
    method: "PUT",
    path: "/api/v1/users/me/notification-settings",
    operationId: "put_/api/v1/users/me/notification-settings",
  },
  { method: "GET", path: "/api/v1/users/me/notifications", operationId: "get_/api/v1/users/me/notifications" },
  { method: "POST", path: "/api/v1/users/me/notifications/read", operationId: "post_/api/v1/users/me/notifications/read" },
  { method: "POST", path: "/api/v1/users/me/notifications/read-all", operationId: "post_/api/v1/users/me/notifications/read-all" },
  { method: "GET", path: "/api/v1/users/me/subscriptions", operationId: "get_/api/v1/users/me/subscriptions" },
  { method: "POST", path: "/api/v1/users/me/subscriptions", operationId: "post_/api/v1/users/me/subscriptions" },
  { method: "GET", path: "/api/v1/users/me/subscriptions/exist", operationId: "get_/api/v1/users/me/subscriptions/exist" },
  { method: "GET", path: "/api/v1/users/me/subscriptions/videos", operationId: "get_/api/v1/users/me/subscriptions/videos" },
  {
    method: "DELETE",
    path: "/api/v1/users/me/subscriptions/{subscriptionHandle}",
    operationId: "delete_/api/v1/users/me/subscriptions/{subscriptionHandle}",
  },
  {
    method: "GET",
    path: "/api/v1/users/me/subscriptions/{subscriptionHandle}",
    operationId: "get_/api/v1/users/me/subscriptions/{subscriptionHandle}",
  },
  {
    method: "GET",
    path: "/api/v1/users/me/video-playlists/videos-exist",
    operationId: "get_/api/v1/users/me/video-playlists/videos-exist",
  },
  { method: "GET", path: "/api/v1/users/me/video-quota-used", operationId: "get_/api/v1/users/me/video-quota-used" },
  { method: "GET", path: "/api/v1/users/me/videos", operationId: "get_/api/v1/users/me/videos" },
  { method: "GET", path: "/api/v1/users/me/videos/imports", operationId: "get_/api/v1/users/me/videos/imports" },
  {
    method: "GET",
    path: "/api/v1/users/me/videos/{videoId}/rating",
    operationId: "get_/api/v1/users/me/videos/{videoId}/rating",
  },
  { method: "POST", path: "/api/v1/users/register", operationId: "registerUser" },
  { method: "GET", path: "/api/v1/users/registrations", operationId: "listRegistrations" },
  {
    method: "POST",
    path: "/api/v1/users/registrations/ask-send-verify-email",
    operationId: "resendEmailToVerifyRegistration",
  },
  { method: "POST", path: "/api/v1/users/registrations/request", operationId: "requestRegistration" },
  { method: "DELETE", path: "/api/v1/users/registrations/{registrationId}", operationId: "deleteRegistration" },
  {
    method: "POST",
    path: "/api/v1/users/registrations/{registrationId}/accept",
    operationId: "acceptRegistration",
  },
  {
    method: "POST",
    path: "/api/v1/users/registrations/{registrationId}/reject",
    operationId: "rejectRegistration",
  },
  {
    method: "POST",
    path: "/api/v1/users/registrations/{registrationId}/verify-email",
    operationId: "verifyRegistrationEmail",
  },
  { method: "POST", path: "/api/v1/users/revoke-token", operationId: "revokeOAuthToken" },
  { method: "POST", path: "/api/v1/users/token", operationId: "getOAuthToken" },
  { method: "DELETE", path: "/api/v1/users/{id}", operationId: "delUser" },
  { method: "GET", path: "/api/v1/users/{id}", operationId: "getUser" },
  { method: "PUT", path: "/api/v1/users/{id}", operationId: "putUser" },
  { method: "POST", path: "/api/v1/users/{id}/two-factor/confirm-request", operationId: "confirmTwoFactorRequest" },
  { method: "POST", path: "/api/v1/users/{id}/two-factor/disable", operationId: "disableTwoFactor" },
  { method: "POST", path: "/api/v1/users/{id}/two-factor/request", operationId: "requestTwoFactor" },
  { method: "POST", path: "/api/v1/users/{id}/verify-email", operationId: "verifyUser" },
  { method: "POST", path: "/api/v1/video-channel-syncs", operationId: "addVideoChannelSync" },
  { method: "DELETE", path: "/api/v1/video-channel-syncs/{channelSyncId}", operationId: "delVideoChannelSync" },
  { method: "POST", path: "/api/v1/video-channel-syncs/{channelSyncId}/sync", operationId: "triggerVideoChannelSync" },
  { method: "GET", path: "/api/v1/video-channels", operationId: "getVideoChannels" },
  { method: "POST", path: "/api/v1/video-channels", operationId: "addVideoChannel" },
  { method: "DELETE", path: "/api/v1/video-channels/{channelHandle}", operationId: "delVideoChannel" },
  { method: "GET", path: "/api/v1/video-channels/{channelHandle}", operationId: "getVideoChannel" },
  { method: "PUT", path: "/api/v1/video-channels/{channelHandle}", operationId: "putVideoChannel" },
  { method: "DELETE", path: "/api/v1/video-channels/{channelHandle}/avatar", operationId: "delete_/api/v1/video-channels/{channelHandle}/avatar" },
  {
    method: "POST",
    path: "/api/v1/video-channels/{channelHandle}/avatar/pick",
    operationId: "post_/api/v1/video-channels/{channelHandle}/avatar/pick",
  },
  { method: "DELETE", path: "/api/v1/video-channels/{channelHandle}/banner", operationId: "delete_/api/v1/video-channels/{channelHandle}/banner" },
  {
    method: "POST",
    path: "/api/v1/video-channels/{channelHandle}/banner/pick",
    operationId: "post_/api/v1/video-channels/{channelHandle}/banner/pick",
  },
  { method: "GET", path: "/api/v1/video-channels/{channelHandle}/followers", operationId: "getVideoChannelFollowers" },
  {
    method: "POST",
    path: "/api/v1/video-channels/{channelHandle}/import-videos",
    operationId: "post_/api/v1/video-channels/{channelHandle}/import-videos",
  },
  {
    method: "GET",
    path: "/api/v1/video-channels/{channelHandle}/video-playlists",
    operationId: "get_/api/v1/video-channels/{channelHandle}/video-playlists",
  },
  { method: "GET", path: "/api/v1/video-channels/{channelHandle}/videos", operationId: "getVideoChannelVideos" },
  { method: "GET", path: "/api/v1/video-playlists", operationId: "getPlaylists" },
  { method: "POST", path: "/api/v1/video-playlists", operationId: "addPlaylist" },
  { method: "GET", path: "/api/v1/video-playlists/privacies", operationId: "getPlaylistPrivacyPolicies" },
  { method: "DELETE", path: "/api/v1/video-playlists/{playlistId}", operationId: "delete_/api/v1/video-playlists/{playlistId}" },
  { method: "GET", path: "/api/v1/video-playlists/{playlistId}", operationId: "get_/api/v1/video-playlists/{playlistId}" },
  { method: "PUT", path: "/api/v1/video-playlists/{playlistId}", operationId: "put_/api/v1/video-playlists/{playlistId}" },
  { method: "GET", path: "/api/v1/video-playlists/{playlistId}/videos", operationId: "getVideoPlaylistVideos" },
  { method: "POST", path: "/api/v1/video-playlists/{playlistId}/videos", operationId: "addVideoPlaylistVideo" },
  {
    method: "POST",
    path: "/api/v1/video-playlists/{playlistId}/videos/reorder",
    operationId: "reorderVideoPlaylist",
  },
  {
    method: "DELETE",
    path: "/api/v1/video-playlists/{playlistId}/videos/{playlistElementId}",
    operationId: "delVideoPlaylistVideo",
  },
  {
    method: "PUT",
    path: "/api/v1/video-playlists/{playlistId}/videos/{playlistElementId}",
    operationId: "putVideoPlaylistVideo",
  },
  { method: "GET", path: "/api/v1/videos", operationId: "getVideos" },
  { method: "GET", path: "/api/v1/videos/blacklist", operationId: "getVideoBlocks" },
  { method: "GET", path: "/api/v1/videos/categories", operationId: "getCategories" },
  { method: "POST", path: "/api/v1/videos/imports", operationId: "importVideo" },
  { method: "DELETE", path: "/api/v1/videos/imports/{id}", operationId: "delete_/api/v1/videos/imports/{id}" },
  { method: "POST", path: "/api/v1/videos/imports/{id}/cancel", operationId: "post_/api/v1/videos/imports/{id}/cancel" },
  { method: "GET", path: "/api/v1/videos/languages", operationId: "getLanguages" },
  { method: "GET", path: "/api/v1/videos/licences", operationId: "getLicences" },
  { method: "POST", path: "/api/v1/videos/live", operationId: "addLive" },
  { method: "GET", path: "/api/v1/videos/live/{id}", operationId: "getLiveId" },
  { method: "PUT", path: "/api/v1/videos/live/{id}", operationId: "updateLiveId" },
  { method: "GET", path: "/api/v1/videos/live/{id}/sessions", operationId: "get_/api/v1/videos/live/{id}/sessions" },
  { method: "GET", path: "/api/v1/videos/ownership", operationId: "get_/api/v1/videos/ownership" },
  { method: "POST", path: "/api/v1/videos/ownership/{id}/accept", operationId: "post_/api/v1/videos/ownership/{id}/accept" },
  { method: "POST", path: "/api/v1/videos/ownership/{id}/refuse", operationId: "post_/api/v1/videos/ownership/{id}/refuse" },
  { method: "GET", path: "/api/v1/videos/privacies", operationId: "getVideoPrivacyPolicies" },
  { method: "POST", path: "/api/v1/videos/upload", operationId: "uploadLegacy" },
  { method: "DELETE", path: "/api/v1/videos/upload-resumable", operationId: "uploadResumableCancel" },
  { method: "POST", path: "/api/v1/videos/upload-resumable", operationId: "uploadResumableInit" },
  { method: "PUT", path: "/api/v1/videos/upload-resumable", operationId: "uploadResumable" },
  { method: "DELETE", path: "/api/v1/videos/{id}", operationId: "delVideo" },
  { method: "GET", path: "/api/v1/videos/{id}", operationId: "getVideo" },
  { method: "PUT", path: "/api/v1/videos/{id}", operationId: "putVideo" },
  { method: "DELETE", path: "/api/v1/videos/{id}/blacklist", operationId: "delVideoBlock" },
  { method: "POST", path: "/api/v1/videos/{id}/blacklist", operationId: "addVideoBlock" },
  { method: "GET", path: "/api/v1/videos/{id}/captions", operationId: "getVideoCaptions" },
  { method: "DELETE", path: "/api/v1/videos/{id}/captions/{captionLanguage}", operationId: "delVideoCaption" },
  { method: "PUT", path: "/api/v1/videos/{id}/captions/{captionLanguage}", operationId: "addVideoCaption" },
  { method: "GET", path: "/api/v1/videos/{id}/comment-threads", operationId: "get_/api/v1/videos/{id}/comment-threads" },
  { method: "POST", path: "/api/v1/videos/{id}/comment-threads", operationId: "post_/api/v1/videos/{id}/comment-threads" },
  {
    method: "GET",
    path: "/api/v1/videos/{id}/comment-threads/{threadId}",
    operationId: "get_/api/v1/videos/{id}/comment-threads/{threadId}",
  },
  { method: "DELETE", path: "/api/v1/videos/{id}/comments/{commentId}", operationId: "delete_/api/v1/videos/{id}/comments/{commentId}" },
  { method: "POST", path: "/api/v1/videos/{id}/comments/{commentId}", operationId: "post_/api/v1/videos/{id}/comments/{commentId}" },
  { method: "GET", path: "/api/v1/videos/{id}/description", operationId: "getVideoDesc" },
  { method: "POST", path: "/api/v1/videos/{id}/give-ownership", operationId: "post_/api/v1/videos/{id}/give-ownership" },
  { method: "DELETE", path: "/api/v1/videos/{id}/hls", operationId: "delVideoHLS" },
  { method: "GET", path: "/api/v1/videos/{id}/live-session", operationId: "get_/api/v1/videos/{id}/live-session" },
  { method: "PUT", path: "/api/v1/videos/{id}/rate", operationId: "put_/api/v1/videos/{id}/rate" },
  { method: "POST", path: "/api/v1/videos/{id}/source", operationId: "getVideoSource" },
  { method: "GET", path: "/api/v1/videos/{id}/stats/overall", operationId: "get_/api/v1/videos/{id}/stats/overall" },
  { method: "GET", path: "/api/v1/videos/{id}/stats/retention", operationId: "get_/api/v1/videos/{id}/stats/retention" },
  {
    method: "GET",
    path: "/api/v1/videos/{id}/stats/timeseries/{metric}",
    operationId: "get_/api/v1/videos/{id}/stats/timeseries/{metric}",
  },
  { method: "POST", path: "/api/v1/videos/{id}/studio/edit", operationId: "post_/api/v1/videos/{id}/studio/edit" },
  { method: "POST", path: "/api/v1/videos/{id}/token", operationId: "requestVideoToken" },
  { method: "POST", path: "/api/v1/videos/{id}/transcoding", operationId: "createVideoTranscoding" },
  { method: "POST", path: "/api/v1/videos/{id}/views", operationId: "addView" },
  { method: "PUT", path: "/api/v1/videos/{id}/watching", operationId: "put_/api/v1/videos/{id}/watching" },
  { method: "DELETE", path: "/api/v1/videos/{id}/webtorrent", operationId: "delVideoWebTorrent" },
  { method: "GET", path: "/feeds/subscriptions.{format}", operationId: "getSyndicatedSubscriptionVideos" },
  { method: "GET", path: "/feeds/video-comments.{format}", operationId: "getSyndicatedComments" },
  { method: "GET", path: "/feeds/videos.{format}", operationId: "getSyndicatedVideos" },
  {
    method: "GET",
    path: "/static/streaming-playlists/hls/private/{filename}",
    operationId: "get_/static/streaming-playlists/hls/private/{filename}",
  },
  { method: "GET", path: "/static/streaming-playlists/hls/{filename}", operationId: "get_/static/streaming-playlists/hls/{filename}" },
  { method: "GET", path: "/static/webseed/private/{filename}", operationId: "get_/static/webseed/private/{filename}" },
  { method: "GET", path: "/static/webseed/{filename}", operationId: "get_/static/webseed/{filename}" },
];

/** Count of path parameters declared in a templated path. */
export function pathParamCount(path: string): number {
  let count = 0;
  for (let i = 0; i < path.length; i += 1) {
    if (path[i] === "{") {
      const close = path.indexOf("}", i);
      if (close > i) {
        count += 1;
        i = close;
      }
    }
  }
  return count;
}

/** Render a path template using the given parameter values. */
export function fillPath(path: string, params: Readonly<Record<string, string>>): string {
  return path.replace(/\{([^}]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name} (${match})`);
    }
    return encodeURIComponent(value);
  });
}
