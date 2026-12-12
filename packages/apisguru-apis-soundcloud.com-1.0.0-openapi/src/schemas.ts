/**
 * Zod input schemas of the MCP tools.
 *
 * The schema of an operation is derived from its path template (one required
 * positive integer per `{placeholder}`) plus the shared query fields, with a
 * small override table for operations that take a JSON/form payload. No tool
 * schema is typed out by hand.
 */
import { z } from "zod";
import { pathNames } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/client-kit";

const id = z.number().int().positive();
const text = (max: number): z.ZodString => z.string().max(max);
const value = (max: number): z.ZodString => z.string().min(1).max(max);

const range = z
  .object({
    from: z.union([value(64), z.number()]).optional(),
    to: z.union([value(64), z.number()]).optional(),
  })
  .strict();

const access = z.union([
  value(64),
  z.array(z.enum(["playable", "preview", "blocked"])).min(1).max(3),
]);

const QUERY_FIELDS = {
  access: access.optional(),
  limit: z.number().int().min(1).max(200).optional(),
  offset: z.number().int().min(0).optional(),
  linked_partitioning: z.boolean().optional(),
  secret_token: value(256).optional(),
  q: value(256).optional(),
  ids: value(1024).optional(),
  genres: value(256).optional(),
  tags: value(1024).optional(),
  bpm: range.optional(),
  duration: range.optional(),
  created_at: range.optional(),
  url: value(2048).optional(),
  client_id: value(256).optional(),
  redirect_uri: value(2048).optional(),
  response_type: z.enum(["code", "token", "code_and_token"]).optional(),
  scope: value(256).optional(),
  state: value(256).optional(),
};

/** Required path parameters of a template, each a positive integer. */
function pathShape(template: string): Record<string, typeof id> {
  const shape: Record<string, typeof id> = {};
  for (const name of pathNames(template)) {
    shape[name] = id;
  }
  return shape;
}

const playlistPayload = z
  .object({
    playlist: z
      .object({
        title: text(2048).optional(),
        description: text(8192).optional(),
        sharing: z.enum(["public", "private"]).optional(),
        tracks: z.array(z.object({ id: z.union([text(64), z.number()]) }).strict()).max(1000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const trackMetadataPayload = z
  .object({
    track: z
      .object({
        title: text(2048).optional(),
        description: text(8192).optional(),
        genre: text(256).optional(),
        tag_list: text(1024).optional(),
        license: text(64).optional(),
        permalink: text(256).optional(),
        purchase_url: text(2048).optional(),
        release: text(64).optional(),
        release_date: text(64).optional(),
        sharing: z.enum(["public", "private"]).optional(),
        streamable: z.boolean().optional(),
        downloadable: z.boolean().optional(),
        commentable: z.boolean().optional(),
        embeddable_by: z.enum(["all", "me", "none"]).optional(),
        isrc: text(32).optional(),
        label_name: text(256).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const license = z.enum([
  "no-rights-reserved",
  "all-rights-reserved",
  "cc-by",
  "cc-by-nc",
  "cc-by-nd",
  "cc-by-sa",
  "cc-by-nc-nd",
  "cc-by-nc-sa",
]);

const trackFormPayload = z
  .object({
    "track[title]": text(2048).optional(),
    "track[description]": text(8192).optional(),
    "track[genre]": text(256).optional(),
    "track[tag_list]": text(1024).optional(),
    "track[label_name]": text(256).optional(),
    "track[license]": license.optional(),
    "track[permalink]": text(256).optional(),
    "track[purchase_url]": text(2048).optional(),
    "track[release]": text(64).optional(),
    "track[release_date]": text(64).optional(),
    "track[isrc]": text(32).optional(),
    "track[sharing]": z.enum(["public", "private"]).optional(),
    "track[embeddable_by]": z.enum(["all", "me", "none"]).optional(),
    "track[streamable]": z.boolean().optional(),
    "track[downloadable]": z.boolean().optional(),
    "track[commentable]": z.boolean().optional(),
    "track[asset_data]": text(4096).optional(),
    "track[artwork_data]": text(4096).optional(),
  })
  .strict();

const oauthPayload = z
  .object({
    grant_type: z.enum(["authorization_code", "refresh_token", "client_credentials", "password"]),
    client_id: value(256),
    client_secret: value(256),
    code: text(512).optional(),
    redirect_uri: text(2048).optional(),
    refresh_token: text(512).optional(),
    username: text(256).optional(),
    password: text(256).optional(),
  })
  .strict();

const commentPayload = z
  .object({
    comment: z
      .object({
        body: z.string().min(1).max(8192),
        timestamp: z.union([text(64), z.number()]).optional(),
      })
      .strict(),
  })
  .strict();

const updateTrackSchema = z
  .object({
    track_id: id,
    payload: trackMetadataPayload.optional(),
    form: trackFormPayload.optional(),
  })
  .strict();

/** Operations whose schema is not the generic path-plus-query shape. */
const OVERRIDES: Readonly<Record<string, z.ZodTypeAny>> = {
  exchangeToken: oauthPayload,
  createPlaylist: playlistPayload,
  updatePlaylist: z.object({ playlist_id: id, payload: playlistPayload }).strict(),
  uploadTrack: trackFormPayload,
  updateTrack: updateTrackSchema,
  createTrackComment: z.object({ track_id: id, payload: commentPayload }).strict(),
};

/** Input schema of one operation: required path ids plus shared query fields. */
export function schemaFor(method: string, path: string, operationId: string): z.ZodTypeAny {
  const override = OVERRIDES[operationId];
  if (override !== undefined) {
    return override;
  }
  const paginated = method === "GET" || method === "DELETE";
  return z.object({ ...pathShape(path), ...(paginated ? QUERY_FIELDS : {}) }).strict();
}
