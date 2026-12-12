/** Strict Zod input schemas of the Flickr MCP tools. */

import { z } from "zod";
import { MAX_FIELD_LENGTH } from "./mcp-helpers";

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
const pageField = z.number().int().positive().optional();

/** Schema of `GET /oauth/access_token`. */
export const accessTokenSchema = z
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

/** Schema of `GET /oauth/request_token`. */
export const requestTokenSchema = z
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

/** Schema of `flickr.favorites.getContext`. */
export const favoritesContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, user_id: userIdPattern.optional() })
  .strict();

/** Schema of `flickr.favorites.getList`. */
export const favoritesListSchema = z
  .object({
    api_key: apiKeyField,
    user_id: shortText.min(1),
    min_fave_date: z.number().optional(),
    max_fave_date: z.number().optional(),
    page: pageField,
    per_page: pageField,
  })
  .strict();

/** Schema of `flickr.galleries.getPhotos`. */
export const galleryPhotosSchema = z.object({ api_key: apiKeyField, gallery_id: shortText.min(1) }).strict();

/** Schema of `flickr.groups.discuss.replies.getInfo`. */
export const groupTopicRepliesSchema = z
  .object({ api_key: apiKeyField, group_id: groupIdField, topic_id: numericId, reply_id: numericId })
  .strict();

/** Schema of `flickr.groups.discuss.topics.getInfo`. */
export const groupTopicSchema = z
  .object({ api_key: apiKeyField, group_id: groupIdField, topic_id: numericId })
  .strict();

/** Schema of `flickr.groups.discuss.topics.getList`. */
export const groupDiscussionsSchema = z
  .object({ api_key: apiKeyField, group_id: groupIdField, page: pageField, per_page: pageField })
  .strict();

/** Schema of `flickr.groups.getInfo`. */
export const groupInfoSchema = z
  .object({
    api_key: apiKeyField,
    group_id: groupIdField,
    group_path_alias: shortText.optional(),
    lang: shortText.optional(),
  })
  .strict();

/** Schema of `flickr.groups.pools.getContext`. */
export const groupPoolContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, group_id: groupIdField })
  .strict();

/** Schema of `flickr.groups.pools.getPhotos`. */
export const groupPoolPhotosSchema = z.object({ api_key: apiKeyField, group_id: groupIdField }).strict();

/** Schema of `flickr.people.getInfo`. */
export const personInfoSchema = z.object({ api_key: apiKeyField, user_id: userIdPattern.optional() }).strict();

/** Schema of `flickr.people.getPhotos`. */
export const personPhotosSchema = z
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
    page: pageField,
    per_page: pageField,
  })
  .strict();

/** Schema of `flickr.photolist.getContext`. */
export const photolistContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, photolist_id: shortText.min(1) })
  .strict();

/** Schema of `flickr.photos.getContext`. */
export const photostreamContextSchema = z.object({ api_key: apiKeyField, photo_id: numericId }).strict();

/** Schema of `flickr.photos.getExif`. */
export const photoExifSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, secret: shortText.optional() })
  .strict();

/** Schema of `flickr.photos.getInfo`. */
export const photoInfoSchema = z.object({ api_key: apiKeyField, photo_id: numericId }).strict();

/** Schema of `flickr.photos.getSizes`. */
export const photoSizesSchema = z.object({ api_key: apiKeyField, photo_id: numericId }).strict();

/** Schema of `flickr.photos.licenses.getInfo`. */
export const photoLicensesSchema = z.object({ api_key: apiKeyField }).strict();

/** Schema of `flickr.photos.search`. */
export const photoSearchSchema = z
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
    per_page: pageField,
    page: pageField,
  })
  .strict();

/** Schema of `flickr.photosets.getContext`. */
export const albumContextSchema = z
  .object({ api_key: apiKeyField, photo_id: numericId, photoset_id: numericId.optional() })
  .strict();

/** Schema of `flickr.photosets.getList`. */
export const albumListSchema = z
  .object({ api_key: apiKeyField, user_id: shortText.min(1), page: pageField, per_page: pageField })
  .strict();

/** Schema of `flickr.photosets.getPhotos`. */
export const albumPhotosSchema = z.object({ api_key: apiKeyField, photoset_id: numericId }).strict();

/** Schema of `flickr.test.echo`. */
export const echoSchema = z.object({ api_key: apiKeyField, echo: shortText.optional() }).strict();

/** Schema of `POST /upload`. */
export const uploadSchema = z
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
