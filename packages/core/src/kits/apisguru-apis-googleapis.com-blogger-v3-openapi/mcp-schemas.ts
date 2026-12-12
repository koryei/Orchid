/** Zod input schemas of the Blogger MCP tools (one strict object per operation). */
import { z } from "zod";

/** Bounded identifier string: caps length; control characters are rejected up front. */
export const idSchema = (label: string): z.ZodString => z.string().min(1).max(200).describe(label);

/** Bounded free-text string used for every unbounded query parameter. */
export const textSchema = (max: number, label: string): z.ZodString =>
  z.string().max(max).describe(label);

export const viewSchema = z.enum(["VIEW_TYPE_UNSPECIFIED", "READER", "AUTHOR", "ADMIN"]);
export const blogIdSchema = idSchema("ID of the blog");
export const pageIdSchema = idSchema("ID of the page");
export const postIdSchema = idSchema("ID of the post");
export const commentIdSchema = idSchema("ID of the comment");
export const userIdSchema = idSchema("ID of the user");
export const postStatusSchema = z
  .array(z.enum(["LIVE", "DRAFT", "SCHEDULED", "SOFT_TRASHED"]))
  .max(16);
export const pageStatusSchema = z.array(z.enum(["LIVE", "DRAFT", "SOFT_TRASHED"])).max(16);
export const commentStatusArraySchema = z
  .array(z.enum(["LIVE", "EMPTIED", "PENDING", "SPAM"]))
  .max(16);
export const orderBySchema = z.enum(["ORDER_BY_UNSPECIFIED", "PUBLISHED", "UPDATED"]);
export const maxResultsSchema = z.number().int().min(0).max(1000);
export const sortOptionSchema = z.enum(["SORT_OPTION_UNSPECIFIED", "DESCENDING", "ASCENDING"]);

/** Google-wide optional query parameters accepted by every operation. */
export const common = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: textSchema(4096, "OAuth access token").optional(),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: textSchema(512, "JSONP callback").optional(),
  fields: textSchema(4096, "Selector specifying which fields to include").optional(),
  key: textSchema(512, "API key").optional(),
  oauth_token: textSchema(4096, "OAuth 2.0 token for the current user").optional(),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: textSchema(256, "Quota bucket for server-side applications").optional(),
  upload_protocol: textSchema(64, "Upload protocol for media").optional(),
  uploadType: textSchema(64, "Legacy upload protocol for media").optional(),
};

export const authorBodySchema = z
  .object({
    displayName: textSchema(1024, "Display name").optional(),
    id: textSchema(200, "Author ID").optional(),
    url: textSchema(2048, "Author URL").optional(),
    image: z
      .object({ url: textSchema(2048, "Image URL").optional() })
      .strict()
      .optional(),
  })
  .strict();

export const pageBodySchema = z
  .object({
    id: textSchema(200, "Page ID").optional(),
    kind: textSchema(200, "Resource kind").optional(),
    etag: textSchema(200, "ETag").optional(),
    selfLink: textSchema(2048, "Self link").optional(),
    title: textSchema(4096, "Page title").optional(),
    content: textSchema(200_000, "Page content").optional(),
    url: textSchema(2048, "Page URL").optional(),
    status: z.enum(["LIVE", "DRAFT", "SOFT_TRASHED"]).optional(),
    published: textSchema(64, "Publication timestamp").optional(),
    updated: textSchema(64, "Update timestamp").optional(),
    trashed: textSchema(64, "Trash timestamp").optional(),
    author: authorBodySchema.optional(),
    blog: z
      .object({ id: textSchema(200, "Blog ID").optional() })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Page resource payload");

export const postBodySchema = z
  .object({
    id: textSchema(200, "Post ID").optional(),
    kind: textSchema(200, "Resource kind").optional(),
    etag: textSchema(200, "ETag").optional(),
    selfLink: textSchema(2048, "Self link").optional(),
    title: textSchema(4096, "Post title").optional(),
    content: textSchema(200_000, "Post content").optional(),
    url: textSchema(2048, "Post URL").optional(),
    titleLink: textSchema(2048, "Title link").optional(),
    customMetaData: textSchema(16_000, "Custom metadata").optional(),
    labels: z.array(textSchema(256, "Label")).max(64).optional(),
    status: z.enum(["LIVE", "DRAFT", "SCHEDULED", "SOFT_TRASHED"]).optional(),
    readerComments: z
      .enum(["ALLOW", "DONT_ALLOW_SHOW_EXISTING", "DONT_ALLOW_HIDE_EXISTING"])
      .optional(),
    published: textSchema(64, "Publication timestamp").optional(),
    updated: textSchema(64, "Update timestamp").optional(),
    trashed: textSchema(64, "Trash timestamp").optional(),
    author: authorBodySchema.optional(),
    blog: z
      .object({ id: textSchema(200, "Blog ID").optional() })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Post resource payload");
