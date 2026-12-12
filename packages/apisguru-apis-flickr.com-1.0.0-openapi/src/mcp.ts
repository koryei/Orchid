import { z } from "zod";
import { FlickrClient, type ClientOptions } from "./client";
import { execute, type McpServer, type McpTool, type McpToolResult } from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/mcp-helpers";
import {
  accessTokenSchema,
  albumContextSchema,
  albumListSchema,
  albumPhotosSchema,
  echoSchema,
  favoritesContextSchema,
  favoritesListSchema,
  galleryPhotosSchema,
  groupDiscussionsSchema,
  groupInfoSchema,
  groupPoolContextSchema,
  groupPoolPhotosSchema,
  groupTopicRepliesSchema,
  groupTopicSchema,
  personInfoSchema,
  personPhotosSchema,
  photoExifSchema,
  photoInfoSchema,
  photoLicensesSchema,
  photoSearchSchema,
  photoSizesSchema,
  photolistContextSchema,
  photostreamContextSchema,
  requestTokenSchema,
  uploadSchema,
} from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/mcp-schemas";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/kits/apisguru-apis-flickr.com-1.0.0-openapi/mcp-helpers";

const SERVER_NAME = "apisguru-apis-flickr.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Binds one MCP tool definition to a client instance. */
function define<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  run: (client: FlickrClient, parsed: z.infer<Schema>) => Promise<unknown>
): (client: FlickrClient) => McpTool {
  return (client: FlickrClient) => ({
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown): Promise<McpToolResult> =>
      execute(inputSchema, input, (parsed: z.infer<Schema>) => run(client, parsed)),
  });
}

const DEFINITIONS: readonly ((client: FlickrClient) => McpTool)[] = [
  define("get_access_token", "Exchange a verified OAuth request token for an access token (GET /oauth/access_token).", "GET", "/oauth/access_token", "getAccessToken", accessTokenSchema, (c, p) => c.getAccessToken(p)),
  define("get_request_token", "Obtain an OAuth request token and secret (GET /oauth/request_token).", "GET", "/oauth/request_token", "getRequestToken", requestTokenSchema, (c, p) => c.getRequestToken(p)),
  define("get_favorites_context", "Next and previous favorites for a photo inside a user's favorites.", "GET", "/rest?method=flickr.favorites.getContext", "getFavoritesContextByID", favoritesContextSchema, (c, p) => c.getFavoritesContextByID(p)),
  define("get_favorites_list", "Favorite photos of a user that the caller is allowed to see.", "GET", "/rest?method=flickr.favorites.getList", "getFavoritesByPersonID", favoritesListSchema, (c, p) => c.getFavoritesByPersonID(p)),
  define("get_gallery_photos", "Photos contained in a Flickr gallery.", "GET", "/rest?method=flickr.galleries.getPhotos", "getGalleryPhotosByID", galleryPhotosSchema, (c, p) => c.getGalleryPhotosByID(p)),
  define("get_group_topic_reply", "Information about a single reply of a group discussion topic.", "GET", "/rest?method=flickr.groups.discuss.replies.getInfo", "getGroupTopicRepliesByID", groupTopicRepliesSchema, (c, p) => c.getGroupTopicRepliesByID(p)),
  define("get_group_topic", "Information about a group discussion topic.", "GET", "/rest?method=flickr.groups.discuss.topics.getInfo", "getGroupTopicByID", groupTopicSchema, (c, p) => c.getGroupTopicByID(p)),
  define("get_group_discussions", "Paginated discussion topics of a group.", "GET", "/rest?method=flickr.groups.discuss.topics.getList", "getGroupDiscussionsByID", groupDiscussionsSchema, (c, p) => c.getGroupDiscussionsByID(p)),
  define("get_group_info", "Information about a Flickr group.", "GET", "/rest?method=flickr.groups.getInfo", "getGroupByID", groupInfoSchema, (c, p) => c.getGroupByID(p)),
  define("get_group_pool_context", "Next and previous photos for a photo in a group pool.", "GET", "/rest?method=flickr.groups.pools.getContext", "getGroupPoolContextByID", groupPoolContextSchema, (c, p) => c.getGroupPoolContextByID(p)),
  define("get_group_pool_photos", "Pool photos of a group.", "GET", "/rest?method=flickr.groups.pools.getPhotos", "getGroupPhotosByID", groupPoolPhotosSchema, (c, p) => c.getGroupPhotosByID(p)),
  define("get_person_info", "Profile information about a Flickr person.", "GET", "/rest?method=flickr.people.getInfo", "getPersonByID", personInfoSchema, (c, p) => c.getPersonByID(p)),
  define("get_person_photos", "Photos from the photostream of a given user.", "GET", "/rest?method=flickr.people.getPhotos", "getMediaByPersonID", personPhotosSchema, (c, p) => c.getMediaByPersonID(p)),
  define("get_photolist_context", "Next and previous photos inside a photo list.", "GET", "/rest?method=flickr.photolist.getContext", "getPhotolistContextByID", photolistContextSchema, (c, p) => c.getPhotolistContextByID(p)),
  define("get_photostream_context", "Next and previous photos for a photo in a photostream.", "GET", "/rest?method=flickr.photos.getContext", "getPhotostreamContextByID", photostreamContextSchema, (c, p) => c.getPhotostreamContextByID(p)),
  define("get_photo_exif", "EXIF, TIFF and GPS tags of a photo.", "GET", "/rest?method=flickr.photos.getExif", "getPhotoExifByID", photoExifSchema, (c, p) => c.getPhotoExifByID(p)),
  define("get_photo_info", "Full metadata of a single photo.", "GET", "/rest?method=flickr.photos.getInfo", "getPhotoByID", photoInfoSchema, (c, p) => c.getPhotoByID(p)),
  define("get_photo_sizes", "Every available size of a photo.", "GET", "/rest?method=flickr.photos.getSizes", "getPhotoSizesByID", photoSizesSchema, (c, p) => c.getPhotoSizesByID(p)),
  define("get_photo_licenses", "Catalogue of licenses available for photos.", "GET", "/rest?method=flickr.photos.licenses.getInfo", "getLicenseByID", photoLicensesSchema, (c, p) => c.getLicenseByID(p)),
  define("search_photos", "Search photos by text, tags, geo bounding box, dates or media type.", "GET", "/rest?method=flickr.photos.search", "getMediaBySearch", photoSearchSchema, (c, p) => c.getMediaBySearch(p)),
  define("get_album_context", "Next and previous photos for a photo inside an album.", "GET", "/rest?method=flickr.photosets.getContext", "getAlbumContextByID", albumContextSchema, (c, p) => c.getAlbumContextByID(p)),
  define("get_album_list", "Albums belonging to a user.", "GET", "/rest?method=flickr.photosets.getList", "getAlbumsByPersonID", albumListSchema, (c, p) => c.getAlbumsByPersonID(p)),
  define("get_album_photos", "Photos of a single album.", "GET", "/rest?method=flickr.photosets.getPhotos", "getAlbumByID", albumPhotosSchema, (c, p) => c.getAlbumByID(p)),
  define("echo", "Echo the input parameters back in the response.", "GET", "/rest?method=flickr.test.echo", "echo", echoSchema, (c, p) => c.echo(p)),
  define("upload_photo", "Upload a new photo to Flickr as multipart/form-data.", "POST", "/upload", "uploadPhoto", uploadSchema, (c, p) => c.uploadPhoto(p)),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FlickrClient): readonly McpTool[] {
  return DEFINITIONS.map((build) => build(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FlickrClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FlickrClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FlickrClient());

export type { ClientOptions };
