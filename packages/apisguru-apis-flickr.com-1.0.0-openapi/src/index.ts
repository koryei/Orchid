/**
 * Public surface of the Flickr SDK: client, endpoint manifest and the shared
 * types re-exported from the `@factory/core` kit.
 */

export { ApiError, FlickrClient, SDK_ENDPOINTS, createClient } from "./client";
export type { ClientOptions, EndpointSpec, FetchLike, RequestOptions } from "./client";
export type {
  Album,
  ContentWrapper,
  ContextPhoto,
  Group,
  License,
  Person,
  Photo,
  PhotoTag,
  QueryValue,
  Size,
  Topic,
  TopicReply,
  UrlEntry,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/types";
export type {
  AccessTokenParams,
  AlbumContextParams,
  AlbumListParams,
  AlbumPhotosParams,
  EchoParams,
  FavoritesContextParams,
  FavoritesListParams,
  GalleryPhotosParams,
  GroupDiscussionsParams,
  GroupInfoParams,
  GroupPoolContextParams,
  GroupPoolPhotosParams,
  GroupTopicParams,
  GroupTopicRepliesParams,
  PersonInfoParams,
  PersonPhotosParams,
  PhotoExifParams,
  PhotoInfoParams,
  PhotoLicensesParams,
  PhotoSearchParams,
  PhotoSizesParams,
  PhotolistContextParams,
  PhotostreamContextParams,
  RequestTokenParams,
  UploadPhotoParams,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/params";
export type {
  AlbumPageResponse,
  AlbumPhotosResponse,
  ContextResponse,
  EchoResponse,
  ExifEntry,
  GalleryPhotosResponse,
  GroupPoolPhotosResponse,
  GroupResponse,
  GroupTopicRepliesResponse,
  GroupTopicResponse,
  GroupTopicsResponse,
  LicenseResponse,
  OAuthTokenResponse,
  PersonResponse,
  PhotoExifResponse,
  PhotoPageResponse,
  PhotoResponse,
  PhotoSizesResponse,
  SizeCollection,
  UploadResponse,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/responses";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export {
  CredentialStore,
  DEFAULT_INPUT_LIMITS,
  assertBoundedInput,
  assertSafeRequestPath,
  isDangerousKey,
  parseJsonSafely,
  redactSecrets,
  safeQueryEntries,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type InputLimits,
  type OAuthCredentials,
  type Scalar,
} from "./security";
