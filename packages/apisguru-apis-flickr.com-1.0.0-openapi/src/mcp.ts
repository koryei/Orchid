import { z } from "zod";
import { ApiError, FlickrClient, type ClientOptions } from "./client";
import { assertBoundedInput, redactSecrets } from "./security";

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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Flickr API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-flickr.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: redactSecrets(text) }],
    isError: true,
  };
}

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertBoundedInput(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await run(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

const MAX_FIELD_LENGTH = 4096;
const apiKeyField = z
  .string()
  .min(1)
  .max(MAX_FIELD_LENGTH)
  .optional()
  .describe("Flickr API key, defaults to the client key");
const userIdPattern = z
  .string()
  .max(MAX_FIELD_LENGTH)
  .regex(/^([0-9]+@N[0-9]+)|([0-9a-zA-Z-_]+)$/);
const groupIdField = userIdPattern.optional().describe("Group NSID or path alias");
const numericId = z.string().max(64).regex(/^[0-9]+$/);
const shortText = z.string().max(MAX_FIELD_LENGTH);

const accessTokenSchema = z
  .object({
    oauth_consumer_key: shortText.min(1),
    oauth_nonce: shortText.min(1),
    oauth_timestamp: z.string().max(64).regex(/^[0-9]+$/),
    oauth_signature_method: shortText.min(1),
    oauth_version: shortText.min(1),
    oauth_signature: shortText.min(1),
    oauth_verifier: shortText.min(1),
    oauth_token: shortText.min(1),
  })
  .strict();

const requestTokenSchema = z
  .object({
    oauth_consumer_key: shortText.min(1),
    oauth_nonce: shortText.min(1),
    oauth_timestamp: z.string().max(64).regex(/^[0-9]+$/),
    oauth_signature_method: shortText.min(1),
    oauth_version: shortText.min(1),
    oauth_signature: shortText.min(1),
    oauth_callback: z.string().max(MAX_FIELD_LENGTH).regex(/^https?:\/\/[^\s]+$/),
  })
  .strict();

const favoritesContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, user_id: userIdPattern.optional() })
  .strict();

const favoritesListSchema = z
  .object({
    api_key: apiKeyField,
    user_id: shortText.min(1),
    min_fave_date: z.number().optional(),
    max_fave_date: z.number().optional(),
    page: z.number().int().positive().optional(),
    per_page: z.number().int().positive().optional(),
  })
  .strict();

const galleryPhotosSchema = z
  .object({ api_key: apiKeyField, gallery_id: shortText.min(1) })
  .strict();

const groupTopicRepliesSchema = z
  .object({ api_key: apiKeyField, group_id: groupIdField, topic_id: numericId, reply_id: numericId })
  .strict();

const groupTopicSchema = z
  .object({ api_key: apiKeyField, group_id: groupIdField, topic_id: numericId })
  .strict();

const groupDiscussionsSchema = z
  .object({
    api_key: apiKeyField,
    group_id: groupIdField,
    page: z.number().int().positive().optional(),
    per_page: z.number().int().positive().optional(),
  })
  .strict();

const groupInfoSchema = z
  .object({
    api_key: apiKeyField,
    group_id: groupIdField,
    group_path_alias: shortText.optional(),
    lang: shortText.optional(),
  })
  .strict();

const groupPoolContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, group_id: groupIdField })
  .strict();

const groupPoolPhotosSchema = z.object({ api_key: apiKeyField, group_id: groupIdField }).strict();

const personInfoSchema = z.object({ api_key: apiKeyField, user_id: userIdPattern.optional() }).strict();

const personPhotosSchema = z
  .object({
    api_key: apiKeyField,
    user_id: shortText.min(1),
    safe_search: z.number().optional(),
    min_upload_date: z.number().optional(),
    max_upload_date: z.number().optional(),
    min_taken_date: z.number().optional(),
    max_taken_date: z.number().optional(),
    content_type: z.number().optional(),
    privacy_filter: z.number().optional(),
    page: z.number().int().positive().optional(),
    per_page: z.number().int().positive().optional(),
  })
  .strict();

const photolistContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, photolist_id: shortText.min(1) })
  .strict();

const photostreamContextSchema = z.object({ api_key: apiKeyField, photo_id: numericId }).strict();

const photoExifSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, secret: shortText.optional() })
  .strict();

const photoInfoSchema = z.object({ api_key: apiKeyField, photo_id: numericId }).strict();

const photoSizesSchema = z.object({ api_key: apiKeyField, photo_id: numericId }).strict();

const photoLicensesSchema = z.object({ api_key: apiKeyField }).strict();

const photoSearchSchema = z
  .object({
    api_key: apiKeyField,
    text: shortText.optional().describe("Free text search over titles, descriptions and tags"),
    tags: shortText.optional().describe("Comma-delimited tag filter"),
    user_id: shortText.optional(),
    min_upload_date: shortText.optional(),
    max_upload_date: shortText.optional(),
    min_taken_date: shortText.optional(),
    max_taken_date: shortText.optional(),
    license: shortText.optional(),
    sort: shortText.optional(),
    privacy_filter: z.number().optional(),
    bbox: shortText.optional(),
    accuracy: shortText.optional(),
    safe_search: z.number().optional(),
    content_type: z.number().optional(),
    machine_tags: shortText.optional(),
    machine_tag_mode: shortText.optional(),
    group_id: shortText.optional(),
    contacts: shortText.optional(),
    woe_id: shortText.optional(),
    place_id: shortText.optional(),
    media: shortText.optional(),
    has_geo: shortText.optional(),
    geo_context: shortText.optional(),
    lat: shortText.optional(),
    lon: shortText.optional(),
    radius: z.number().optional(),
    radius_units: shortText.optional(),
    is_commons: z.boolean().optional(),
    in_gallery: z.boolean().optional(),
    is_getty: z.boolean().optional(),
    per_page: z.number().int().positive().optional(),
    page: z.number().int().positive().optional(),
  })
  .strict();

const albumContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, photoset_id: numericId.optional() })
  .strict();

const albumListSchema = z
  .object({
    api_key: apiKeyField,
    user_id: shortText.min(1),
    page: z.number().int().positive().optional(),
    per_page: z.number().int().positive().optional(),
  })
  .strict();

const albumPhotosSchema = z.object({ api_key: apiKeyField, photoset_id: numericId }).strict();

const echoSchema = z.object({ api_key: apiKeyField, echo: shortText.optional() }).strict();

const uploadSchema = z
  .object({
    api_key: apiKeyField,
    photo: z.instanceof(Blob).describe("Binary photo payload"),
    file_name: shortText.min(1).optional(),
    title: shortText.optional(),
    description: shortText.optional(),
    tags: shortText.optional(),
    is_public: z.enum(["0", "1"]).optional(),
    is_friend: z.enum(["0", "1"]).optional(),
    is_family: z.enum(["0", "1"]).optional(),
    safety_level: z.enum(["1", "2", "3"]).optional(),
    content_type: z.enum(["1", "2", "3"]).optional(),
    hidden: z.enum(["1", "2"]).optional(),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FlickrClient): readonly McpTool[] {
  return [
    {
      name: "get_access_token",
      description: "Exchange a verified OAuth request token for an access token (GET /oauth/access_token).",
      method: "GET",
      path: "/oauth/access_token",
      operationId: "getAccessToken",
      inputSchema: accessTokenSchema,
      handler: (input) => execute(accessTokenSchema, input, (parsed) => client.getAccessToken(parsed)),
    },
    {
      name: "get_request_token",
      description: "Obtain an OAuth request token and secret (GET /oauth/request_token).",
      method: "GET",
      path: "/oauth/request_token",
      operationId: "getRequestToken",
      inputSchema: requestTokenSchema,
      handler: (input) => execute(requestTokenSchema, input, (parsed) => client.getRequestToken(parsed)),
    },
    {
      name: "get_favorites_context",
      description: "Next and previous favorites for a photo inside a user's favorites.",
      method: "GET",
      path: "/rest?method=flickr.favorites.getContext",
      operationId: "getFavoritesContextByID",
      inputSchema: favoritesContextSchema,
      handler: (input) => execute(favoritesContextSchema, input, (parsed) => client.getFavoritesContextByID(parsed)),
    },
    {
      name: "get_favorites_list",
      description: "Favorite photos of a user that the caller is allowed to see.",
      method: "GET",
      path: "/rest?method=flickr.favorites.getList",
      operationId: "getFavoritesByPersonID",
      inputSchema: favoritesListSchema,
      handler: (input) => execute(favoritesListSchema, input, (parsed) => client.getFavoritesByPersonID(parsed)),
    },
    {
      name: "get_gallery_photos",
      description: "Photos contained in a Flickr gallery.",
      method: "GET",
      path: "/rest?method=flickr.galleries.getPhotos",
      operationId: "getGalleryPhotosByID",
      inputSchema: galleryPhotosSchema,
      handler: (input) => execute(galleryPhotosSchema, input, (parsed) => client.getGalleryPhotosByID(parsed)),
    },
    {
      name: "get_group_topic_reply",
      description: "Information about a single reply of a group discussion topic.",
      method: "GET",
      path: "/rest?method=flickr.groups.discuss.replies.getInfo",
      operationId: "getGroupTopicRepliesByID",
      inputSchema: groupTopicRepliesSchema,
      handler: (input) => execute(groupTopicRepliesSchema, input, (parsed) => client.getGroupTopicRepliesByID(parsed)),
    },
    {
      name: "get_group_topic",
      description: "Information about a group discussion topic.",
      method: "GET",
      path: "/rest?method=flickr.groups.discuss.topics.getInfo",
      operationId: "getGroupTopicByID",
      inputSchema: groupTopicSchema,
      handler: (input) => execute(groupTopicSchema, input, (parsed) => client.getGroupTopicByID(parsed)),
    },
    {
      name: "get_group_discussions",
      description: "Paginated discussion topics of a group.",
      method: "GET",
      path: "/rest?method=flickr.groups.discuss.topics.getList",
      operationId: "getGroupDiscussionsByID",
      inputSchema: groupDiscussionsSchema,
      handler: (input) => execute(groupDiscussionsSchema, input, (parsed) => client.getGroupDiscussionsByID(parsed)),
    },
    {
      name: "get_group_info",
      description: "Information about a Flickr group.",
      method: "GET",
      path: "/rest?method=flickr.groups.getInfo",
      operationId: "getGroupByID",
      inputSchema: groupInfoSchema,
      handler: (input) => execute(groupInfoSchema, input, (parsed) => client.getGroupByID(parsed)),
    },
    {
      name: "get_group_pool_context",
      description: "Next and previous photos for a photo in a group pool.",
      method: "GET",
      path: "/rest?method=flickr.groups.pools.getContext",
      operationId: "getGroupPoolContextByID",
      inputSchema: groupPoolContextSchema,
      handler: (input) => execute(groupPoolContextSchema, input, (parsed) => client.getGroupPoolContextByID(parsed)),
    },
    {
      name: "get_group_pool_photos",
      description: "Pool photos of a group.",
      method: "GET",
      path: "/rest?method=flickr.groups.pools.getPhotos",
      operationId: "getGroupPhotosByID",
      inputSchema: groupPoolPhotosSchema,
      handler: (input) => execute(groupPoolPhotosSchema, input, (parsed) => client.getGroupPhotosByID(parsed)),
    },
    {
      name: "get_person_info",
      description: "Profile information about a Flickr person.",
      method: "GET",
      path: "/rest?method=flickr.people.getInfo",
      operationId: "getPersonByID",
      inputSchema: personInfoSchema,
      handler: (input) => execute(personInfoSchema, input, (parsed) => client.getPersonByID(parsed)),
    },
    {
      name: "get_person_photos",
      description: "Photos from the photostream of a given user.",
      method: "GET",
      path: "/rest?method=flickr.people.getPhotos",
      operationId: "getMediaByPersonID",
      inputSchema: personPhotosSchema,
      handler: (input) => execute(personPhotosSchema, input, (parsed) => client.getMediaByPersonID(parsed)),
    },
    {
      name: "get_photolist_context",
      description: "Next and previous photos inside a photo list.",
      method: "GET",
      path: "/rest?method=flickr.photolist.getContext",
      operationId: "getPhotolistContextByID",
      inputSchema: photolistContextSchema,
      handler: (input) => execute(photolistContextSchema, input, (parsed) => client.getPhotolistContextByID(parsed)),
    },
    {
      name: "get_photostream_context",
      description: "Next and previous photos for a photo in a photostream.",
      method: "GET",
      path: "/rest?method=flickr.photos.getContext",
      operationId: "getPhotostreamContextByID",
      inputSchema: photostreamContextSchema,
      handler: (input) =>
        execute(photostreamContextSchema, input, (parsed) => client.getPhotostreamContextByID(parsed)),
    },
    {
      name: "get_photo_exif",
      description: "EXIF, TIFF and GPS tags of a photo.",
      method: "GET",
      path: "/rest?method=flickr.photos.getExif",
      operationId: "getPhotoExifByID",
      inputSchema: photoExifSchema,
      handler: (input) => execute(photoExifSchema, input, (parsed) => client.getPhotoExifByID(parsed)),
    },
    {
      name: "get_photo_info",
      description: "Full metadata of a single photo.",
      method: "GET",
      path: "/rest?method=flickr.photos.getInfo",
      operationId: "getPhotoByID",
      inputSchema: photoInfoSchema,
      handler: (input) => execute(photoInfoSchema, input, (parsed) => client.getPhotoByID(parsed)),
    },
    {
      name: "get_photo_sizes",
      description: "Every available size of a photo.",
      method: "GET",
      path: "/rest?method=flickr.photos.getSizes",
      operationId: "getPhotoSizesByID",
      inputSchema: photoSizesSchema,
      handler: (input) => execute(photoSizesSchema, input, (parsed) => client.getPhotoSizesByID(parsed)),
    },
    {
      name: "get_photo_licenses",
      description: "Catalogue of licenses available for photos.",
      method: "GET",
      path: "/rest?method=flickr.photos.licenses.getInfo",
      operationId: "getLicenseByID",
      inputSchema: photoLicensesSchema,
      handler: (input) => execute(photoLicensesSchema, input, (parsed) => client.getLicenseByID(parsed)),
    },
    {
      name: "search_photos",
      description: "Search photos by text, tags, geo bounding box, dates or media type.",
      method: "GET",
      path: "/rest?method=flickr.photos.search",
      operationId: "getMediaBySearch",
      inputSchema: photoSearchSchema,
      handler: (input) => execute(photoSearchSchema, input, (parsed) => client.getMediaBySearch(parsed)),
    },
    {
      name: "get_album_context",
      description: "Next and previous photos for a photo inside an album.",
      method: "GET",
      path: "/rest?method=flickr.photosets.getContext",
      operationId: "getAlbumContextByID",
      inputSchema: albumContextSchema,
      handler: (input) => execute(albumContextSchema, input, (parsed) => client.getAlbumContextByID(parsed)),
    },
    {
      name: "get_album_list",
      description: "Albums belonging to a user.",
      method: "GET",
      path: "/rest?method=flickr.photosets.getList",
      operationId: "getAlbumsByPersonID",
      inputSchema: albumListSchema,
      handler: (input) => execute(albumListSchema, input, (parsed) => client.getAlbumsByPersonID(parsed)),
    },
    {
      name: "get_album_photos",
      description: "Photos of a single album.",
      method: "GET",
      path: "/rest?method=flickr.photosets.getPhotos",
      operationId: "getAlbumByID",
      inputSchema: albumPhotosSchema,
      handler: (input) => execute(albumPhotosSchema, input, (parsed) => client.getAlbumByID(parsed)),
    },
    {
      name: "echo",
      description: "Echo the input parameters back in the response.",
      method: "GET",
      path: "/rest?method=flickr.test.echo",
      operationId: "echo",
      inputSchema: echoSchema,
      handler: (input) => execute(echoSchema, input, (parsed) => client.echo(parsed)),
    },
    {
      name: "upload_photo",
      description: "Upload a new photo to Flickr as multipart/form-data.",
      method: "POST",
      path: "/upload",
      operationId: "uploadPhoto",
      inputSchema: uploadSchema,
      handler: (input) => execute(uploadSchema, input, (parsed) => client.uploadPhoto(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FlickrClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FlickrClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FlickrClient());

export type { ClientOptions };
